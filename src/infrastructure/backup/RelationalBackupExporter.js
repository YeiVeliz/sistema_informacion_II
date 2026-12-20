import crypto from "node:crypto";

function sqlEscape(value) {
  if (value === null || value === undefined) return "NULL";
  if (typeof value === "boolean") return value ? "TRUE" : "FALSE";
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : "NULL";
  const escaped = String(value).replace(/'/g, "''");
  return `'${escaped}'`;
}

function formatFileTimestamp(date) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(
    date.getHours()
  )}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
}

/**
 * Servicio exportador de copias de seguridad (JSON completo y SQL relacional estándar)
 * listo para almacenamiento en medios externos (SRP).
 */
export class RelationalBackupExporter {
  exportJson({
    users,
    representatives,
    patients,
    vaccines,
    vaccinations,
    auditLogs,
    generatedBy,
    generatedAt = new Date(),
  }) {
    const dataPayload = {
      users: users.map((u) => u.toPersistence()),
      representatives: representatives.map((r) => r.toPersistence()),
      patients: patients.map((p) => p.toPersistence()),
      vaccines: vaccines.map((v) => v.toPersistence()),
      vaccinations: vaccinations.map((v) => v.toPersistence()),
      auditLogs: auditLogs.map((a) => a.toPersistence()),
    };

    const checksum = crypto
      .createHash("sha256")
      .update(JSON.stringify(dataPayload))
      .digest("hex");

    const bundle = {
      metadata: {
        system: "VacuniKids",
        format: "vacunikids-backup-json-v1",
        generatedAt: generatedAt.toISOString(),
        generatedBy: generatedBy
          ? { id: generatedBy.id, name: generatedBy.fullName, email: generatedBy.email }
          : null,
        checksumSha256: checksum,
        counts: {
          users: dataPayload.users.length,
          representatives: dataPayload.representatives.length,
          patients: dataPayload.patients.length,
          vaccines: dataPayload.vaccines.length,
          vaccinations: dataPayload.vaccinations.length,
          auditLogs: dataPayload.auditLogs.length,
        },
      },
      data: dataPayload,
    };

    const content = Buffer.from(JSON.stringify(bundle, null, 2), "utf8");
    const filename = `vacunikids-respaldo-${formatFileTimestamp(generatedAt)}.json`;

    return {
      content,
      contentType: "application/json; charset=utf-8",
      filename,
      checksum,
    };
  }

