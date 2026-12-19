import path from "node:path";
import express from "express";
import { createAuthRoutes } from "../presentation/http/routes/authRoutes.js";
import { errorHandlerMiddleware } from "../presentation/http/middlewares/ErrorHandlerMiddleware.js";
import { config } from "./config.js";
import { createContainer } from "./container.js";

/**
 * Fábrica de la aplicación Express (SRP + DIP).
 * Permite inicializar la app tanto en producción como en pruebas automatizadas.
 */
export function createApp({ container = createContainer(), publicDir = config.publicDir } = {}) {
  const app = express();

  app.use(express.json({ limit: "100kb" }));

  // Endpoint de estado del servidor
  app.get("/api/health", (_req, res) => {
    res.status(200).json({ ok: true, service: "VacuniKids API" });
  });

  // Rutas de autenticación
  app.use(
    "/api/auth",
    createAuthRoutes({
      authController: container.authController,
      authMiddleware: container.authMiddleware,
    })
  );

  // Ruta limpia para la vista de registro
  app.get("/registro", (_req, res) => {
    res.sendFile(path.join(publicDir, "registro.html"));
  });

  // Archivos estáticos del frontend
  app.use(express.static(publicDir));

  // Respuesta 404 JSON para rutas /api no existentes
  app.use("/api", (_req, res) => {
    res.status(404).json({
      ok: false,
      error: {
        code: "NOT_FOUND",
        message: "Ruta de API no encontrada.",
      },
    });
  });

  // Manejo centralizado de errores
  app.use(errorHandlerMiddleware);

  return { app, container };
}