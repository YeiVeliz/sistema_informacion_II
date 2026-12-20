import crypto from "node:crypto";
import { VaccinationRecord } from "../../../domain/entities/VaccinationRecord.js";
import { NotFoundError, UnauthorizedError } from "../../../domain/errors/AppError.js";
import { AdminValidators } from "../../../domain/validators/AdminValidators.js";

/**
 * Caso de uso administrativo: Corrección de dosis sin eliminación (SRP + DIP).
 * Mantiene intacto al profesional que registró originalmente la dosis,
 * guarda el historial de cambios en la propia dosis y registra en la bitácora de auditoría.
 */
export class AdminVaccinationCorrectionUseCase {
  constructor({ vaccinationRepository, patientRepository, auditLogger = null }) {
    this.vaccinationRepository = vaccinationRepository;
    this.patientRepository = patientRepository;
    this.auditLogger = auditLogger;
  }

  async execute(
    vaccinationId,
    { vaccineName, doseNumber, batchNumber, applicationDate, reason },
    actor
  ) {
    if (!actor || !actor.id) {
      throw new UnauthorizedError("No se pudo identificar al administrador autenticado.");
    }

    const existing = await this.vaccinationRepository.findById(vaccinationId);
    if (!existing) {
      throw new NotFoundError("Registro de dosis no encontrado.");
    }

    const patient = await this.patientRepository.findById(existing.patientId);

    AdminValidators.assertDoseCorrectionInput(
      {
        patientId: existing.patientId,
        vaccineName,
        doseNumber,
        batchNumber,
        applicationDate,
        reason,
      },
      { patientBirthDate: patient?.birthDate || null }
    );

    const previousValues = {
      vaccineName: existing.vaccineName,
      doseNumber: existing.doseNumber,
      batchNumber: existing.batchNumber,
      applicationDate: existing.applicationDate,
    };

    const newValues = {
      vaccineName: String(vaccineName).trim(),
      doseNumber: String(doseNumber).trim(),
      batchNumber: String(batchNumber).trim().toUpperCase(),
      applicationDate: String(applicationDate).trim(),
    };

    const correctionEntry = {
      id: crypto.randomUUID(),
      reason: String(reason).trim(),
      previousValues,
      newValues,
      correctedByUserId: actor.id,
      correctedByName: actor.fullName,
      correctedByEmail: actor.email,
      correctedAt: new Date().toISOString(),
    };

    const updatedRecord = new VaccinationRecord({
      ...existing.toPersistence(),
      vaccineName: newValues.vaccineName,
      doseNumber: newValues.doseNumber,
      batchNumber: newValues.batchNumber,
      applicationDate: newValues.applicationDate,
      corrections: [...existing.corrections, correctionEntry],
    });

    await this.vaccinationRepository.saveCorrection(updatedRecord);

    await this.auditLogger?.record({
      actor,
      action: "CORRECCION_DOSIS",
      tableName: "vaccinations",
      recordId: updatedRecord.id,
      details: `Motivo: ${correctionEntry.reason} | Antes: ${previousValues.vaccineName} (${previousValues.doseNumber}, Lote ${previousValues.batchNumber}, ${previousValues.applicationDate}) -> Después: ${newValues.vaccineName} (${newValues.doseNumber}, Lote ${newValues.batchNumber}, ${newValues.applicationDate})`,
    });

    return {
      vaccination: {
        ...updatedRecord.toPublicJSON(),
        patientName: patient ? patient.fullName : "Paciente",
      },
      correction: correctionEntry,
    };
  }
}
