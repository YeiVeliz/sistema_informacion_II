/**
 * Contratos de repositorios clínicos, administrativos y servicios auxiliares (ISP + DIP).
 */
export class RepresentativeRepository {
  async findAll() {
    throw new Error("RepresentativeRepository.findAll() debe ser implementado.");
  }

  async findById(_id) {
    throw new Error("RepresentativeRepository.findById() debe ser implementado.");
  }

  async findByCedula(_cedula) {
    throw new Error("RepresentativeRepository.findByCedula() debe ser implementado.");
  }

  async save(_representative) {
    throw new Error("RepresentativeRepository.save() debe ser implementado.");
  }
}

export class PatientRepository {
  async findAll() {
    throw new Error("PatientRepository.findAll() debe ser implementado.");
  }

  async findById(_id) {
    throw new Error("PatientRepository.findById() debe ser implementado.");
  }

  async findByRepresentativeId(_representativeId) {
    throw new Error("PatientRepository.findByRepresentativeId() debe ser implementado.");
  }

  async save(_patient) {
    throw new Error("PatientRepository.save() debe ser implementado.");
  }
}

/**
 * Repositorio de vacunaciones intencionalmente sin métodos de eliminación.
 * Solo permite insertar nuevas dosis y aplicar correcciones administrativas trazables.
 */
export class VaccinationRepository {
  async findAll() {
    throw new Error("VaccinationRepository.findAll() debe ser implementado.");
  }

  async findById(_id) {
    throw new Error("VaccinationRepository.findById() debe ser implementado.");
  }

  async findByPatientId(_patientId) {
    throw new Error("VaccinationRepository.findByPatientId() debe ser implementado.");
  }

  async append(_vaccinationRecord) {
    throw new Error("VaccinationRepository.append() debe ser implementado.");
  }

  async saveCorrection(_vaccinationRecord) {
    throw new Error("VaccinationRepository.saveCorrection() debe ser implementado.");
  }
}

export class VaccineRepository {
  async findAll() {
    throw new Error("VaccineRepository.findAll() debe ser implementado.");
  }

  async findById(_id) {
    throw new Error("VaccineRepository.findById() debe ser implementado.");
  }

  async findByName(_name) {
    throw new Error("VaccineRepository.findByName() debe ser implementado.");
  }

  async count() {
    throw new Error("VaccineRepository.count() debe ser implementado.");
  }

  async save(_vaccine) {
    throw new Error("VaccineRepository.save() debe ser implementado.");
  }
}

/**
 * Repositorio de bitácora de auditoría inmutable (solo lectura e inserción).
 */
export class AuditLogRepository {
  async findAll() {
    throw new Error("AuditLogRepository.findAll() debe ser implementado.");
  }

  async append(_auditLog) {
    throw new Error("AuditLogRepository.append() debe ser implementado.");
  }
}

export class VaccinationCardPdfService {
  generate(_payload) {
    throw new Error("VaccinationCardPdfService.generate() debe ser implementado.");
  }
}
