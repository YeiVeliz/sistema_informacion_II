import { ForbiddenError, UnauthorizedError } from "../../domain/errors/AppError.js";
import { AuthValidators } from "../../domain/validators/AuthValidators.js";

const ONE_DAY_SECONDS = 60 * 60 * 24;
const SEVEN_DAYS_SECONDS = ONE_DAY_SECONDS * 7;

/**
 * Caso de uso: Iniciar sesión (SRP + DIP).
 * Valida credenciales únicas, bloquea cuentas desactivadas y registra el acceso en auditoría.
 */
export class LoginUserUseCase {
  constructor({ userReader, passwordHasher, tokenService, auditLogger = null }) {
    this.userReader = userReader;
    this.passwordHasher = passwordHasher;
    this.tokenService = tokenService;
    this.auditLogger = auditLogger;
  }

  async execute({ email, password, remember = false }) {
    AuthValidators.assertLoginInput({ email, password });

    const normalizedEmail = email.trim().toLowerCase();
    const user = await this.userReader.findByEmail(normalizedEmail);

    if (!user) {
      throw new UnauthorizedError("Correo electrónico o contraseña incorrectos.");
    }

    const isPasswordValid = await this.passwordHasher.verify(password, user.passwordHash);
    if (!isPasswordValid) {
      throw new UnauthorizedError("Correo electrónico o contraseña incorrectos.");
    }

    if (!user.active) {
      throw new ForbiddenError(
        "Tu cuenta se encuentra desactivada. Contacta al administrador para reactivarla."
      );
    }

    const expiresInSeconds = remember ? SEVEN_DAYS_SECONDS : ONE_DAY_SECONDS;
    const token = this.tokenService.sign(
      {
        sub: user.id,
        email: user.email,
        role: user.role,
      },
      { expiresInSeconds }
    );

    await this.auditLogger?.record({
      actor: user,
      action: "INICIO_SESION",
      tableName: "users",
      recordId: user.id,
      details: `Inicio de sesión exitoso (${user.role}).`,
    });

    return {
      token,
      expiresInSeconds,
      user: user.toPublicJSON(),
    };
  }
}
