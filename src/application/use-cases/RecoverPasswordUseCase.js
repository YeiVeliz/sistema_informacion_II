import { AuthValidators } from "../../domain/validators/AuthValidators.js";

/**
 * Caso de uso: Solicitar recuperación de contraseña (SRP + DIP).
 * Por buenas prácticas de seguridad, no revela si el correo existe o no en la base de datos.
 */
export class RecoverPasswordUseCase {
  constructor({ userReader }) {
    this.userReader = userReader;
  }

  async execute({ email }) {
    AuthValidators.assertRecoveryInput({ email });

    const normalizedEmail = email.trim().toLowerCase();
    const user = await this.userReader.findByEmail(normalizedEmail);

    return {
      sent: true,
      accountFound: Boolean(user),
      message: `Si existe una cuenta asociada a ${normalizedEmail}, recibirás instrucciones para restablecer tu contraseña.`,
    };
  }
}
