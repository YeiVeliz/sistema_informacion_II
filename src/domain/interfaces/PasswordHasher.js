/**
 * Contrato de cifrado/verificación de contraseñas (ISP + DIP + LSP).
 */
export class PasswordHasher {
  async hash(_plainPassword) {
    throw new Error("Método 'hash' debe ser implementado.");
  }

  async verify(_plainPassword, _storedHash) {
    throw new Error("Método 'verify' debe ser implementado.");
  }
}
