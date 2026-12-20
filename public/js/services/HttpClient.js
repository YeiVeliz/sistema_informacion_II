/**
 * Error HTTP estructurado devuelto por el cliente API (SRP).
 */
export class ApiError extends Error {
  constructor(message, { status = 0, code = "NETWORK_ERROR", details = null } = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

/**
 * Cliente HTTP genérico basado en fetch (SRP + DIP).
 */
export class HttpClient {
  constructor(baseUrl = "") {
    this.baseUrl = baseUrl;
  }

  async request(endpoint, { method = "GET", body = null, headers = {} } = {}) {
    const requestHeaders = {
      Accept: "application/json",
      ...headers,
    };

    const options = { method, headers: requestHeaders };

    if (body !== null) {
      requestHeaders["Content-Type"] = "application/json";
      options.body = JSON.stringify(body);
    }

    let response;
    try {
      response = await fetch(`${this.baseUrl}${endpoint}`, options);
    } catch {
      throw new ApiError("No se pudo conectar con el servidor. Verifica que esté encendido.");
    }

    let payload = null;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }

    if (!response.ok || (payload && payload.ok === false)) {
      const errorData = payload?.error || {};
      throw new ApiError(
        errorData.message || "Ocurrió un error al procesar la solicitud.",
        {
          status: response.status,
          code: errorData.code || "HTTP_ERROR",
          details: errorData.details || null,
        }
      );
    }

    return payload;
  }

  async getBlob(endpoint, { headers = {} } = {}) {
    let response;
    try {
      response = await fetch(`${this.baseUrl}${endpoint}`, {
        method: "GET",
        headers,
      });
    } catch {
      throw new ApiError("No se pudo conectar con el servidor para generar el documento PDF.");
    }

    if (!response.ok) {
      let errorData = {};
      try {
        const json = await response.json();
        errorData = json?.error || {};
      } catch {
        // Sin cuerpo JSON
      }
      throw new ApiError(
        errorData.message || "No se pudo generar la tarjeta de vacunación en PDF.",
        {
          status: response.status,
          code: errorData.code || "HTTP_ERROR",
          details: errorData.details || null,
        }
      );
    }

    const blob = await response.blob();
    const disposition = response.headers.get("Content-Disposition") || "";
    const match = /filename="([^"]+)"/i.exec(disposition);
    const filename = match ? match[1] : "Tarjeta-Vacunacion.pdf";
    return { blob, filename };
  }

  get(endpoint, options = {}) {
    return this.request(endpoint, { ...options, method: "GET" });
  }

  post(endpoint, body, options = {}) {
    return this.request(endpoint, { ...options, method: "POST", body });
  }

  put(endpoint, body, options = {}) {
    return this.request(endpoint, { ...options, method: "PUT", body });
  }

  patch(endpoint, body, options = {}) {
    return this.request(endpoint, { ...options, method: "PATCH", body });
  }
}
