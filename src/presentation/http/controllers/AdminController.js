/**
 * Controlador HTTP exclusivo del Módulo de Administrador (SRP + DIP).
 */
export class AdminController {
  constructor({
    adminUserUseCases,
    adminVaccineUseCases,
    adminVaccinationCorrectionUseCase,
    adminReportsAndAuditUseCases,
  }) {
    this.adminUserUseCases = adminUserUseCases;
    this.adminVaccineUseCases = adminVaccineUseCases;
    this.adminVaccinationCorrectionUseCase = adminVaccinationCorrectionUseCase;
    this.adminReportsAndAuditUseCases = adminReportsAndAuditUseCases;
  }

  // --- Gestión de Usuarios ---
  listUsers = async (req, res, next) => {
    try {
      const query = typeof req.query.q === "string" ? req.query.q : "";
      const role = typeof req.query.role === "string" ? req.query.role : "";
      const status = typeof req.query.status === "string" ? req.query.status : "";
      const users = await this.adminUserUseCases.list({ query, role, status });
      res.status(200).json({ ok: true, data: { users } });
    } catch (error) {
      next(error);
    }
  };

  createUser = async (req, res, next) => {
    try {
      const { firstName, lastName, email, role, gender, password, active } = req.body ?? {};
      const data = await this.adminUserUseCases.create(
        { firstName, lastName, email, role, gender, password, active },
        req.user
      );
      res.status(201).json({
        ok: true,
        message: "Usuario registrado correctamente.",
        data,
      });
    } catch (error) {
      next(error);
    }
  };

  updateUser = async (req, res, next) => {
    try {
      const { firstName, lastName, email, role, gender, password } = req.body ?? {};
      const data = await this.adminUserUseCases.update(
        req.params.id,
        { firstName, lastName, email, role, gender, password },
        req.user
      );
      res.status(200).json({
        ok: true,
        message: "Usuario actualizado correctamente.",
        data,
      });
    } catch (error) {
      next(error);
    }
  };

  updateUserStatus = async (req, res, next) => {
    try {
      const { active } = req.body ?? {};
      const data = await this.adminUserUseCases.setActiveStatus(
        req.params.id,
        Boolean(active),
        req.user
      );
      res.status(200).json({
        ok: true,
        message: data.user.active
          ? "Cuenta activada correctamente."
          : "Cuenta desactivada correctamente (se conserva su historial de auditoría).",
        data,
      });
    } catch (error) {
      next(error);
    }
  };

  // --- Catálogo de Vacunas ---
  listVaccines = async (req, res, next) => {
    try {
      const query = typeof req.query.q === "string" ? req.query.q : "";
      const onlyActive = req.query.onlyActive === "1";
      const vaccines = await this.adminVaccineUseCases.list({ query, onlyActive });
      res.status(200).json({ ok: true, data: { vaccines } });
    } catch (error) {
      next(error);
    }
  };

  createVaccine = async (req, res, next) => {
    try {
      const { name, description, recommendedDoses, recommendedAge, active } = req.body ?? {};
      const data = await this.adminVaccineUseCases.create(
        { name, description, recommendedDoses, recommendedAge, active },
        req.user
      );
      res.status(201).json({
        ok: true,
        message: "Vacuna agregada al catálogo correctamente.",
        data,
      });
    } catch (error) {
      next(error);
    }
  };

  updateVaccine = async (req, res, next) => {
    try {
      const { name, description, recommendedDoses, recommendedAge, active } = req.body ?? {};
      const data = await this.adminVaccineUseCases.update(
        req.params.id,
        { name, description, recommendedDoses, recommendedAge, active },
        req.user
      );
      res.status(200).json({
        ok: true,
        message: "Esquema de vacuna actualizado correctamente.",
        data,
      });
    } catch (error) {
      next(error);
    }
  };

  // --- Corrección de Dosis (sin eliminar) ---
  correctVaccination = async (req, res, next) => {
    try {
      const { vaccineName, doseNumber, batchNumber, applicationDate, reason } = req.body ?? {};
      const data = await this.adminVaccinationCorrectionUseCase.execute(
        req.params.id,
        { vaccineName, doseNumber, batchNumber, applicationDate, reason },
        req.user
      );
      res.status(200).json({
        ok: true,
        message: "Corrección registrada correctamente y asentada en la bitácora de auditoría.",
        data,
      });
    } catch (error) {
      next(error);
    }
  };

  // --- Bitácora de Auditoría ---
  listAuditLogs = async (req, res, next) => {
    try {
      const tableName = typeof req.query.table === "string" ? req.query.table : "";
      const query = typeof req.query.q === "string" ? req.query.q : "";
      const auditLogs = await this.adminReportsAndAuditUseCases.listAuditLogs({
        tableName,
        query,
      });
      res.status(200).json({ ok: true, data: { auditLogs } });
    } catch (error) {
      next(error);
    }
  };

  // --- Reportes y Respaldos ---
  getReports = async (_req, res, next) => {
    try {
      const data = await this.adminReportsAndAuditUseCases.getReports();
      res.status(200).json({ ok: true, data });
    } catch (error) {
      next(error);
    }
  };

  exportVaccinationsCsv = async (req, res, next) => {
    try {
      const { content, contentType, filename } =
        await this.adminReportsAndAuditUseCases.exportVaccinationsCsv(req.user);
      res.setHeader("Content-Type", contentType);
      res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
      res.setHeader("Cache-Control", "no-store");
      res.status(200).send(content);
    } catch (error) {
      next(error);
    }
  };

  downloadBackup = async (req, res, next) => {
    try {
      const format = typeof req.query.format === "string" ? req.query.format : "sql";
      const { content, contentType, filename, checksum } =
        await this.adminReportsAndAuditUseCases.generateBackup(format, req.user);
      res.setHeader("Content-Type", contentType);
      res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
      res.setHeader("X-Backup-Checksum-SHA256", checksum);
      res.setHeader("Cache-Control", "no-store");
      res.status(200).send(content);
    } catch (error) {
      next(error);
    }
  };
}
