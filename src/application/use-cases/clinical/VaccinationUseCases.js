import crypto from "node:crypto";
import {
  DOSE_OPTIONS,
  VACCINE_CATALOG,
  VaccinationRecord,
} from "../../../domain/entities/VaccinationRecord.js";
import { NotFoundError, UnauthorizedError } from "../../../domain/errors/AppError.js";
import { ClinicalValidators } from "../../../domain/validators/ClinicalValidators.js";

function sanitizeFilenameSegment(value) {
  return (
    String(value ?? "paciente")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-zA-Z0-9_-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "paciente"
  );
}

/**
 * Casos de uso: Vacunación, Historial Inmutable y Generación de Tarjeta PDF.
 * La vinculación del usuario que registra la dosis es automática e irrevocable.
 */
export class VaccinationUseCases {
  constructor({
    vaccinationRepository,
    patientRepository,
    representativeRepository,
    vaccineRepository = null,
    userReader,
    pdfService,
    clinicInfo,
    auditLogger = null,
  }) {
    this.vaccinationRepository = vaccinationRepository;
    this.patientRepository = patientRepository;
    this.representativeRepository = representativeRepository;
    this.vaccineRepository = vaccineRepository;
    this.userReader = userReader;
    this.pdfService = pdfService;
    this.clinicInfo = clinicInfo;
    this.auditLogger = auditLogger;
  }

  async listAll({ patientId = "" } = {}) {
    const [vaccinations, patients, representatives] = await Promise.all([
      patientId
        ? this.vaccinationRepository.findByPatientId(patientId)
        : this.vaccinationRepository.findAll(),
      this.patientRepository.findAll(),
      this.representativeRepository.findAll(),
    ]);

    const patientMap = new Map(patients.map((p) => [p.id, p]));
    const repMap = new Map(representatives.map((r) => [r.id, r]));

    return vaccinations.map((record) => {
      const patient = patientMap.get(record.patientId) || null;
      const rep = patient ? repMap.get(patient.representativeId) || null : null;
      return {
        ...record.toPublicJSON(),
        patientName: patient ? patient.fullName : "Paciente",
        representativeCedula: rep ? rep.cedula : "—",
      };
    });
  }

  async registerDose(
    { patientId, vaccineName, doseNumber, batchNumber, applicationDate },
    authenticatedUserId
  ) {
    if (!authenticatedUserId) {
      throw new UnauthorizedError("No se pudo identificar al usuario autenticado.");
    }

    const registeringUser = await this.userReader.findById(authenticatedUserId);
    if (!registeringUser || !registeringUser.active) {
      throw new UnauthorizedError("El usuario que intenta registrar la dosis no es válido.");
    }

    if (!patientId || typeof patientId !== "string" || !patientId.trim()) {
      ClinicalValidators.assertVaccinationInput({
        patientId,
        vaccineName,
        doseNumber,
        batchNumber,
        applicationDate,
      });
    }

    const patient = await this.patientRepository.findById(patientId);
    if (!patient) {
      throw new NotFoundError("Paciente pediátrico no encontrado.");
    }

    ClinicalValidators.assertVaccinationInput(
      { patientId, vaccineName, doseNumber, batchNumber, applicationDate },
      { patientBirthDate: patient.birthDate }
    );

    const record = new VaccinationRecord({
      id: crypto.randomUUID(),
      patientId: patient.id,
      vaccineName,
      doseNumber,
      batchNumber,
      applicationDate,
      registeredByUserId: registeringUser.id,
      registeredByName: registeringUser.fullName,
      registeredByEmail: registeringUser.email,
      registeredByGender: registeringUser.gender,
    });

    await this.vaccinationRepository.append(record);

    await this.auditLogger?.record({
      actor: registeringUser,
      action: "REGISTRAR_DOSIS",
      tableName: "vaccinations",
      recordId: record.id,
      details: `Dosis registrada para ${patient.fullName}: ${record.vaccineName} (${record.doseNumber}, Lote ${record.batchNumber}, ${record.applicationDate}).`,
    });

    return {
      vaccination: {
        ...record.toPublicJSON(),
        patientName: patient.fullName,
      },
    };
  }

  async generateCardPdf(patientId) {
    const patient = await this.patientRepository.findById(patientId);
    if (!patient) {
      throw new NotFoundError("Paciente pediátrico no encontrado.");
    }

    const [representative, vaccinations] = await Promise.all([
      this.representativeRepository.findById(patient.representativeId),
      this.vaccinationRepository.findByPatientId(patient.id),
    ]);

    const emittedAt = new Date();
    const patientPublic = patient.toPublicJSON(emittedAt);
    const repPublic = representative ? representative.toPublicJSON() : null;
    const dosesPublic = vaccinations.map((v) => v.toPublicJSON());

    const pdfBuffer = this.pdfService.generate({
      patient: patientPublic,
      representative: repPublic,
      vaccinations: dosesPublic,
      emittedAt,
    });

    const safeName = sanitizeFilenameSegment(patientPublic.fullName);
    const filename = `Tarjeta-Vacunacion-${safeName}.pdf`;

    return {
      pdfBuffer,
      filename,
      emittedAt: emittedAt.toISOString(),
    };
  }

  async getDashboardSummary() {
    const [representatives, patients, vaccinations, configuredVaccines] = await Promise.all([
      this.representativeRepository.findAll(),
      this.patientRepository.findAll(),
      this.vaccinationRepository.findAll(),
      this.vaccineRepository ? this.vaccineRepository.findAll() : Promise.resolve([]),
    ]);

    const activeVaccineNames = configuredVaccines
      .filter((v) => v.active)
      .map((v) => v.name);

    const vaccineNames =
      activeVaccineNames.length > 0 ? activeVaccineNames : [...VACCINE_CATALOG];

    const patientMap = new Map(patients.map((p) => [p.id, p]));
    const recentVaccinations = [...vaccinations]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 6)
      .map((v) => ({
        ...v.toPublicJSON(),
        patientName: patientMap.get(v.patientId)?.fullName || "Paciente",
      }));

    return {
      stats: {
        representativesCount: representatives.length,
        patientsCount: patients.length,
        vaccinationsCount: vaccinations.length,
      },
      recentVaccinations,
      catalogs: {
        vaccines: vaccineNames,
        doses: DOSE_OPTIONS,
      },
      clinicInfo: this.clinicInfo,
    };
  }
}
