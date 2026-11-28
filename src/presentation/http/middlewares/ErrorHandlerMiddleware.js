import { AppError } from "../../../domain/errors/AppError.js";

/**
 * Middleware global de manejo de errores HTTP (SRP + OCP).
 * Cualquier subclase de AppError se traduce automáticamente sin modificar este archivo.
 */
export function errorHandlerMiddleware(err, _req, res, _next) {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      ok: false,
      error: {
        code: err.code,
        message: err.message,
        ...(err.details ? { details: err.details } : {}),
      },
    });
  }

  if (err instanceof SyntaxError && "body" in err) {
    return res.status(400).json({
      ok: false,
      error: {
        code: "INVALID_JSON",
        message: "El cuerpo de la petición no es un JSON válido.",
      },
    });
  }

  console.error("[Error no controlado]:", err);
  return res.status(500).json({
    ok: false,
    error: {
      code: "INTERNAL_ERROR",
      message: "Ocurrió un error interno en el servidor.",
    },
  });
}
