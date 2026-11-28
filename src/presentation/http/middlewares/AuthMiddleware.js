import { UnauthorizedError } from "../../../domain/errors/AppError.js";

/**
 * Middleware de autenticación Bearer Token (SRP + DIP).
 * Depende de la abstracción TokenService, no de la implementación concreta.
 */
export function createAuthMiddleware(tokenService) {
  return function authMiddleware(req, _res, next) {
    const authHeader = req.headers.authorization || "";
    const [scheme, token] = authHeader.split(" ");

    if (scheme !== "Bearer" || !token) {
      return next(new UnauthorizedError("Se requiere autenticación para acceder a este recurso."));
    }

    const payload = tokenService.verify(token);
    if (!payload) {
      return next(new UnauthorizedError("Tu sesión ha expirado o el token no es válido."));
    }

    req.auth = payload;
    return next();
  };
}
