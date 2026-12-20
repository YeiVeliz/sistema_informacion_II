import crypto from "node:crypto";
import { Representative, normalizeCedula } from "../../../domain/entities/Representative.js";
import { ConflictError, NotFoundError } from "../../../domain/errors/AppError.js";
import { ClinicalValidators } from "../../../domain/validators/ClinicalValidators.js";

function normalizeSearch(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
}

/**
 * Casos de uso: Gestión de Representantes (Registrar, Consultar, Actualizar).
 */
export class RepresentativeUseCases {
  constructor({ representativeRepository, patientRepository, auditLogger = null }) {
    this.representativeRepository = representativeRepository;
    this.patientRepository = patientRepository;
    this.auditLogger = auditLogger;
  }

  async list({ query = "" } = {}) {
    const [representatives, patients] = await Promise.all([
      this.representativeRepository.findAll(),
      this.patientRepository.findAll(),
    ]);

    const patientCountByRep = new Map();
    patients.forEach((p) => {
      patientCountByRep.set(
        p.representativeId,
        (patientCountByRep.get(p.representativeId) || 0) + 1
      );
    });

    const term = normalizeSearch(query);
    const filtered = term
      ? representatives.filter((rep) => {
          const haystack = normalizeSearch(
            `${rep.cedula} ${rep.firstName} ${rep.lastName} ${rep.phone}`
          );
          return haystack.includes(term);
        })
      : representatives;

    return filtered
      .sort((a, b) => a.fullName.localeCompare(b.fullName, "es"))
      .map((rep) => ({
        ...rep.toPublicJSON(),
        patientsCount: patientCountByRep.get(rep.id) || 0,
      }));
  }

  async getById(id) {
    const rep = await this.representativeRepository.findById(id);
    if (!rep) {
      throw new NotFoundError("Representante no encontrado.");
    }
    const patients = await this.patientRepository.findByRepresentativeId(rep.id);
    return {
      representative: rep.toPublicJSON(),
      patients: patients.map((p) => p.toPublicJSON()),
    };
  }

  async create({ cedula, firstName, lastName, phone, address }, actor = null) {
    ClinicalValidators.assertRepresentativeInput({
      cedula,
      firstName,
      lastName,
      phone,
      address,
    });

    const normalizedCedula = normalizeCedula(cedula);
    const existing = await this.representativeRepository.findByCedula(normalizedCedula);
    if (existing) {
      throw new ConflictError("Ya existe un representante registrado con esta cédula.");
    }

    const rep = new Representative({
      id: crypto.randomUUID(),
      cedula: normalizedCedula,
      firstName,
      lastName,
      phone,
      address,
    });

    await this.representativeRepository.save(rep);
    await this.auditLogger?.record({
      actor,
      action: "CREAR_REPRESENTANTE",
      tableName: "representatives",
      recordId: rep.id,
      details: `Representante registrado: ${rep.fullName} (C.I. ${rep.cedula}).`,
    });

    return { representative: rep.toPublicJSON() };
  }

  async update(id, { cedula, firstName, lastName, phone, address }, actor = null) {
    const existing = await this.representativeRepository.findById(id);
    if (!existing) {
      throw new NotFoundError("Representante no encontrado.");
    }

    ClinicalValidators.assertRepresentativeInput({
      cedula,
      firstName,
      lastName,
      phone,
      address,
    });

    const normalizedCedula = normalizeCedula(cedula);
    const sameCedula = await this.representativeRepository.findByCedula(normalizedCedula);
    if (sameCedula && sameCedula.id !== existing.id) {
      throw new ConflictError("Ya existe otro representante registrado con esta cédula.");
    }

    const updated = new Representative({
      id: existing.id,
      cedula: normalizedCedula,
      firstName,
      lastName,
      phone,
      address,
      createdAt: existing.createdAt,
      updatedAt: new Date().toISOString(),
    });

    await this.representativeRepository.save(updated);
    await this.auditLogger?.record({
      actor,
      action: "EDITAR_REPRESENTANTE",
      tableName: "representatives",
      recordId: updated.id,
      details: `Representante actualizado: ${updated.fullName} (C.I. ${updated.cedula}).`,
    });

    return { representative: updated.toPublicJSON() };
  }
}
