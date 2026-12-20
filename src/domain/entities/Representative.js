/**
 * Entidad de dominio: Representative (SRP)
 * Representa al padre, madre o representante legal de uno o más pacientes pediátricos.
 */
export function normalizeCedula(value) {
  return String(value ?? "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "");
}

export class Representative {
  constructor({
    id,
    cedula,
    firstName,
    lastName,
    phone,
    address,
    createdAt = new Date().toISOString(),
    updatedAt = createdAt,
  }) {
    this.id = id;
    this.cedula = normalizeCedula(cedula);
    this.firstName = String(firstName ?? "").trim();
    this.lastName = String(lastName ?? "").trim();
    this.phone = String(phone ?? "").trim();
    this.address = String(address ?? "").trim();
    this.createdAt = createdAt;
    this.updatedAt = updatedAt;
  }

  get fullName() {
    return `${this.firstName} ${this.lastName}`.trim();
  }

  toPublicJSON() {
    return {
      id: this.id,
      cedula: this.cedula,
      firstName: this.firstName,
      lastName: this.lastName,
      fullName: this.fullName,
      phone: this.phone,
      address: this.address,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
    };
  }

  toPersistence() {
    return {
      id: this.id,
      cedula: this.cedula,
      firstName: this.firstName,
      lastName: this.lastName,
      phone: this.phone,
      address: this.address,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
    };
  }
}
