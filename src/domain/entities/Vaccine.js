/**
 * Entidad de dominio: Vaccine (SRP)
 * Representa un biológico configurado dentro del catálogo de vacunación pediátrica.
 */
export const DEFAULT_VACCINE_SCHEME = Object.freeze([
  {
    name: "BCG",
    description: "Vacuna contra formas graves de tuberculosis (meníngea y miliar).",
    recommendedDoses: 1,
    recommendedAge: "Recién nacido (0 meses)",
  },
  {
    name: "Hepatitis B",
    description: "Protección contra la infección por el virus de la Hepatitis B.",
    recommendedDoses: 1,
    recommendedAge: "Recién nacido (primeras 24 horas)",
  },
  {
    name: "Pentavalente (DTP-HB-Hib)",
    description: "Protección contra difteria, tétanos, tos ferina, hepatitis B y Haemophilus influenzae tipo b.",
    recommendedDoses: 3,
    recommendedAge: "2, 4 y 6 meses (+ refuerzos)",
  },
  {
    name: "Polio Inactivada (IPV)",
    description: "Vacuna inactivada contra la poliomielitis.",
    recommendedDoses: 2,
    recommendedAge: "2 y 4 meses",
  },
  {
    name: "Polio Oral (OPV)",
    description: "Vacuna oral contra la poliomielitis (dosis y refuerzos).",
    recommendedDoses: 3,
    recommendedAge: "6 meses, 18 meses y 5 años",
  },
  {
    name: "Rotavirus",
    description: "Prevención de gastroenteritis grave por rotavirus en lactantes.",
    recommendedDoses: 2,
    recommendedAge: "2 y 4 meses",
  },
  {
    name: "Neumococo Conjugada (PCV13)",
    description: "Protección contra neumonía, meningitis y otitis por neumococo.",
    recommendedDoses: 3,
    recommendedAge: "2, 4 y 12 meses",
  },
  {
    name: "Influenza Estacional",
    description: "Prevención de gripe estacional en población pediátrica.",
    recommendedDoses: 2,
    recommendedAge: "Desde los 6 meses (anual)",
  },
  {
    name: "Fiebre Amarilla",
    description: "Inmunización contra el virus de la fiebre amarilla.",
    recommendedDoses: 1,
    recommendedAge: "12 meses (1 año)",
  },
  {
    name: "SRP (Trivalente Viral)",
    description: "Protección contra sarampión, rubéola y parotiditis.",
    recommendedDoses: 2,
    recommendedAge: "12 meses y 5 años",
  },
  {
    name: "Toxoide Tetánico-Diftérico (Td)",
    description: "Refuerzo escolar contra tétanos y difteria.",
    recommendedDoses: 1,
    recommendedAge: "10 a 12 años",
  },
  {
    name: "Varicela",
    description: "Protección contra el virus varicela-zóster.",
    recommendedDoses: 2,
    recommendedAge: "12 meses y 4 a 6 años",
  },
  {
    name: "Hepatitis A",
    description: "Protección contra el virus de la Hepatitis A.",
    recommendedDoses: 2,
    recommendedAge: "12 y 18 meses",
  },
]);

export class Vaccine {
  constructor({
    id,
    name,
    description = "",
    recommendedDoses = 1,
    recommendedAge = "",
    active = true,
    createdAt = new Date().toISOString(),
    updatedAt = createdAt,
  }) {
    this.id = id;
    this.name = String(name ?? "").trim();
    this.description = String(description ?? "").trim();
    this.recommendedDoses = Number(recommendedDoses) || 1;
    this.recommendedAge = String(recommendedAge ?? "").trim();
    this.active = active !== false;
    this.createdAt = createdAt;
    this.updatedAt = updatedAt;
  }

  toPublicJSON() {
    return {
      id: this.id,
      name: this.name,
      description: this.description,
      recommendedDoses: this.recommendedDoses,
      recommendedAge: this.recommendedAge,
      active: this.active,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
    };
  }

  toPersistence() {
    return this.toPublicJSON();
  }
}