  exportSql({
    users,
    representatives,
    patients,
    vaccines,
    vaccinations,
    auditLogs,
    generatedBy,
    generatedAt = new Date(),
  }) {
    const lines = [
      "-- ============================================================================",
      "-- VacuniKids — Respaldo de Base de Datos Relacional (SQL Estándar)",
      `-- Fecha de generación: ${generatedAt.toISOString()}`,
      `-- Ejecutado por: ${generatedBy ? `${generatedBy.fullName} (${generatedBy.email})` : "Sistema"}`,
      "-- ============================================================================",
      "",
      "BEGIN;",
      "",
      "CREATE TABLE IF NOT EXISTS users (",
      "  id VARCHAR(64) PRIMARY KEY,",
      "  first_name VARCHAR(100) NOT NULL,",
      "  last_name VARCHAR(100) NOT NULL,",
      "  email VARCHAR(160) UNIQUE NOT NULL,",
      "  role VARCHAR(32) NOT NULL,",
      "  gender VARCHAR(20),",
      "  active BOOLEAN NOT NULL DEFAULT TRUE,",
      "  password_hash TEXT NOT NULL,",
      "  created_at VARCHAR(40) NOT NULL",
      ");",
      "",
      "CREATE TABLE IF NOT EXISTS representatives (",
      "  id VARCHAR(64) PRIMARY KEY,",
      "  cedula VARCHAR(30) UNIQUE NOT NULL,",
      "  first_name VARCHAR(100) NOT NULL,",
      "  last_name VARCHAR(100) NOT NULL,",
      "  phone VARCHAR(40) NOT NULL,",
      "  address TEXT NOT NULL,",
      "  created_at VARCHAR(40) NOT NULL,",
      "  updated_at VARCHAR(40) NOT NULL",
      ");",
      "",
      "CREATE TABLE IF NOT EXISTS patients (",
      "  id VARCHAR(64) PRIMARY KEY,",
      "  representative_id VARCHAR(64) NOT NULL REFERENCES representatives(id),",
      "  first_name VARCHAR(100) NOT NULL,",
      "  last_name VARCHAR(100) NOT NULL,",
      "  birth_date VARCHAR(16) NOT NULL,",
      "  gender VARCHAR(20) NOT NULL,",
      "  created_at VARCHAR(40) NOT NULL,",
      "  updated_at VARCHAR(40) NOT NULL",
      ");",
      "",
      "CREATE TABLE IF NOT EXISTS vaccines (",
      "  id VARCHAR(64) PRIMARY KEY,",
      "  name VARCHAR(120) UNIQUE NOT NULL,",
      "  description TEXT NOT NULL,",
      "  recommended_doses INTEGER NOT NULL,",
      "  recommended_age VARCHAR(120) NOT NULL,",
      "  active BOOLEAN NOT NULL DEFAULT TRUE,",
      "  created_at VARCHAR(40) NOT NULL,",
      "  updated_at VARCHAR(40) NOT NULL",
      ");",
      "",
      "CREATE TABLE IF NOT EXISTS vaccinations (",
      "  id VARCHAR(64) PRIMARY KEY,",
      "  patient_id VARCHAR(64) NOT NULL REFERENCES patients(id),",
      "  vaccine_name VARCHAR(120) NOT NULL,",
      "  dose_number VARCHAR(50) NOT NULL,",
      "  batch_number VARCHAR(60) NOT NULL,",
      "  application_date VARCHAR(16) NOT NULL,",
      "  registered_by_user_id VARCHAR(64) NOT NULL REFERENCES users(id),",
      "  registered_by_name VARCHAR(160) NOT NULL,",
      "  registered_by_email VARCHAR(160) NOT NULL,",
      "  created_at VARCHAR(40) NOT NULL",
      ");",
      "",
      "CREATE TABLE IF NOT EXISTS vaccination_corrections (",
      "  id VARCHAR(64) PRIMARY KEY,",
      "  vaccination_id VARCHAR(64) NOT NULL REFERENCES vaccinations(id),",
      "  reason TEXT NOT NULL,",
      "  previous_values_json TEXT NOT NULL,",
      "  new_values_json TEXT NOT NULL,",
      "  corrected_by_user_id VARCHAR(64) NOT NULL REFERENCES users(id),",
      "  corrected_by_name VARCHAR(160) NOT NULL,",
      "  corrected_at VARCHAR(40) NOT NULL",
      ");",
      "",
      "CREATE TABLE IF NOT EXISTS audit_logs (",
      "  id VARCHAR(64) PRIMARY KEY,",
      "  user_id VARCHAR(64),",
      "  user_name VARCHAR(160) NOT NULL,",
      "  user_email VARCHAR(160),",
      "  user_role VARCHAR(32),",
      "  action VARCHAR(64) NOT NULL,",
      "  table_name VARCHAR(64) NOT NULL,",
      "  record_id VARCHAR(64) NOT NULL,",
      "  details TEXT,",
      "  timestamp VARCHAR(40) NOT NULL",
      ");",
      "",
      "-- Datos: users",
    ];

    users.forEach((u) => {
      const r = u.toPersistence();
      lines.push(
        `INSERT INTO users (id, first_name, last_name, email, role, gender, active, password_hash, created_at) VALUES (${[
          r.id,
          r.firstName,
          r.lastName,
          r.email,
          r.role,
          r.gender,
          r.active,
          r.passwordHash,
          r.createdAt,
        ]
          .map(sqlEscape)
          .join(", ")});`
      );
    });

    lines.push("", "-- Datos: representatives");
    representatives.forEach((rep) => {
      const r = rep.toPersistence();
      lines.push(
        `INSERT INTO representatives (id, cedula, first_name, last_name, phone, address, created_at, updated_at) VALUES (${[
          r.id,
          r.cedula,
          r.firstName,
          r.lastName,
          r.phone,
          r.address,
          r.createdAt,
          r.updatedAt,
        ]
          .map(sqlEscape)
          .join(", ")});`
      );
    });

    lines.push("", "-- Datos: patients");
    patients.forEach((pat) => {
      const r = pat.toPersistence();
      lines.push(
        `INSERT INTO patients (id, representative_id, first_name, last_name, birth_date, gender, created_at, updated_at) VALUES (${[
          r.id,
          r.representativeId,
          r.firstName,
          r.lastName,
          r.birthDate,
          r.gender,
          r.createdAt,
          r.updatedAt,
        ]
          .map(sqlEscape)
          .join(", ")});`
      );
    });

    lines.push("", "-- Datos: vaccines");
    vaccines.forEach((vac) => {
      const r = vac.toPersistence();
      lines.push(
        `INSERT INTO vaccines (id, name, description, recommended_doses, recommended_age, active, created_at, updated_at) VALUES (${[
          r.id,
          r.name,
          r.description,
          r.recommendedDoses,
          r.recommendedAge,
          r.active,
          r.createdAt,
          r.updatedAt,
        ]
          .map(sqlEscape)
          .join(", ")});`
      );
    });

    lines.push("", "-- Datos: vaccinations y correcciones");
    vaccinations.forEach((v) => {
      const r = v.toPersistence();
      lines.push(
        `INSERT INTO vaccinations (id, patient_id, vaccine_name, dose_number, batch_number, application_date, registered_by_user_id, registered_by_name, registered_by_email, created_at) VALUES (${[
          r.id,
          r.patientId,
          r.vaccineName,
          r.doseNumber,
          r.batchNumber,
          r.applicationDate,
          r.registeredByUserId,
          r.registeredByName,
          r.registeredByEmail,
          r.createdAt,
        ]
          .map(sqlEscape)
          .join(", ")});`
      );

      (r.corrections || []).forEach((c) => {
        lines.push(
          `INSERT INTO vaccination_corrections (id, vaccination_id, reason, previous_values_json, new_values_json, corrected_by_user_id, corrected_by_name, corrected_at) VALUES (${[
            c.id,
            r.id,
            c.reason,
            JSON.stringify(c.previousValues),
            JSON.stringify(c.newValues),
            c.correctedByUserId,
            c.correctedByName,
            c.correctedAt,
          ]
            .map(sqlEscape)
            .join(", ")});`
        );
      });
    });

    lines.push("", "-- Datos: audit_logs");
    auditLogs.forEach((log) => {
      const r = log.toPersistence();
      lines.push(
        `INSERT INTO audit_logs (id, user_id, user_name, user_email, user_role, action, table_name, record_id, details, timestamp) VALUES (${[
          r.id,
          r.userId,
          r.userName,
          r.userEmail,
          r.userRole,
          r.action,
          r.tableName,
          r.recordId,
          r.details,
          r.timestamp,
        ]
          .map(sqlEscape)
          .join(", ")});`
      );
    });

    lines.push("", "COMMIT;", "");

    const sqlText = lines.join("\n");
    const content = Buffer.from(sqlText, "utf8");
    const checksum = crypto.createHash("sha256").update(content).digest("hex");
    const filename = `vacunikids-respaldo-relacional-${formatFileTimestamp(generatedAt)}.sql`;

    return {
      content,
      contentType: "application/sql; charset=utf-8",
      filename,
      checksum,
    };
  }
}
