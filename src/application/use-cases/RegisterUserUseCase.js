import crypto from "node:crypto";
import { User, USER_ROLES } from "../../domain/entities/User.js";
import { ConflictError } from "../../domain/errors/AppError.js";
import { AuthValidators } from "../../domain/validators/AuthValidators.js";

/**
 * Caso de uso: Registrar un nuevo usuario con rol de licenciado (SRP + DIP).
 */
export class RegisterUserUseCase {
  constructor({ userRepository, passwordHasher, auditLogger = null }) {
    this.userRepository = userRepository;
    this.passwordHasher = passwordHasher;
    this.auditLogger = auditLogger;
  }

  async execute({
    firstName,
    lastName,
    email,
    role = USER_ROLES.LICENCIADO,
    gender,
    password,
    confirmPassword,
    acceptTerms,
  }) {
    AuthValidators.assertRegisterInput({
      firstName,
      lastName,
      email,
      role,
      gender,
      password,
      confirmPassword,
      acceptTerms,
    });

    const normalizedEmail = email.trim().toLowerCase();
    const existingUser = await this.userRepository.findByEmail(normalizedEmail);

    if (existingUser) {
      throw new ConflictError("Ya existe una cuenta registrada con este correo electrónico.");
    }

    const passwordHash = await this.passwordHasher.hash(password);
    const newUser = new User({
      id: crypto.randomUUID(),
      firstName,
      lastName,
      email: normalizedEmail,
      role: USER_ROLES.LICENCIADO,
      gender: gender.trim().toLowerCase(),
      passwordHash,
    });

    await this.userRepository.save(newUser);

    await this.auditLogger?.record({
      actor: newUser,
      action: "REGISTRO_CUENTA",
      tableName: "users",
      recordId: newUser.id,
      details: `Auto-registro de licenciado: ${newUser.fullName} (${newUser.email}).`,
    });

    return {
      user: newUser.toPublicJSON(),
    };
  }
}
