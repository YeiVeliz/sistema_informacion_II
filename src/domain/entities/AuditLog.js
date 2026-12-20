/**
 * Entidad de dominio: AuditLog (SRP)
 * Registro automático e inmutable de acciones críticas en el sistema.
 */
export class AuditLog {
  constructor({
    id,
    userId = null,
    userName = "Sistema",
    userEmail = "",
    userRole = "",
    action,
    tableName,
    recordId = "—",
    details = "",
    timestamp = new Date().toISOString(),
  }) {
    this.id = id;
    this.userId = userId;
    this.userName = String(userName ?? "Sistema").trim();
    this.userEmail = String(userEmail ?? "").trim().toLowerCase();
    this.userRole = String(userRole ?? "").trim();
    this.action = String(action ?? "").trim().toUpperCase();
    this.tableName = String(tableName ?? "").trim().toLowerCase();
    this.recordId = String(recordId ?? "—").trim();
    this.details = String(details ?? "").trim();
    this.timestamp = timestamp;
  }

  toPublicJSON() {
    return {
      id: this.id,
      userId: this.userId,
      userName: this.userName,
      userEmail: this.userEmail,
      userRole: this.userRole,
      action: this.action,
      tableName: this.tableName,
      recordId: this.recordId,
      details: this.details,
      timestamp: this.timestamp,
    };
  }

  toPersistence() {
    return this.toPublicJSON();
  }
}
