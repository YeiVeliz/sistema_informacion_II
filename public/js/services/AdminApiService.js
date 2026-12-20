import { API_CONFIG } from "../config/apiConfig.js";

/**
 * Servicio HTTP exclusivo del Módulo de Administrador (SRP + DIP).
 */
export class AdminApiService {
  constructor({ httpClient, sessionStore }) {
    this.httpClient = httpClient;
    this.sessionStore = sessionStore;
  }

  #authHeaders() {
    const token = this.sessionStore.getToken();
    return token ? { Authorization: `Bearer ${token}` } : {};
  }

  // --- Usuarios ---
  async listUsers({ query = "", role = "", status = "" } = {}) {
    const params = new URLSearchParams();
    if (query.trim()) params.set("q", query.trim());
    if (role) params.set("role", role);
    if (status) params.set("status", status);
    const qs = params.toString() ? `?${params.toString()}` : "";
    const res = await this.httpClient.get(`${API_CONFIG.adminRoutes.users}${qs}`, {
      headers: this.#authHeaders(),
    });
    return res.data.users;
  }

  async createUser(payload) {
    const res = await this.httpClient.post(API_CONFIG.adminRoutes.users, payload, {
      headers: this.#authHeaders(),
    });
    return { user: res.data.user, message: res.message };
  }

  async updateUser(id, payload) {
    const res = await this.httpClient.put(
      `${API_CONFIG.adminRoutes.users}/${encodeURIComponent(id)}`,
      payload,
      { headers: this.#authHeaders() }
    );
    return { user: res.data.user, message: res.message };
  }

  async setUserStatus(id, active) {
    const res = await this.httpClient.patch(
      `${API_CONFIG.adminRoutes.users}/${encodeURIComponent(id)}/status`,
      { active },
      { headers: this.#authHeaders() }
    );
    return { user: res.data.user, message: res.message };
  }

  // --- Catálogo de vacunas ---
  async listVaccines(query = "") {
    const qs = query.trim() ? `?q=${encodeURIComponent(query.trim())}` : "";
    const res = await this.httpClient.get(`${API_CONFIG.adminRoutes.vaccines}${qs}`, {
      headers: this.#authHeaders(),
    });
    return res.data.vaccines;
  }

  async createVaccine(payload) {
    const res = await this.httpClient.post(API_CONFIG.adminRoutes.vaccines, payload, {
      headers: this.#authHeaders(),
    });
    return { vaccine: res.data.vaccine, message: res.message };
  }

  async updateVaccine(id, payload) {
    const res = await this.httpClient.put(
      `${API_CONFIG.adminRoutes.vaccines}/${encodeURIComponent(id)}`,
      payload,
      { headers: this.#authHeaders() }
    );
    return { vaccine: res.data.vaccine, message: res.message };
  }

  // --- Corrección de dosis ---
  async correctVaccination(id, payload) {
    const res = await this.httpClient.post(
      `${API_CONFIG.adminRoutes.vaccinations}/${encodeURIComponent(id)}/correct`,
      payload,
      { headers: this.#authHeaders() }
    );
    return { vaccination: res.data.vaccination, message: res.message };
  }

  // --- Bitácora de auditoría ---
  async listAuditLogs({ table = "", query = "" } = {}) {
    const params = new URLSearchParams();
    if (table) params.set("table", table);
    if (query.trim()) params.set("q", query.trim());
    const qs = params.toString() ? `?${params.toString()}` : "";
    const res = await this.httpClient.get(`${API_CONFIG.adminRoutes.auditLogs}${qs}`, {
      headers: this.#authHeaders(),
    });
    return res.data.auditLogs;
  }

  // --- Reportes y respaldos ---
  async getReports() {
    const res = await this.httpClient.get(API_CONFIG.adminRoutes.reports, {
      headers: this.#authHeaders(),
    });
    return res.data;
  }

  async downloadVaccinationsCsv() {
    return this.httpClient.getBlob(API_CONFIG.adminRoutes.reportsCsv, {
      headers: this.#authHeaders(),
    });
  }

  async downloadBackup(format = "sql") {
    return this.httpClient.getBlob(
      `${API_CONFIG.adminRoutes.backup}?format=${encodeURIComponent(format)}`,
      { headers: this.#authHeaders() }
    );
  }
}
