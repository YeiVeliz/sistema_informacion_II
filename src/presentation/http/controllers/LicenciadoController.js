/**
 * Controlador HTTP del Módulo de Licenciado (SRP + DIP).
 * Expone únicamente operaciones de enfermería: representantes, pacientes pediátricos,
 * vacunación inmutable y generación de tarjeta PDF. Sin opciones administrativas.
 */
export class LicenciadoController {
  constructor({ representativeUseCases, patientUseCases, vaccinationUseCases }) {
    this.representativeUseCases = representativeUseCases;
    this.patientUseCases = patientUseCases;
    this.vaccinationUseCases = vaccinationUseCases;
  }

  dashboard = async (_req, res, next) => {
    try {
      const summary = await this.vaccinationUseCases.getDashboardSummary();
      res.status(200).json({ ok: true, data: summary });
    } catch (error) {
      next(error);
    }
  };

  // --- Representantes ---
  listRepresentatives = async (req, res, next) => {
    try {
      const query = typeof req.query.q === "string" ? req.query.q : "";
      const representatives = await this.representativeUseCases.list({ query });
      res.status(200).json({ ok: true, data: { representatives } });
    } catch (error) {
      next(error);
    }
  };

  getRepresentative = async (req, res, next) => {
    try {
      const data = await this.representativeUseCases.getById(req.params.id);
      res.status(200).json({ ok: true, data });
    } catch (error) {
      next(error);
    }
  };

  createRepresentative = async (req, res, next) => {
    try {
      const { cedula, firstName, lastName, phone, address } = req.body ?? {};
      const data = await this.representativeUseCases.create(
        { cedula, firstName, lastName, phone, address },
        req.user
      );
      res.status(201).json({
        ok: true,
        message: "Representante registrado correctamente.",
        data,
      });
    } catch (error) {
      next(error);
    }
  };

  updateRepresentative = async (req, res, next) => {
    try {
      const { cedula, firstName, lastName, phone, address } = req.body ?? {};
      const data = await this.representativeUseCases.update(
        req.params.id,
        { cedula, firstName, lastName, phone, address },
        req.user
      );
      res.status(200).json({
        ok: true,
        message: "Datos del representante actualizados correctamente.",
        data,
      });
    } catch (error) {
      next(error);
    }
  };

  // --- Pacientes Pediátricos (0 a 12 años) ---
  listPatients = async (req, res, next) => {
    try {
      const query = typeof req.query.q === "string" ? req.query.q : "";
      const patients = await this.patientUseCases.list({ query });
      res.status(200).json({ ok: true, data: { patients } });
    } catch (error) {
      next(error);
    }
  };

  getPatientRecord = async (req, res, next) => {
    try {
      const data = await this.patientUseCases.getRecordById(req.params.id);
      res.status(200).json({ ok: true, data });
    } catch (error) {
      next(error);
    }
  };

  createPatient = async (req, res, next) => {
    try {
      const { representativeId, firstName, lastName, birthDate, gender } = req.body ?? {};
      const data = await this.patientUseCases.create(
        { representativeId, firstName, lastName, birthDate, gender },
        req.user
      );
      res.status(201).json({
        ok: true,
        message: "Paciente pediátrico registrado correctamente.",
        data,
      });
    } catch (error) {
      next(error);
    }
  };

  updatePatient = async (req, res, next) => {
    try {
      const { representativeId, firstName, lastName, birthDate, gender } = req.body ?? {};
      const data = await this.patientUseCases.update(
        req.params.id,
        { representativeId, firstName, lastName, birthDate, gender },
        req.user
      );
      res.status(200).json({
        ok: true,
        message: "Datos del paciente actualizados correctamente.",
        data,
      });
    } catch (error) {
      next(error);
    }
  };

  // --- Vacunación e Historial (Inmutable: sin edición ni eliminación) ---
  listVaccinations = async (req, res, next) => {
    try {
      const patientId = typeof req.query.patientId === "string" ? req.query.patientId : "";
      const vaccinations = await this.vaccinationUseCases.listAll({ patientId });
      res.status(200).json({ ok: true, data: { vaccinations } });
    } catch (error) {
      next(error);
    }
  };

  registerVaccination = async (req, res, next) => {
    try {
      const { patientId, vaccineName, doseNumber, batchNumber, applicationDate } =
        req.body ?? {};
      const data = await this.vaccinationUseCases.registerDose(
        { patientId, vaccineName, doseNumber, batchNumber, applicationDate },
        req.auth?.sub
      );
      res.status(201).json({
        ok: true,
        message: "Dosis registrada e integrada de forma permanente al historial.",
        data,
      });
    } catch (error) {
      next(error);
    }
  };

  // --- Tarjeta de Vacunación en PDF ---
  generateVaccinationCardPdf = async (req, res, next) => {
    try {
      const { pdfBuffer, filename } = await this.vaccinationUseCases.generateCardPdf(
        req.params.id
      );
      const isDownload = req.query.download === "1";
      res.setHeader("Content-Type", "application/pdf");
      res.setHeader(
        "Content-Disposition",
        `${isDownload ? "attachment" : "inline"}; filename="${filename}"`
      );
      res.setHeader("Cache-Control", "no-store");
      res.status(200).send(pdfBuffer);
    } catch (error) {
      next(error);
    }
  };
}
