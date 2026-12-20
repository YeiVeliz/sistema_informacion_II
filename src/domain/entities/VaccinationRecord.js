/**
 * Entidad de dominio: VaccinationRecord (SRP)
 * Registro de una dosis aplicada a un paciente pediátrico, vinculado de forma irrevocable
 * al profesional que la registró. No se elimina; las correcciones técnicas/operativas
 * del administrador se preservan en el historial `corrections`.
 */
export const VACCINE_CATALOG = Object.freeze([
  "BCG",
  "Hepatitis B",
  "Pentavalente (DTP-HB-Hib)",
  "Polio Oral (OPV)",
  "Polio Inactivada (IPV)",
  "Rotavirus",
  "Neumococo Conjugada (PCV13)",
  "Influenza Estacional",
  "Fiebre Amarilla",
  "SRP (Trivalente Viral)",
  "Toxoide Tetánico-Diftérico (Td)",
  "Varicela",
  "Hepatitis A",
]);

export const DOSE_OPTIONS = Object.freeze([
  "Dosis Única",
  "1ra Dosis",
  "2da Dosis",
  "3ra Dosis",
  "1er Refuerzo",
  "2do Refuerzo",
]);

export class VaccinationRecord {
  constructor({
    id,
    patientId,
    vaccineName,
    doseNumber,
    batchNumber,
    applicationDate,
    registeredByUserId,
    registeredByName,
    registeredByEmail,
    registeredByGender = null,
    corrections = [],
    createdAt = new Date().toISOString(),
  }) {
    this.id = id;
    this.patientId = patientId;
    this.vaccineName = String(vaccineName ?? "").trim();
    this.doseNumber = String(doseNumber ?? "").trim();
    this.batchNumber = String(batchNumber ?? "").trim().toUpperCase();
    this.applicationDate = String(applicationDate ?? "").trim();
    this.registeredByUserId = registeredByUserId;
    this.registeredByName = String(registeredByName ?? "").trim();
    this.registeredByEmail = String(registeredByEmail ?? "").trim().toLowerCase();
    this.registeredByGender = registeredByGender || null;
    this.corrections = Array.isArray(corrections) ? corrections : [];
    this.createdAt = createdAt;
  }

  toPublicJSON() {
    return {
      id: this.id,
      patientId: this.patientId,
      vaccineName: this.vaccineName,
      doseNumber: this.doseNumber,
      batchNumber: this.batchNumber,
      applicationDate: this.applicationDate,
      registeredByUserId: this.registeredByUserId,
      registeredByName: this.registeredByName,
      registeredByEmail: this.registeredByEmail,
      registeredByGender: this.registeredByGender,
      corrections: this.corrections,
      corrected: this.corrections.length > 0,
      createdAt: this.createdAt,
    };
  }

  toPersistence() {
    return {
      id: this.id,
      patientId: this.patientId,
      vaccineName: this.vaccineName,
      doseNumber: this.doseNumber,
      batchNumber: this.batchNumber,
      applicationDate: this.applicationDate,
      registeredByUserId: this.registeredByUserId,
      registeredByName: this.registeredByName,
      registeredByEmail: this.registeredByEmail,
      registeredByGender: this.registeredByGender,
      corrections: this.corrections,
      createdAt: this.createdAt,
    };
  }
}
