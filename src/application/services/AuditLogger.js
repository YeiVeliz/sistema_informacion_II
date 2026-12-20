import crypto from "node:crypto";
import { AuditLog } from "../../domain/entities/AuditLog.js";

/**
 * Servicio de aplicación para registrar automáticamente acciones críticas
 * en la bitácora de auditoría inmutable (SRP + DIP).
 */
export class AuditLogger {
  constructor(auditLogRepository = null) {
    this.auditLogRepository = auditLogRepository;
  }

  async record({ actor = null, action, tableName, recordId = "—", details = "" }) {
    if (!this.auditLogRepository) return null;

    const entry = new AuditLog({
      id: crypto.randomUUID(),
      userId: actor?.id || actor?.sub || null,
      userName: actor?.fullName || actor?.name || actor?.email || "Sistema",
      userEmail: actor?.email || "",
      userRole: actor?.role || "",
      action,
      tableName,
      recordId: String(recordId ?? "—"),
      details,
    });

    await this.auditLogRepository.append(entry);
    return entry;
  }
}
