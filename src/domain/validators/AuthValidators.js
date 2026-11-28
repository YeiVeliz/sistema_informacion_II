import { VALID_ROLES } from "../entities/User.js";
import { ValidationError } from "../errors/AppError.js";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Validadores de reglas de dominio para autenticación (SRP + OCP).
 */
export class AuthValidators {
  static validateEmail(email) {
    const normalized = typeof email === "string" ? email.trim().toLowerCase() : "";
    if (!normalized) {
      return "Ingresa tu correo electrónico.";
    }
    if (!EMAIL_PATTERN.test(normalized)) {
      return "Ingresa un correo electrónico válido.";
    }
    return "";
  }

  static validatePassword(password) {
    if (typeof password !== "string" || !password) {
      return "Ingresa tu contraseña.";
    }
    if (password.length < 6) {
      return "La contraseña debe tener al menos 6 caracteres.";
    }
    return "";
  }

  static validateName(value, label) {
    const normalized = typeof value === "string" ? value.trim() : "";
    if (normalized.length < 2) {
      return `Ingresa tu ${label} (mínimo 2 caracteres).`;
    }
    return "";
  }

  static validateRole(role) {
    if (!role || !VALID_ROLES.includes(role)) {
      return "Selecciona un tipo de cuenta válido.";
    }
    return "";
  }

  static assertLoginInput({ email, password } = {}) {
    const errors = {};
    const emailErr = AuthValidators.validateEmail(email);
    const passwordErr = AuthValidators.validatePassword(password);

    if (emailErr) errors.email = emailErr;
    if (passwordErr) errors.password = passwordErr;

    if (Object.keys(errors).length > 0) {
      throw new ValidationError("Por favor corrige los campos marcados.", errors);
    }
  }

  static assertRegisterInput({
    firstName,
    lastName,
    email,
    role,
    password,
    confirmPassword,
    acceptTerms,
  } = {}) {
    const errors = {};

    const firstNameErr = AuthValidators.validateName(firstName, "nombre");
    const lastNameErr = AuthValidators.validateName(lastName, "apellido");
    const emailErr = AuthValidators.validateEmail(email);
    const roleErr = AuthValidators.validateRole(role);
    const passwordErr = AuthValidators.validatePassword(password);

    if (firstNameErr) errors.firstName = firstNameErr;
    if (lastNameErr) errors.lastName = lastNameErr;
    if (emailErr) errors.email = emailErr;
    if (roleErr) errors.role = roleErr;
    if (passwordErr) errors.password = passwordErr;

    if (confirmPassword !== undefined && password !== confirmPassword) {
      errors.confirmPassword = "Las contraseñas no coinciden.";
    }

    if (acceptTerms !== undefined && !acceptTerms) {
      errors.acceptTerms = "Debes aceptar los términos para continuar.";
    }

    if (Object.keys(errors).length > 0) {
      throw new ValidationError("Por favor verifica los datos de registro.", errors);
    }
  }

  static assertRecoveryInput({ email } = {}) {
    const emailErr = AuthValidators.validateEmail(email);
    if (emailErr) {
      throw new ValidationError(emailErr, { email: emailErr });
    }
  }
}
