const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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

  password(value) {
    if (!value) return "Ingresa tu contraseña.";
    if (value.length < 6) return "La contraseña debe tener al menos 6 caracteres.";
    return "";
  },

  requiredText(value, label) {
    return value.trim().length >= 2 ? "" : `Ingresa tu ${label} (mínimo 2 caracteres).`;
  },

  role(value) {
    return value ? "" : "Selecciona un tipo de cuenta.";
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
