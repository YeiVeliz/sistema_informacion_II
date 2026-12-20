import { VALID_GENDERS, VALID_ROLES } from "../entities/User.js";
import { ValidationError } from "../errors/AppError.js";
import { AuthValidators } from "./AuthValidators.js";
import { ClinicalValidators } from "./ClinicalValidators.js";

/**
 * Validadores de dominio exclusivos del Módulo de Administrador (SRP + OCP).
 */
export class AdminValidators {
  static assertCreateUserInput({
    firstName,
    lastName,
    email,
    role,
    gender,
    password,
  } = {}) {
    const errors = {};

    const firstNameErr = AuthValidators.validateName(firstName, "nombre");
    const lastNameErr =
      role === "administrador" && (!lastName || !String(lastName).trim())
        ? ""
        : AuthValidators.validateName(lastName, "apellido");
    const emailErr = AuthValidators.validateEmail(email);
    const passwordErr = AuthValidators.validatePassword(password);
    const genderErr = AuthValidators.validateGender(gender);

    if (firstNameErr) errors.firstName = firstNameErr;
    if (lastNameErr) errors.lastName = lastNameErr;
    if (emailErr) errors.email = emailErr;
    if (!role || !VALID_ROLES.includes(role)) {
      errors.role = "Selecciona un rol válido (Administrador o Licenciado).";
    }
    if (genderErr) errors.gender = genderErr;
    if (passwordErr) errors.password = passwordErr;

    if (Object.keys(errors).length > 0) {
      throw new ValidationError("Por favor corrige los datos del usuario.", errors);
    }
  }

  static assertUpdateUserInput({
    firstName,
    lastName,
    email,
    role,
    gender,
    password,
    isDefaultAdmin = false,
  } = {}) {
    const errors = {};

    const firstNameErr = AuthValidators.validateName(firstName, "nombre");
    const lastNameErr =
      role === "administrador" && (!lastName || !String(lastName).trim())
        ? ""
        : AuthValidators.validateName(lastName, "apellido");
    const emailErr = isDefaultAdmin
      ? AuthValidators.validateLoginIdentifier(email)
      : AuthValidators.validateEmail(email);

    if (firstNameErr) errors.firstName = firstNameErr;
    if (lastNameErr) errors.lastName = lastNameErr;
    if (emailErr) errors.email = emailErr;

    if (!role || !VALID_ROLES.includes(role)) {
      errors.role = "Selecciona un rol válido (Administrador o Licenciado).";
    }

    if (gender && !VALID_GENDERS.includes(String(gender).trim().toLowerCase())) {
      errors.gender = "Selecciona un género válido (Masculino o Femenino).";
    }

    if (password !== undefined && password !== null && String(password).length > 0) {
      const passwordErr = AuthValidators.validatePassword(password);
      if (passwordErr) errors.password = passwordErr;
    }

    if (Object.keys(errors).length > 0) {
      throw new ValidationError("Por favor corrige los datos del usuario.", errors);
    }
  }

  static assertVaccineInput({
    name,
    description,
    recommendedDoses,
    recommendedAge,
  } = {}) {
    const errors = {};

    const nameErr = ClinicalValidators.validateText(name, "el nombre de la vacuna", 2, 100);
    const descErr = ClinicalValidators.validateText(description, "la descripción", 4, 280);
    const ageErr = ClinicalValidators.validateText(
      recommendedAge,
      "la edad recomendada",
      2,
      100
    );

    const dosesNum = Number(recommendedDoses);
    if (!Number.isInteger(dosesNum) || dosesNum < 1 || dosesNum > 10) {
      errors.recommendedDoses = "El número de dosis debe ser un entero entre 1 y 10.";
    }

    if (nameErr) errors.name = nameErr;
    if (descErr) errors.description = descErr;
    if (ageErr) errors.recommendedAge = ageErr;

    if (Object.keys(errors).length > 0) {
      throw new ValidationError("Por favor verifica los datos de la vacuna.", errors);
    }
  }

  static assertDoseCorrectionInput(
    { patientId, vaccineName, doseNumber, batchNumber, applicationDate, reason } = {},
    { patientBirthDate = null, referenceDate = new Date() } = {}
  ) {
    const errors = {};

    try {
      ClinicalValidators.assertVaccinationInput(
        { patientId, vaccineName, doseNumber, batchNumber, applicationDate },
        { patientBirthDate, referenceDate }
      );
    } catch (err) {
      if (err instanceof ValidationError && err.details) {
        Object.assign(errors, err.details);
      } else {
        throw err;
      }
    }

    const reasonErr = ClinicalValidators.validateText(
      reason,
      "el motivo de la corrección",
      5,
      300
    );
    if (reasonErr) {
      errors.reason = reasonErr;
    }

    if (Object.keys(errors).length > 0) {
      throw new ValidationError("Por favor verifica los datos de la corrección.", errors);
    }
  }
}
