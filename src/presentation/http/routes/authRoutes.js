import { Router } from "express";

/**
 * Definición de rutas de autenticación (SRP).
 */
export function createAuthRoutes({ authController, authMiddleware }) {
  const router = Router();

  router.post("/login", authController.login);
  router.post("/register", authController.register);
  router.post("/recover", authController.recover);
  router.post("/logout", authController.logout);
  router.get("/me", authMiddleware, authController.me);

  return router;
}
