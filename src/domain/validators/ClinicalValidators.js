import { VALID_GENDERS } from "../entities/User.js";
import { calculateAgeDetails } from "../entities/Patient.js";
import { normalizeCedula } from "../entities/Representative.js";
import { ValidationError } from "../errors/AppError.js";

const CEDULA_PATTERN = /^[VEJ]?-?\d{5,10}$/i;
const PHONE_PATTERN = /^[+\d][\d\s()-]{6,19}$/;
const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function parseStrictIsoDate(value) {
  const match = ISO_DATE_PATTERN.exec(String(value ?? "").trim());
  if (!match) return null;
  const [year, month, day] = value.split("-").map(Number);
  const utc = new Date(Date.UTC(year, month - 1, day));
  if (
    utc.getUTCFullYear() !== year ||
    utc.getUTCMonth() !== month - 1 ||
    utc.getUTCDate() !== day
  ) {
    return null;
  }
  return utc;
}

function getTodayUtc(referenceDate = new Date()) {
  return new Date(
    Date.UTC(
      referenceDate.getFullYear(),
      referenceDate.getMonth(),
      referenceDate.getDate()
    )
  );
}

/**
 * Validadores de dominio para el módulo clínico de Licenciado (SRP + OCP).
 */
export class ClinicalValidators {
  static validateText(value, label, min = 2, max = 120) {
    const normalized = typeof value === "string" ? value.trim() : "";
    if (normalized.length < min) {
      return `Ingresa ${label} (mínimo ${min} caracteres).`;
    }
    if (normalized.length > max) {
      return `${label} no puede exceder ${max} caracteres.`;
    }
    return "";
  }

  static validateCedula(value) {
    const normalized = normalizeCedula(value);
    if (!normalized) {
      return "Ingresa la cédula de identidad.";
    }
    if (!CEDULA_PATTERN.test(normalized)) {
      return "Ingresa una cédula válida (ej. V-12345678 o 12345678).";
    }
    return "";
  }

  static validatePhone(value) {
    const normalized = typeof value === "string" ? value.trim() : "";
    if (!normalized) {
      return "Ingresa el número de teléfono.";
    }
    if (!PHONE_PATTERN.test(normalized)) {
      return "Ingresa un número de teléfono válido (ej. 0412-1234567).";
    }
    return "";
  }

  static assertRepresentativeInput({ cedula, firstName, lastName, phone, address } = {}) {
    const errors = {};
    const cedulaErr = ClinicalValidators.validateCedula(cedula);
    const firstNameErr = ClinicalValidators.validateText(firstName, "los nombres", 2, 80);
    const lastNameErr = ClinicalValidators.validateText(lastName, "los apellidos", 2, 80);
    const phoneErr = ClinicalValidators.validatePhone(phone);
    const addressErr = ClinicalValidators.validateText(address, "la dirección", 5, 220);

    if (cedulaErr) errors.cedula = cedulaErr;
    if (firstNameErr) errors.firstName = firstNameErr;
    if (lastNameErr) errors.lastName = lastNameErr;
    if (phoneErr) errors.phone = phoneErr;
    if (addressErr) errors.address = addressErr;

    if (Object.keys(errors).length > 0) {
      throw new ValidationError("Por favor corrige los datos del representante.", errors);
    }
  }

  static validatePediatricBirthDate(birthDate, referenceDate = new Date()) {
    const trimmed = String(birthDate ?? "").trim();
    if (!trimmed) {
      return "Ingresa la fecha de nacimiento.";
    }
    const age = calculateAgeDetails(trimmed, referenceDate);
    if (!age) {
      return "Ingresa una fecha de nacimiento válida (AAAA-MM-DD).";
    }
    if (age.isFuture) {
      return "La fecha de nacimiento no puede ser futura.";
    }
    if (age.years < 0 || age.years > 12) {
      return "El paciente pediátrico debe tener entre 0 y 12 años de edad según su fecha de nacimiento.";
    }
    return "";
  }

  static assertPatientInput(
    { representativeId, firstName, lastName, birthDate, gender } = {},
    referenceDate = new Date()
  ) {
    const errors = {};
    if (!representativeId || typeof representativeId !== "string" || !representativeId.trim()) {
      errors.representativeId = "Selecciona un representante registrado.";
    }

    const firstNameErr = ClinicalValidators.validateText(firstName, "los nombres del paciente", 2, 80);
    const lastNameErr = ClinicalValidators.validateText(lastName, "los apellidos del paciente", 2, 80);
    const birthDateErr = ClinicalValidators.validatePediatricBirthDate(birthDate, referenceDate);

    const normalizedGender = typeof gender === "string" ? gender.trim().toLowerCase() : "";
    if (!VALID_GENDERS.includes(normalizedGender)) {
      errors.gender = "Selecciona el sexo del paciente (Masculino o Femenino).";
    }

    if (firstNameErr) errors.firstName = firstNameErr;
    if (lastNameErr) errors.lastName = lastNameErr;
    if (birthDateErr) errors.birthDate = birthDateErr;

    if (Object.keys(errors).length > 0) {
      throw new ValidationError("Por favor verifica los datos del paciente pediátrico.", errors);
    }
  }

  static assertVaccinationInput(
    { patientId, vaccineName, doseNumber, batchNumber, applicationDate } = {},
    { patientBirthDate = null, referenceDate = new Date() } = {}
  ) {
    const errors = {};
    if (!patientId || typeof patientId !== "string" || !patientId.trim()) {
      errors.patientId = "Selecciona un paciente.";
    }

    const vaccineErr = ClinicalValidators.validateText(vaccineName, "el nombre de la vacuna", 2, 100);
    const doseErr = ClinicalValidators.validateText(doseNumber, "el número de dosis", 1, 40);
    const batchErr = ClinicalValidators.validateText(batchNumber, "el lote del biológico", 2, 50);

    if (vaccineErr) errors.vaccineName = vaccineErr;
    if (doseErr) errors.doseNumber = doseErr;
    if (batchErr) errors.batchNumber = batchErr;

    const appUtc = parseStrictIsoDate(applicationDate);
    if (!appUtc) {
      errors.applicationDate = "Ingresa una fecha de aplicación válida (AAAA-MM-DD).";
    } else {
      const todayUtc = getTodayUtc(referenceDate);
      if (appUtc.getTime() > todayUtc.getTime()) {
        errors.applicationDate = "La fecha de aplicación no puede ser futura.";
      } else if (patientBirthDate) {
        const birthUtc = parseStrictIsoDate(patientBirthDate);
        if (birthUtc && appUtc.getTime() < birthUtc.getTime()) {
          errors.applicationDate =
            "La fecha de aplicación no puede ser anterior a la fecha de nacimiento del paciente.";
        }
      }
    }

    if (Object.keys(errors).length > 0) {
      throw new ValidationError("Por favor verifica los datos de la dosis a registrar.", errors);
    }
  }
}
