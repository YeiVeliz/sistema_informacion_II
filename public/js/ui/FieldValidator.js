const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ADMIN_LOGIN_IDENTIFIER = "administrador";
const VALID_GENDERS = ["masculino", "femenino"];

/**
 * Validadores de campos en el cliente (SRP + OCP).
 */
export const FieldValidator = Object.freeze({
  email(value) {
    const trimmed = value.trim();
    if (!trimmed) return "Ingresa tu correo electrónico.";
    if (!EMAIL_PATTERN.test(trimmed)) return "Ingresa un correo electrónico válido.";
    return "";
  },

  loginIdentifier(value) {
    const trimmed = value.trim();
    if (!trimmed) return "Ingresa tu correo electrónico.";
    if (trimmed.toLowerCase() === ADMIN_LOGIN_IDENTIFIER) return "";
    if (!EMAIL_PATTERN.test(trimmed)) return "Ingresa un correo electrónico válido.";
    return "";
  },

  password(value) {
    if (!value) return "Ingresa tu contraseña.";
    if (value.length < 6) return "La contraseña debe tener al menos 6 caracteres.";
    return "";
  },

  requiredText(value, label) {
    return value.trim().length >= 2 ? "" : `Ingresa tu ${label} (mínimo 2 caracteres).`;
  },

  gender(value) {
    return VALID_GENDERS.includes(value) ? "" : "Selecciona tu género.";
  },

  role(value) {
    return value === "licenciado"
      ? ""
      : "Solo se permite crear cuentas con el rol de licenciado.";
  },

  confirmPassword(password, confirm) {
    if (!confirm) return "Confirma tu contraseña.";
    if (password !== confirm) return "Las contraseñas no coinciden.";
    return "";
  },

  terms(checked) {
    return checked ? "" : "Debes aceptar los términos para continuar.";
  },
});
