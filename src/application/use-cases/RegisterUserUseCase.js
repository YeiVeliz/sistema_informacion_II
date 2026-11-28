import crypto from "node:crypto";
import { User } from "../../domain/entities/User.js";
import { ConflictError } from "../../domain/errors/AppError.js";
import { AuthValidators } from "../../domain/validators/AuthValidators.js";

/**
 * Caso de uso: Registrar un nuevo usuario (SRP + DIP).
 */
export class RegisterUserUseCase {
  constructor({ userRepository, passwordHasher }) {
    this.userRepository = userRepository;
    this.passwordHasher = passwordHasher;
  }

  async execute({
    firstName,
    lastName,
    email,
    role,
    password,
    confirmPassword,
    acceptTerms,
  }) {
    AuthValidators.assertRegisterInput({
      firstName,
      lastName,
      email,
      role,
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
      role,
      passwordHash,
    });

    await this.userRepository.save(newUser);

    return {
      user: newUser.toPublicJSON(),
    };
  }
}
