import crypto from "node:crypto";
import { Patient } from "../../../domain/entities/Patient.js";
import { NotFoundError } from "../../../domain/errors/AppError.js";
import { ClinicalValidators } from "../../../domain/validators/ClinicalValidators.js";

function normalizeSearch(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
}

/**
 * Casos de uso: Gestión de Pacientes Pediátricos (0 a 12 años).
 * Permite registrar, editar, buscar por nombres, apellidos o cédula del representante,
 * y consultar la ficha individual con historial cronológico de vacunas.
 */
export class PatientUseCases {
  constructor({
    patientRepository,
    representativeRepository,
    vaccinationRepository,
    auditLogger = null,
  }) {
    this.patientRepository = patientRepository;
    this.representativeRepository = representativeRepository;
    this.vaccinationRepository = vaccinationRepository;
    this.auditLogger = auditLogger;
  }

  async list({ query = "" } = {}) {
    const [patients, representatives, vaccinations] = await Promise.all([
      this.patientRepository.findAll(),
      this.representativeRepository.findAll(),
      this.vaccinationRepository.findAll(),
    ]);

    const repMap = new Map(representatives.map((r) => [r.id, r]));
    const doseCountByPatient = new Map();
    const lastDoseDateByPatient = new Map();

    vaccinations.forEach((v) => {
      doseCountByPatient.set(v.patientId, (doseCountByPatient.get(v.patientId) || 0) + 1);
      lastDoseDateByPatient.set(v.patientId, v.applicationDate);
    });

    const term = normalizeSearch(query);

    const enriched = patients
      .map((patient) => {
        const rep = repMap.get(patient.representativeId) || null;
        return {
          ...patient.toPublicJSON(),
          representative: rep ? rep.toPublicJSON() : null,
          dosesCount: doseCountByPatient.get(patient.id) || 0,
          lastVaccinationDate: lastDoseDateByPatient.get(patient.id) || null,
        };
      })
      .filter((item) => {
        if (!term) return true;
        const haystack = normalizeSearch(
          `${item.firstName} ${item.lastName} ${item.fullName} ${
            item.representative?.cedula || ""
          } ${item.representative?.fullName || ""}`
        );
        return haystack.includes(term);
      })
      .sort((a, b) => a.fullName.localeCompare(b.fullName, "es"));

    return enriched;
  }

  async getRecordById(id) {
    const patient = await this.patientRepository.findById(id);
    if (!patient) {
      throw new NotFoundError("Paciente pediátrico no encontrado.");
    }

    const [representative, vaccinations] = await Promise.all([
      this.representativeRepository.findById(patient.representativeId),
      this.vaccinationRepository.findByPatientId(patient.id),
    ]);

    return {
      patient: patient.toPublicJSON(),
      representative: representative ? representative.toPublicJSON() : null,
      vaccinations: vaccinations.map((v) => v.toPublicJSON()),
    };
  }

  async create({ representativeId, firstName, lastName, birthDate, gender }, actor = null) {
    ClinicalValidators.assertPatientInput({
      representativeId,
      firstName,
      lastName,
      birthDate,
      gender,
    });

    const representative = await this.representativeRepository.findById(representativeId);
    if (!representative) {
      throw new NotFoundError("El representante seleccionado no existe.");
    }

    const patient = new Patient({
      id: crypto.randomUUID(),
      representativeId: representative.id,
      firstName,
      lastName,
      birthDate,
      gender,
    });

    await this.patientRepository.save(patient);
    await this.auditLogger?.record({
      actor,
      action: "CREAR_PACIENTE",
      tableName: "patients",
      recordId: patient.id,
      details: `Paciente registrado: ${patient.fullName} (Nac. ${patient.birthDate}, Rep. ${representative.cedula}).`,
    });

    return {
      patient: {
        ...patient.toPublicJSON(),
        representative: representative.toPublicJSON(),
      },
    };
  }

  async update(id, { representativeId, firstName, lastName, birthDate, gender }, actor = null) {
    const existing = await this.patientRepository.findById(id);
    if (!existing) {
      throw new NotFoundError("Paciente pediátrico no encontrado.");
    }

    ClinicalValidators.assertPatientInput({
      representativeId,
      firstName,
      lastName,
      birthDate,
      gender,
    });

    const representative = await this.representativeRepository.findById(representativeId);
    if (!representative) {
      throw new NotFoundError("El representante seleccionado no existe.");
    }

    const updated = new Patient({
      id: existing.id,
      representativeId: representative.id,
      firstName,
      lastName,
      birthDate,
      gender,
      createdAt: existing.createdAt,
      updatedAt: new Date().toISOString(),
    });

    await this.patientRepository.save(updated);
    await this.auditLogger?.record({
      actor,
      action: "EDITAR_PACIENTE",
      tableName: "patients",
      recordId: updated.id,
      details: `Paciente actualizado: ${updated.fullName} (Nac. ${updated.birthDate}, Rep. ${representative.cedula}).`,
    });

    return {
      patient: {
        ...updated.toPublicJSON(),
        representative: representative.toPublicJSON(),
      },
    };
  }
}
