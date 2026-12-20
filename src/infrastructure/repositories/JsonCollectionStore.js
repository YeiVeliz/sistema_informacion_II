import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

/**
 * Almacén atómico genérico para colecciones en archivos JSON (SRP).
 * Serializa escrituras mediante cola de promesas y renombrado atómico.
 */
export class JsonCollectionStore {
  constructor(filePath, rootKey) {
    this.filePath = filePath;
    this.rootKey = rootKey;
    this.writeLock = Promise.resolve();
  }

  async #ensureFile() {
    const dir = path.dirname(this.filePath);
    await fs.mkdir(dir, { recursive: true });
    try {
      await fs.access(this.filePath);
    } catch {
      const empty = { [this.rootKey]: [] };
      await fs.writeFile(this.filePath, JSON.stringify(empty, null, 2), "utf8");
    }
  }

  async readItems() {
    await this.#ensureFile();
    const raw = await fs.readFile(this.filePath, "utf8");
    if (!raw.trim()) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed[this.rootKey]) ? parsed[this.rootKey] : [];
  }

  async updateItems(mutator) {
    const operation = this.writeLock.then(async () => {
      const items = await this.readItems();
      const result = await mutator(items);
      const payload = { [this.rootKey]: items };
      const tmpPath = `${this.filePath}.${process.pid}.${crypto.randomUUID()}.tmp`;
      await fs.writeFile(tmpPath, JSON.stringify(payload, null, 2), "utf8");
      await fs.rename(tmpPath, this.filePath);
      return result;
    });

    this.writeLock = operation.catch(() => {});
    return operation;
  }
}
