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

  get(endpoint, options = {}) {
    return this.request(endpoint, { ...options, method: "GET" });
  }

  post(endpoint, body, options = {}) {
    return this.request(endpoint, { ...options, method: "POST", body });
  }
}
