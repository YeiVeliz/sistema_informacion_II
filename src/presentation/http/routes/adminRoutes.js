import { Router } from "express";

/**
 * Rutas HTTP exclusivas del Módulo de Administrador (responsable del sistema).
 */
export function createAdminRoutes({
  adminController,
  authMiddleware,
  requireAdminMiddleware,
}) {
  const router = Router();

  router.use(authMiddleware, requireAdminMiddleware);

  // Gestión de usuarios (sin eliminación, solo activar/desactivar)
  router.get("/users", adminController.listUsers);
  router.post("/users", adminController.createUser);
  router.put("/users/:id", adminController.updateUser);
  router.patch("/users/:id/status", adminController.updateUserStatus);

  // Catálogo y esquema de vacunas
  router.get("/vaccines", adminController.listVaccines);
  router.post("/vaccines", adminController.createVaccine);
  router.put("/vaccines/:id", adminController.updateVaccine);

  // Corrección trazable de dosis (sin eliminación)
  router.post("/vaccinations/:id/correct", adminController.correctVaccination);

  // Bitácora de auditoría
  router.get("/audit-logs", adminController.listAuditLogs);

  // Reportes y copias de seguridad
  router.get("/reports", adminController.getReports);
  router.get("/reports/vaccinations.csv", adminController.exportVaccinationsCsv);
  router.get("/backup", adminController.downloadBackup);

  return router;
}
