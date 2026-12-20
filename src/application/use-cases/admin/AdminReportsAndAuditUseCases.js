import { USER_ROLES } from "../../../domain/entities/User.js";
import { ValidationError } from "../../../domain/errors/AppError.js";

function normalizeSearch(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
}

function csvCell(value) {
  const str = String(value ?? "");
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Casos de uso administrativos: Bitácora de auditoría, Reportes estadísticos y Respaldos (SRP + DIP).
 */
export class AdminReportsAndAuditUseCases {
  constructor({
    userRepository,
    representativeRepository,
    patientRepository,
    vaccineRepository,
    vaccinationRepository,
    auditLogRepository,
    backupExporter,
    auditLogger = null,
  }) {
    this.userRepository = userRepository;
    this.representativeRepository = representativeRepository;
    this.patientRepository = patientRepository;
    this.vaccineRepository = vaccineRepository;
    this.vaccinationRepository = vaccinationRepository;
    this.auditLogRepository = auditLogRepository;
    this.backupExporter = backupExporter;
    this.auditLogger = auditLogger;
  }

  async listAuditLogs({ tableName = "", query = "" } = {}) {
    const logs = await this.auditLogRepository.findAll();
    const term = normalizeSearch(query);
    const tableFilter = String(tableName ?? "").trim().toLowerCase();

    return logs
      .filter((log) => {
        if (tableFilter && log.tableName !== tableFilter) return false;
        if (!term) return true;
        const haystack = normalizeSearch(
          `${log.userName} ${log.userEmail} ${log.action} ${log.tableName} ${log.recordId} ${log.details}`
        );
        return haystack.includes(term);
      })
      .map((log) => log.toPublicJSON());
  }

  async getReports() {
    const [users, representatives, patients, vaccines, vaccinations, auditLogs] =
      await Promise.all([
        this.userRepository.findAll(),
        this.representativeRepository.findAll(),
        this.patientRepository.findAll(),
        this.vaccineRepository.findAll(),
        this.vaccinationRepository.findAll(),
        this.auditLogRepository.findAll(),
      ]);

    const activeUsers = users.filter((u) => u.active).length;
    const inactiveUsers = users.length - activeUsers;
    const adminCount = users.filter((u) => u.role === USER_ROLES.ADMIN).length;
    const licenciadoCount = users.length - adminCount;
    const activeVaccines = vaccines.filter((v) => v.active).length;
    const correctedVaccinations = vaccinations.filter((v) => v.corrections.length > 0).length;

    // Distribución de dosis por vacuna
    const vaccineCounts = new Map();
    vaccinations.forEach((v) => {
      vaccineCounts.set(v.vaccineName, (vaccineCounts.get(v.vaccineName) || 0) + 1);
    });
    const byVaccine = [...vaccineCounts.entries()]
      .map(([vaccineName, count]) => ({ vaccineName, count }))
      .sort((a, b) => b.count - a.count || a.vaccineName.localeCompare(b.vaccineName, "es"));

    // Distribución de pacientes pediátricos por grupo de edad (0 a 12 años)
    const ageBuckets = [
      { label: "Menores de 1 año", min: 0, max: 0, count: 0 },
      { label: "1 a 4 años", min: 1, max: 4, count: 0 },
      { label: "5 a 8 años", min: 5, max: 8, count: 0 },
      { label: "9 a 12 años", min: 9, max: 12, count: 0 },
    ];
    patients.forEach((p) => {
      const pub = p.toPublicJSON();
      const years = pub.ageYears;
      const bucket = ageBuckets.find((b) => years >= b.min && years <= b.max);
      if (bucket) bucket.count += 1;
    });

    // Dosis aplicadas por profesional
    const profCounts = new Map();
    vaccinations.forEach((v) => {
      const key = v.registeredByName || v.registeredByEmail || "Desconocido";
      profCounts.set(key, (profCounts.get(key) || 0) + 1);
    });
    const byProfessional = [...profCounts.entries()]
      .map(([professionalName, count]) => ({ professionalName, count }))
      .sort((a, b) => b.count - a.count);

    // Historial reciente de respaldos
    const recentBackups = auditLogs
      .filter((log) => log.action === "GENERAR_RESPALDO")
      .slice(0, 10)
      .map((log) => log.toPublicJSON());

    return {
      summary: {
        usersTotal: users.length,
        activeUsers,
        inactiveUsers,
        adminCount,
        licenciadoCount,
        representativesCount: representatives.length,
        patientsCount: patients.length,
        vaccinationsCount: vaccinations.length,
        correctedVaccinations,
        vaccinesTotal: vaccines.length,
        activeVaccines,
        auditLogsCount: auditLogs.length,
        lastBackupAt: recentBackups[0]?.timestamp || null,
      },
      byVaccine,
      byAgeGroup: ageBuckets.map(({ label, count }) => ({ label, count })),
      byProfessional,
      recentBackups,
    };
  }

  async exportVaccinationsCsv(actor = null) {
    const [vaccinations, patients, representatives] = await Promise.all([
      this.vaccinationRepository.findAll(),
      this.patientRepository.findAll(),
      this.representativeRepository.findAll(),
    ]);

    const patientMap = new Map(patients.map((p) => [p.id, p.toPublicJSON()]));
    const repMap = new Map(representatives.map((r) => [r.id, r.toPublicJSON()]));

    const header = [
      "ID Dosis",
      "Fecha Aplicación",
      "Paciente",
      "Edad",
      "Representante",
      "Cédula Representante",
      "Vacuna",
      "Dosis",
      "Lote",
      "Registrado Por",
      "Corregida",
      "Fecha Registro",
    ];

    const rows = [header.map(csvCell).join(",")];
    vaccinations.forEach((v) => {
      const pat = patientMap.get(v.patientId);
      const rep = pat ? repMap.get(pat.representativeId) : null;
      rows.push(
        [
          v.id,
          v.applicationDate,
          pat?.fullName || "—",
          pat?.ageLabel || "—",
          rep?.fullName || "—",
          rep?.cedula || "—",
          v.vaccineName,
          v.doseNumber,
          v.batchNumber,
          v.registeredByName,
          v.corrections.length > 0 ? "Sí" : "No",
          v.createdAt,
        ]
          .map(csvCell)
          .join(",")
      );
    });

    await this.auditLogger?.record({
      actor,
      action: "EXPORTAR_REPORTE",
      tableName: "vaccinations",
      recordId: "csv-report",
      details: `Reporte CSV de vacunación generado (${vaccinations.length} dosis).`,
    });

    // BOM UTF-8 para abrir correctamente tildes en Excel
    const csvContent = Buffer.from(`\uFEFF${rows.join("\r\n")}\r\n`, "utf8");
    return {
      content: csvContent,
      contentType: "text/csv; charset=utf-8",
      filename: `vacunikids-reporte-vacunacion-${new Date().toISOString().slice(0, 10)}.csv`,
    };
  }

  async generateBackup(format = "sql", actor = null) {
    const normalizedFormat = String(format ?? "sql").trim().toLowerCase();
    if (!["sql", "json"].includes(normalizedFormat)) {
      throw new ValidationError("Formato de respaldo no soportado. Usa 'sql' o 'json'.");
    }

    const [users, representatives, patients, vaccines, vaccinations, auditLogs] =
      await Promise.all([
        this.userRepository.findAll(),
        this.representativeRepository.findAll(),
        this.patientRepository.findAll(),
        this.vaccineRepository.findAll(),
        this.vaccinationRepository.findAll(),
        this.auditLogRepository.findAll(),
      ]);

    const generatedAt = new Date();
    const exportPayload = {
      users,
      representatives,
      patients,
      vaccines,
      vaccinations,
      auditLogs,
      generatedBy: actor,
      generatedAt,
    };

    const result =
      normalizedFormat === "json"
        ? this.backupExporter.exportJson(exportPayload)
        : this.backupExporter.exportSql(exportPayload);

    await this.auditLogger?.record({
      actor,
      action: "GENERAR_RESPALDO",
      tableName: "database",
      recordId: result.filename,
      details: `Respaldo ${normalizedFormat.toUpperCase()} generado para medio externo (SHA-256: ${result.checksum.slice(
        0,
        12
      )}...)`,
    });

    return result;
  }
}
