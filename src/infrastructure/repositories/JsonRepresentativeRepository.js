import { Representative, normalizeCedula } from "../../domain/entities/Representative.js";
import { RepresentativeRepository } from "../../domain/interfaces/ClinicalRepositories.js";
import { JsonCollectionStore } from "./JsonCollectionStore.js";

/**
 * Repositorio JSON de representantes (SRP + LSP).
 */
export class JsonRepresentativeRepository extends RepresentativeRepository {
  constructor(filePath) {
    super();
    this.store = new JsonCollectionStore(filePath, "representatives");
  }

  async findAll() {
    const items = await this.store.readItems();
    return items.map((record) => new Representative(record));
  }

  async findById(id) {
    const items = await this.store.readItems();
    const found = items.find((item) => item.id === id);
    return found ? new Representative(found) : null;
  }

  async findByCedula(cedula) {
    const normalized = normalizeCedula(cedula);
    const items = await this.store.readItems();
    const found = items.find((item) => normalizeCedula(item.cedula) === normalized);
    return found ? new Representative(found) : null;
  }

  async save(representative) {
    const record = representative.toPersistence();
    await this.store.updateItems((items) => {
      const idx = items.findIndex((item) => item.id === record.id);
      if (idx >= 0) {
        items[idx] = record;
      } else {
        items.push(record);
      }
      return representative;
    });
    return representative;
  }
}
