/**
 * Contrato de generación y verificación de tokens de sesión (ISP + DIP + LSP).
 */
export class TokenService {
  sign(_payload, _options = {}) {
    throw new Error("Método 'sign' debe ser implementado.");
  }

  verify(_token) {
    throw new Error("Método 'verify' debe ser implementado.");
  }
}
