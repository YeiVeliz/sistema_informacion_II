import { UnauthorizedError } from "../../domain/errors/AppError.js";
import { AuthValidators } from "../../domain/validators/AuthValidators.js";

const ONE_DAY_SECONDS = 60 * 60 * 24;
const SEVEN_DAYS_SECONDS = ONE_DAY_SECONDS * 7;

/**
 * Caso de uso: Iniciar sesión (SRP + DIP).
 * Depende únicamente de abstracciones inyectadas (userReader, passwordHasher, tokenService).
 */
export class LoginUserUseCase {
  constructor({ userReader, passwordHasher, tokenService }) {
    this.userReader = userReader;
    this.passwordHasher = passwordHasher;
    this.tokenService = tokenService;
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

    const expiresInSeconds = remember ? SEVEN_DAYS_SECONDS : ONE_DAY_SECONDS;
    const token = this.tokenService.sign(
      {
        sub: user.id,
        email: user.email,
        role: user.role,
      },
      { expiresInSeconds }
    );

    return {
      token,
      expiresInSeconds,
      user: user.toPublicJSON(),
    };
  }
}
