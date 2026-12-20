import { Vaccine } from "../../domain/entities/Vaccine.js";
import { VaccineRepository } from "../../domain/interfaces/ClinicalRepositories.js";
import { JsonCollectionStore } from "./JsonCollectionStore.js";

/**
 * Repositorio JSON del catálogo de vacunas (SRP + LSP).
 */
export class JsonVaccineRepository extends VaccineRepository {
  constructor(filePath) {
    super();
    this.store = new JsonCollectionStore(filePath, "vaccines");
  }

  async findAll() {
    const items = await this.store.readItems();
    return items
      .map((record) => new Vaccine(record))
      .sort((a, b) => a.name.localeCompare(b.name, "es"));
  }

  async findById(id) {
    const items = await this.store.readItems();
    const found = items.find((item) => item.id === id);
    return found ? new Vaccine(found) : null;
  }

  async findByName(name) {
    const normalized = String(name ?? "").trim().toLowerCase();
    const items = await this.store.readItems();
    const found = items.find(
      (item) => String(item.name ?? "").trim().toLowerCase() === normalized
    );
    return found ? new Vaccine(found) : null;
  }

  async count() {
    const items = await this.store.readItems();
    return items.length;
  }

  async save(vaccine) {
    const record = vaccine.toPersistence();
    await this.store.updateItems((items) => {
      const idx = items.findIndex((item) => item.id === record.id);
      if (idx >= 0) {
        items[idx] = record;
      } else {
        items.push(record);
      }
      return vaccine;
    });
    return vaccine;
  }
}
