import crypto from "node:crypto";
import { Vaccine } from "../../../domain/entities/Vaccine.js";
import { ConflictError, NotFoundError } from "../../../domain/errors/AppError.js";
import { AdminValidators } from "../../../domain/validators/AdminValidators.js";

function normalizeSearch(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
}

/**
 * Casos de uso administrativos: Catálogo y esquema de vacunas (SRP + DIP).
 */
export class AdminVaccineUseCases {
  constructor({ vaccineRepository, auditLogger = null }) {
    this.vaccineRepository = vaccineRepository;
    this.auditLogger = auditLogger;
  }

  async list({ query = "", onlyActive = false } = {}) {
    const vaccines = await this.vaccineRepository.findAll();
    const term = normalizeSearch(query);

    return vaccines
      .filter((v) => {
        if (onlyActive && !v.active) return false;
        if (!term) return true;
        const haystack = normalizeSearch(`${v.name} ${v.description} ${v.recommendedAge}`);
        return haystack.includes(term);
      })
      .map((v) => v.toPublicJSON());
  }

  async create(
    { name, description, recommendedDoses, recommendedAge, active = true },
    actor = null
  ) {
    AdminValidators.assertVaccineInput({
      name,
      description,
      recommendedDoses,
      recommendedAge,
    });

    const existing = await this.vaccineRepository.findByName(name);
    if (existing) {
      throw new ConflictError("Ya existe una vacuna con este nombre en el catálogo.");
    }

    const vaccine = new Vaccine({
      id: crypto.randomUUID(),
      name,
      description,
      recommendedDoses: Number(recommendedDoses),
      recommendedAge,
      active: active !== false,
    });

    await this.vaccineRepository.save(vaccine);

    await this.auditLogger?.record({
      actor,
      action: "CREAR_VACUNA",
      tableName: "vaccines",
      recordId: vaccine.id,
      details: `Vacuna agregada al catálogo: ${vaccine.name} (${vaccine.recommendedDoses} dosis · ${vaccine.recommendedAge})`,
    });

    return { vaccine: vaccine.toPublicJSON() };
  }

  async update(
    id,
    { name, description, recommendedDoses, recommendedAge, active },
    actor = null
  ) {
    const existing = await this.vaccineRepository.findById(id);
    if (!existing) {
      throw new NotFoundError("Vacuna no encontrada en el catálogo.");
    }

    AdminValidators.assertVaccineInput({
      name,
      description,
      recommendedDoses,
      recommendedAge,
    });

    const nameConflict = await this.vaccineRepository.findByName(name);
    if (nameConflict && nameConflict.id !== existing.id) {
      throw new ConflictError("Ya existe otra vacuna registrada con ese nombre.");
    }

    const updated = new Vaccine({
      id: existing.id,
      name,
      description,
      recommendedDoses: Number(recommendedDoses),
      recommendedAge,
      active: active !== undefined ? Boolean(active) : existing.active,
      createdAt: existing.createdAt,
      updatedAt: new Date().toISOString(),
    });

    await this.vaccineRepository.save(updated);

    await this.auditLogger?.record({
      actor,
      action: "EDITAR_VACUNA",
      tableName: "vaccines",
      recordId: updated.id,
      details: `Esquema actualizado: ${updated.name} (${updated.recommendedDoses} dosis · ${updated.recommendedAge} · ${updated.active ? "Activa" : "Inactiva"})`,
    });

    return { vaccine: updated.toPublicJSON() };
  }
}
