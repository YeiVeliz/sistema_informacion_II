/**
 * Entidad de dominio: User (SRP)
 * Representa un usuario del sistema VacuniKids y encapsula su transformación segura a DTO público.
 */
export const VALID_ROLES = Object.freeze(["representante", "salud"]);

export class User {
  constructor({
    id,
    firstName,
    lastName,
    email,
    role,
    passwordHash,
    createdAt = new Date().toISOString(),
  }) {
    this.id = id;
    this.firstName = firstName.trim();
    this.lastName = lastName.trim();
    this.email = email.trim().toLowerCase();
    this.role = role;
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
      passwordHash: this.passwordHash,
      createdAt: this.createdAt,
    };
  }
}
