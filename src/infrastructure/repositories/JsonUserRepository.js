import fs from "node:fs/promises";
import path from "node:path";
import { User } from "../../domain/entities/User.js";
import { UserRepository } from "../../domain/interfaces/UserRepository.js";

/**
 * Implementación concreta de UserRepository usando almacenamiento local JSON (SRP + LSP).
 * Puede reemplazarse por SqliteUserRepository o PostgresUserRepository sin tocar los casos de uso.
 */
export class JsonUserRepository extends UserRepository {
  constructor(filePath) {
    super();
    this.filePath = filePath;
    this.writeLock = Promise.resolve();
  }

  async #ensureFile() {
    const dir = path.dirname(this.filePath);
    await fs.mkdir(dir, { recursive: true });
    try {
      await fs.access(this.filePath);
    } catch {
      await fs.writeFile(this.filePath, JSON.stringify({ users: [] }, null, 2), "utf8");
    }
  }

  async #readData() {
    await this.#ensureFile();
    const raw = await fs.readFile(this.filePath, "utf8");
    if (!raw.trim()) {
      return { users: [] };
    }
    const parsed = JSON.parse(raw);
    return { users: Array.isArray(parsed.users) ? parsed.users : [] };
  }

  async #writeData(data) {
    await this.#ensureFile();
    const tmpPath = `${this.filePath}.tmp`;
    await fs.writeFile(tmpPath, JSON.stringify(data, null, 2), "utf8");
    await fs.rename(tmpPath, this.filePath);
  }

  async findAll() {
    const { users } = await this.#readData();
    return users.map((record) => new User(record));
  }

  async findByEmail(email) {
    const normalized = email.trim().toLowerCase();
    const { users } = await this.#readData();
    const record = users.find((item) => item.email === normalized);
    return record ? new User(record) : null;
  }

  async findById(id) {
    const { users } = await this.#readData();
    const record = users.find((item) => item.id === id);
    return record ? new User(record) : null;
  }

  async count() {
    const { users } = await this.#readData();
    return users.length;
  }

  async save(user) {
    const operation = this.writeLock.then(async () => {
      const data = await this.#readData();
      const record = user.toPersistence();
      const existingIndex = data.users.findIndex((item) => item.id === record.id);

      if (existingIndex >= 0) {
        data.users[existingIndex] = record;
      } else {
        data.users.push(record);
      }

      await this.#writeData(data);
      return user;
    });

    this.writeLock = operation.catch(() => {});
    return operation;
  }
}
