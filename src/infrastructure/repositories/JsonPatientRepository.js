import { Patient } from "../../domain/entities/Patient.js";
import { PatientRepository } from "../../domain/interfaces/ClinicalRepositories.js";
import { JsonCollectionStore } from "./JsonCollectionStore.js";

/**
 * Repositorio JSON de pacientes pediátricos (SRP + LSP).
 */
export class JsonPatientRepository extends PatientRepository {
  constructor(filePath) {
    super();
    this.store = new JsonCollectionStore(filePath, "patients");
  }

  async findAll() {
    const items = await this.store.readItems();
    return items.map((record) => new Patient(record));
  }

  async findById(id) {
    const items = await this.store.readItems();
    const found = items.find((item) => item.id === id);
    return found ? new Patient(found) : null;
  }

  async findByRepresentativeId(representativeId) {
    const items = await this.store.readItems();
    return items
      .filter((item) => item.representativeId === representativeId)
      .map((record) => new Patient(record));
  }

  async save(patient) {
    const record = patient.toPersistence();
    await this.store.updateItems((items) => {
      const idx = items.findIndex((item) => item.id === record.id);
      if (idx >= 0) {
        items[idx] = record;
      } else {
        items.push(record);
      }
      return patient;
    });
    return patient;
  }
}
