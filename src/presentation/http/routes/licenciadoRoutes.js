import { Router } from "express";

/**
 * Rutas HTTP del Módulo de Licenciado (personal de enfermería).
 * Todas requieren sesión activa con cuenta habilitada y rol no administrativo.
 * Intencionalmente NO existen rutas PUT/DELETE para dosis aplicadas.
 */
export function createLicenciadoRoutes({
  licenciadoController,
  authMiddleware,
  requireLicenciadoMiddleware,
}) {
  const router = Router();

  router.use(authMiddleware, requireLicenciadoMiddleware);

  router.get("/dashboard", licenciadoController.dashboard);

  // Representantes
  router.get("/representatives", licenciadoController.listRepresentatives);
  router.get("/representatives/:id", licenciadoController.getRepresentative);
  router.post("/representatives", licenciadoController.createRepresentative);
  router.put("/representatives/:id", licenciadoController.updateRepresentative);

  // Pacientes pediátricos (0 a 12 años)
  router.get("/patients", licenciadoController.listPatients);
  router.get("/patients/:id", licenciadoController.getPatientRecord);
  router.post("/patients", licenciadoController.createPatient);
  router.put("/patients/:id", licenciadoController.updatePatient);

  // Tarjeta oficial en PDF (descarga e impresión/reimpresión)
  router.get(
    "/patients/:id/vaccination-card.pdf",
    licenciadoController.generateVaccinationCardPdf
  );

  // Vacunación e historial (solo consulta y registro inmutable)
  router.get("/vaccinations", licenciadoController.listVaccinations);
  router.post("/vaccinations", licenciadoController.registerVaccination);

  return router;
}
