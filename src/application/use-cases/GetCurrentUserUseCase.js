import { ForbiddenError, UnauthorizedError } from "../../domain/errors/AppError.js";

/**
 * Caso de uso: Obtener el perfil del usuario autenticado (SRP + ISP + DIP).
 */
export class GetCurrentUserUseCase {
  constructor({ userReader }) {
    this.userReader = userReader;
  }

  async execute(userId) {
    if (!userId) {
      throw new UnauthorizedError("Sesión no válida.");
    }

    const user = await this.userReader.findById(userId);
    if (!user) {
      throw new UnauthorizedError("Usuario no encontrado o sesión expirada.");
    }

    if (!user.active) {
      throw new ForbiddenError(
        "Tu cuenta se encuentra desactivada. Contacta al administrador."
      );
    }

    return {
      user: user.toPublicJSON(),
    };
  }
}
