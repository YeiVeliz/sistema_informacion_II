/**
 * Entidad de dominio: User (SRP)
 * Representa un usuario del sistema VacuniKids y encapsula su transformación segura a DTO público.
 */
export const USER_ROLES = Object.freeze({
  ADMIN: "administrador",
  LICENCIADO: "licenciado",
});

export const USER_GENDERS = Object.freeze({
  MASCULINO: "masculino",
  FEMENINO: "femenino",
});

export const REGISTERABLE_ROLES = Object.freeze([USER_ROLES.LICENCIADO]);
export const VALID_ROLES = Object.freeze([USER_ROLES.ADMIN, USER_ROLES.LICENCIADO]);
export const VALID_GENDERS = Object.freeze([
  USER_GENDERS.MASCULINO,
  USER_GENDERS.FEMENINO,
]);

export class User {
  constructor({
    id,
    firstName,
    lastName = "",
    email,
    role,
    gender = null,
    active = true,
    passwordHash,
    createdAt = new Date().toISOString(),
  }) {
    this.id = id;
    this.firstName = (firstName ?? "").trim();
    this.lastName = (lastName ?? "").trim();
    this.email = email.trim().toLowerCase();
    this.role = role;
    this.gender =
      typeof gender === "string" && gender.trim()
        ? gender.trim().toLowerCase()
        : null;
    this.active = active !== false;
    this.passwordHash = passwordHash;
    this.createdAt = createdAt;
  }

  get fullName() {
    return `${this.firstName} ${this.lastName}`.trim();
  }

  /**
   * Devuelve una vista segura del usuario sin exponer el hash de la contraseña.
   */
  toPublicJSON() {
    return {
      id: this.id,
      firstName: this.firstName,
      lastName: this.lastName,
      fullName: this.fullName,
      email: this.email,
      role: this.role,
      gender: this.gender,
      active: this.active,
      createdAt: this.createdAt,
    };
  }

  /**
   * Serialización completa para persistencia en repositorio.
   */
  toPersistence() {
    return {
      id: this.id,
      firstName: this.firstName,
      lastName: this.lastName,
      email: this.email,
      role: this.role,
      gender: this.gender,
      active: this.active,
      passwordHash: this.passwordHash,
      createdAt: this.createdAt,
    };
  }
}
