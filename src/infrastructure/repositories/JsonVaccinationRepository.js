import { VaccinationRecord } from "../../domain/entities/VaccinationRecord.js";
import { VaccinationRepository } from "../../domain/interfaces/ClinicalRepositories.js";
import { JsonCollectionStore } from "./JsonCollectionStore.js";

function sortChronologically(records) {
  return [...records].sort((a, b) => {
    const byDate = a.applicationDate.localeCompare(b.applicationDate);
    if (byDate !== 0) return byDate;
    return a.createdAt.localeCompare(b.createdAt);
  });
}

/**
 * Repositorio JSON de dosis aplicadas (SRP + LSP).
 * Intencionalmente sin eliminación: solo inserción y corrección administrativa trazable.
 */
export class JsonVaccinationRepository extends VaccinationRepository {
  constructor(filePath) {
    super();
    this.store = new JsonCollectionStore(filePath, "vaccinations");
  }

  async findAll() {
    const items = await this.store.readItems();
    return sortChronologically(items.map((record) => new VaccinationRecord(record)));
  }

  async findById(id) {
    const items = await this.store.readItems();
    const found = items.find((item) => item.id === id);
    return found ? new VaccinationRecord(found) : null;
  }

  async findByPatientId(patientId) {
    const items = await this.store.readItems();
    const matching = items
      .filter((item) => item.patientId === patientId)
      .map((record) => new VaccinationRecord(record));
    return sortChronologically(matching);
  }

  async append(vaccinationRecord) {
    const record = vaccinationRecord.toPersistence();
    await this.store.updateItems((items) => {
      items.push(record);
      return vaccinationRecord;
    });
    return vaccinationRecord;
  }

  async saveCorrection(vaccinationRecord) {
    const record = vaccinationRecord.toPersistence();
    await this.store.updateItems((items) => {
      const idx = items.findIndex((item) => item.id === record.id);
      if (idx >= 0) {
        items[idx] = record;
      }
      return vaccinationRecord;
    });
    return vaccinationRecord;
  }
}
