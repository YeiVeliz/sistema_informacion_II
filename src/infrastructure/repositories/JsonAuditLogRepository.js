import { AuditLog } from "../../domain/entities/AuditLog.js";
import { AuditLogRepository } from "../../domain/interfaces/ClinicalRepositories.js";
import { JsonCollectionStore } from "./JsonCollectionStore.js";

/**
 * Repositorio JSON inmutable (solo inserción) de la bitácora de auditoría (SRP + LSP).
 */
export class JsonAuditLogRepository extends AuditLogRepository {
  constructor(filePath) {
    super();
    this.store = new JsonCollectionStore(filePath, "auditLogs");
  }

  async findAll() {
    const items = await this.store.readItems();
    return items
      .map((record) => new AuditLog(record))
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  }

  async append(auditLog) {
    const record = auditLog.toPersistence();
    await this.store.updateItems((items) => {
      items.push(record);
      return auditLog;
    });
    return auditLog;
  }
}
