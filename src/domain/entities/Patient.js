/**
 * Entidad de dominio: Patient (SRP)
 * Representa un paciente pediátrico (0 a 12 años) vinculado a un representante.
 */

export function calculateAgeDetails(birthDateStr, referenceDate = new Date()) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(birthDateStr ?? "").trim());
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  // Validar que la fecha exista realmente en el calendario (evita 2025-02-31)
  const birthUtc = new Date(Date.UTC(year, month - 1, day));
  if (
    birthUtc.getUTCFullYear() !== year ||
    birthUtc.getUTCMonth() !== month - 1 ||
    birthUtc.getUTCDate() !== day
  ) {
    return null;
  }

  const refYear = referenceDate.getFullYear();
  const refMonth = referenceDate.getMonth() + 1;
  const refDay = referenceDate.getDate();

  const refUtc = new Date(Date.UTC(refYear, refMonth - 1, refDay));
  if (birthUtc.getTime() > refUtc.getTime()) {
    return { isFuture: true, years: -1, months: 0, label: "Fecha futura" };
  }

  let years = refYear - year;
  let months = refMonth - month;
  if (refDay < day) {
    months -= 1;
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }

  let label;
  if (years === 0) {
    if (months === 0) {
      const diffDays = Math.floor((refUtc.getTime() - birthUtc.getTime()) / (1000 * 60 * 60 * 24));
      label = diffDays === 1 ? "1 día" : `${diffDays} días`;
    } else {
      label = months === 1 ? "1 mes" : `${months} meses`;
    }
  } else if (months === 0) {
    label = years === 1 ? "1 año" : `${years} años`;
  } else {
    const yearWord = years === 1 ? "1 año" : `${years} años`;
    const monthWord = months === 1 ? "1 mes" : `${months} meses`;
    label = `${yearWord} y ${monthWord}`;
  }

  return { isFuture: false, years, months, label };
}

export class Patient {
  constructor({
    id,
    representativeId,
    firstName,
    lastName,
    birthDate,
    gender,
    createdAt = new Date().toISOString(),
    updatedAt = createdAt,
  }) {
    this.id = id;
    this.representativeId = representativeId;
    this.firstName = String(firstName ?? "").trim();
    this.lastName = String(lastName ?? "").trim();
    this.birthDate = String(birthDate ?? "").trim();
    this.gender = String(gender ?? "").trim().toLowerCase();
    this.createdAt = createdAt;
    this.updatedAt = updatedAt;
  }

  get fullName() {
    return `${this.firstName} ${this.lastName}`.trim();
  }

  toPublicJSON(referenceDate = new Date()) {
    const age = calculateAgeDetails(this.birthDate, referenceDate);
    return {
      id: this.id,
      representativeId: this.representativeId,
      firstName: this.firstName,
      lastName: this.lastName,
      fullName: this.fullName,
      birthDate: this.birthDate,
      gender: this.gender,
      ageYears: age ? age.years : null,
      ageMonths: age ? age.months : null,
      ageLabel: age ? age.label : "",
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
    };
  }

  toPersistence() {
    return {
      id: this.id,
      representativeId: this.representativeId,
      firstName: this.firstName,
      lastName: this.lastName,
      birthDate: this.birthDate,
      gender: this.gender,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
    };
  }
}
