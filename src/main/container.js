import crypto from "node:crypto";
import { User } from "../domain/entities/User.js";
import { LoginUserUseCase } from "../application/use-cases/LoginUserUseCase.js";
import { RegisterUserUseCase } from "../application/use-cases/RegisterUserUseCase.js";
import { GetCurrentUserUseCase } from "../application/use-cases/GetCurrentUserUseCase.js";
import { RecoverPasswordUseCase } from "../application/use-cases/RecoverPasswordUseCase.js";
import { JsonUserRepository } from "../infrastructure/repositories/JsonUserRepository.js";
import { ScryptPasswordHasher } from "../infrastructure/security/ScryptPasswordHasher.js";
import { HmacTokenService } from "../infrastructure/security/HmacTokenService.js";
import { AuthController } from "../presentation/http/controllers/AuthController.js";
import { createAuthMiddleware } from "../presentation/http/middlewares/AuthMiddleware.js";
import { config } from "./config.js";

/**
 * Composition Root / Contenedor de Inyección de Dependencias (DIP).
 * Único lugar donde se instancian implementaciones concretas y se ensamblan las capas.
 */
export function createContainer(overrides = {}) {
  const userRepository =
    overrides.userRepository || new JsonUserRepository(config.usersDataFile);
  const passwordHasher = overrides.passwordHasher || new ScryptPasswordHasher();
  const tokenService =
    overrides.tokenService || new HmacTokenService(config.tokenSecret);

  const loginUserUseCase = new LoginUserUseCase({
    userReader: userRepository,
    passwordHasher,
    tokenService,
  });

  const registerUserUseCase = new RegisterUserUseCase({
    userRepository,
    passwordHasher,
  });

  const getCurrentUserUseCase = new GetCurrentUserUseCase({
    userReader: userRepository,
  });

  const recoverPasswordUseCase = new RecoverPasswordUseCase({
    userReader: userRepository,
  });

  const authController = new AuthController({
    loginUserUseCase,
    registerUserUseCase,
    getCurrentUserUseCase,
    recoverPasswordUseCase,
  });

  const authMiddleware = createAuthMiddleware(tokenService);

  async function seedDemoUserIfEmpty() {
    const total = await userRepository.count();
    if (total > 0) return;

    const demoPasswordHash = await passwordHasher.hash("Vacuni2026");
    const demoUser = new User({
      id: crypto.randomUUID(),
      firstName: "Gregory",
      lastName: "House",
      email: "demo@vacunikids.com",
      role: "salud",
      passwordHash: demoPasswordHash,
    });

    await userRepository.save(demoUser);
  }

  return {
    userRepository,
    passwordHasher,
    tokenService,
    loginUserUseCase,
    registerUserUseCase,
    getCurrentUserUseCase,
    recoverPasswordUseCase,
    authController,
    authMiddleware,
    seedDemoUserIfEmpty,
  };
}
