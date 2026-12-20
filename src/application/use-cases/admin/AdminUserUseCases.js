import crypto from "node:crypto";
import { User } from "../../../domain/entities/User.js";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "../../../domain/errors/AppError.js";
import { AdminValidators } from "../../../domain/validators/AdminValidators.js";

function normalizeSearch(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
}

/**
 * Casos de uso administrativos: Gestión de usuarios del sistema (SRP + DIP).
 * Permite registrar, consultar, editar y activar/desactivar cuentas sin eliminar historial.
 */
export class AdminUserUseCases {
  constructor({ userRepository, passwordHasher, auditLogger = null }) {
    this.userRepository = userRepository;
    this.passwordHasher = passwordHasher;
    this.auditLogger = auditLogger;
  }

  async list({ query = "", role = "", status = "" } = {}) {
    const users = await this.userRepository.findAll();
    const term = normalizeSearch(query);

    return users
      .filter((u) => {
        if (role && u.role !== role) return false;
        if (status === "active" && !u.active) return false;
        if (status === "inactive" && u.active) return false;
        if (!term) return true;
        const haystack = normalizeSearch(`${u.fullName} ${u.email} ${u.role}`);
        return haystack.includes(term);
      })
      .sort((a, b) => a.fullName.localeCompare(b.fullName, "es"))
      .map((u) => u.toPublicJSON());
  }

  async create(
    { firstName, lastName = "", email, role, gender, password, active = true },
    actor = null
  ) {
    AdminValidators.assertCreateUserInput({
      firstName,
      lastName,
      email,
      role,
      gender,
      password,
    });

    const normalizedEmail = email.trim().toLowerCase();
    const existing = await this.userRepository.findByEmail(normalizedEmail);
    if (existing) {
      throw new ConflictError("Ya existe un usuario registrado con este correo electrónico.");
    }

    const passwordHash = await this.passwordHasher.hash(password);
    const user = new User({
      id: crypto.randomUUID(),
      firstName,
      lastName,
      email: normalizedEmail,
      role,
      gender: gender.trim().toLowerCase(),
      active: active !== false,
      passwordHash,
    });

    await this.userRepository.save(user);

    await this.auditLogger?.record({
      actor,
      action: "CREAR_USUARIO",
      tableName: "users",
      recordId: user.id,
      details: `Usuario creado: ${user.fullName} (${user.email}) · Rol: ${user.role}`,
    });

    return { user: user.toPublicJSON() };
  }

  async update(
    id,
    { firstName, lastName = "", email, role, gender, password },
    actor = null
  ) {
    const existing = await this.userRepository.findById(id);
    if (!existing) {
      throw new NotFoundError("Usuario no encontrado.");
    }

    const isDefaultAdmin = existing.email === "administrador";
    AdminValidators.assertUpdateUserInput({
      firstName,
      lastName,
      email,
      role,
      gender,
      password,
      isDefaultAdmin,
    });

    const normalizedEmail = email.trim().toLowerCase();
    const emailConflict = await this.userRepository.findByEmail(normalizedEmail);
    if (emailConflict && emailConflict.id !== existing.id) {
      throw new ConflictError("Ya existe otro usuario registrado con este correo electrónico.");
    }

    const nextPasswordHash =
      password && String(password).length > 0
        ? await this.passwordHasher.hash(password)
        : existing.passwordHash;

    const updated = new User({
      id: existing.id,
      firstName,
      lastName,
      email: normalizedEmail,
      role,
      gender: gender ? gender.trim().toLowerCase() : existing.gender,
      active: existing.active,
      passwordHash: nextPasswordHash,
      createdAt: existing.createdAt,
    });

    await this.userRepository.save(updated);

    await this.auditLogger?.record({
      actor,
      action: "EDITAR_USUARIO",
      tableName: "users",
      recordId: updated.id,
      details: `Datos actualizados para ${updated.fullName} (${updated.email}) · Rol: ${updated.role}`,
    });

    return { user: updated.toPublicJSON() };
  }

  async setActiveStatus(id, active, actor = null) {
    const existing = await this.userRepository.findById(id);
    if (!existing) {
      throw new NotFoundError("Usuario no encontrado.");
    }

    const nextActive = Boolean(active);
    if (!nextActive && actor && (actor.id === existing.id || actor.sub === existing.id)) {
      throw new ForbiddenError("No puedes desactivar tu propia cuenta de administrador activa.");
    }

    const updated = new User({
      ...existing.toPersistence(),
      active: nextActive,
    });

    await this.userRepository.save(updated);

    await this.auditLogger?.record({
      actor,
      action: nextActive ? "ACTIVAR_USUARIO" : "DESACTIVAR_USUARIO",
      tableName: "users",
      recordId: updated.id,
      details: `Cuenta ${nextActive ? "activada" : "desactivada"}: ${updated.fullName} (${updated.email})`,
    });

    return { user: updated.toPublicJSON() };
  }
}
