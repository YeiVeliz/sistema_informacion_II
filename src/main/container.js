import crypto from "node:crypto";
import { User, USER_GENDERS, USER_ROLES } from "../domain/entities/User.js";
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

  async function ensureAdminUser() {
    const existingAdmin = await userRepository.findByEmail(config.adminAccount.email);
    if (existingAdmin) return existingAdmin;

    const adminPasswordHash = await passwordHasher.hash(config.adminAccount.password);
    const adminUser = new User({
      id: crypto.randomUUID(),
      firstName: config.adminAccount.firstName,
      lastName: config.adminAccount.lastName,
      email: config.adminAccount.email,
      role: USER_ROLES.ADMIN,
      gender: USER_GENDERS.MASCULINO,
      passwordHash: adminPasswordHash,
    });

    return userRepository.save(adminUser);
  }

  async function seedDemoUserIfEmpty() {
    const initialTotal = await userRepository.count();
    await ensureAdminUser();

    if (initialTotal > 0) return;

    const demoPasswordHash = await passwordHasher.hash("Vacuni2026");
    const demoUser = new User({
      id: crypto.randomUUID(),
      firstName: "Gregory",
      lastName: "House",
      email: "demo@vacunikids.com",
      role: USER_ROLES.LICENCIADO,
      gender: USER_GENDERS.MASCULINO,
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
    ensureAdminUser,
    seedDemoUserIfEmpty,
  };
}
