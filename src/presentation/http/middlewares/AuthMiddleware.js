import { ForbiddenError, UnauthorizedError } from "../../../domain/errors/AppError.js";
import { USER_ROLES } from "../../../domain/entities/User.js";

/**
 * Middleware de autenticación Bearer Token (SRP + DIP).
 * Verifica la firma del token y confirma que la cuenta exista y siga activa.
 */
export function createAuthMiddleware(tokenService, userReader = null) {
  return async function authMiddleware(req, _res, next) {
    const authHeader = req.headers.authorization || "";
    const [scheme, token] = authHeader.split(" ");

    if (scheme !== "Bearer" || !token) {
      return next(new UnauthorizedError("Se requiere autenticación para acceder a este recurso."));
    }

    const payload = tokenService.verify(token);
    if (!payload) {
      return next(new UnauthorizedError("Tu sesión ha expirado o el token no es válido."));
    }

    if (userReader) {
      try {
        const user = await userReader.findById(payload.sub);
        if (!user) {
          return next(new UnauthorizedError("Usuario no encontrado o sesión expirada."));
        }
        if (!user.active) {
          return next(
            new ForbiddenError(
              "Tu cuenta se encuentra desactivada. Contacta al administrador."
            )
          );
        }
        req.user = user;
      } catch (err) {
        return next(err);
      }
    }

    req.auth = payload;
    return next();
  };
}

/**
 * Middleware para rutas clínicas: permite acceso al Licenciado y acceso global al Administrador.
 */
export function createRequireLicenciadoMiddleware() {
  return function requireLicenciadoMiddleware(req, _res, next) {
    const role = req.user?.role || req.auth?.role;
    if (!role) {
      return next(new UnauthorizedError("Sesión no válida."));
    }
    return next();
  };
}

/**
 * Middleware exclusivo del Módulo de Administrador (responsable del sistema).
 */
export function createRequireAdminMiddleware() {
  return function requireAdminMiddleware(req, _res, next) {
    const role = req.user?.role || req.auth?.role;
    if (!role) {
      return next(new UnauthorizedError("Sesión no válida."));
    }
    if (role !== USER_ROLES.ADMIN) {
      return next(
        new ForbiddenError(
          "Acceso restringido: esta función es exclusiva del Administrador del sistema."
        )
      );
    }
    return next();
  };
}
