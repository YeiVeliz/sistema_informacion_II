import { API_CONFIG } from "../config/apiConfig.js";

/**
 * Servicio HTTP del Módulo de Licenciado (SRP + DIP).
 * Encapsula la comunicación autenticada para representantes, pacientes, vacunación y tarjeta PDF.
 */
export class LicenciadoApiService {
  constructor({ httpClient, sessionStore }) {
    this.httpClient = httpClient;
    this.sessionStore = sessionStore;
  }

  #authHeaders() {
    const token = this.sessionStore.getToken();
    return token ? { Authorization: `Bearer ${token}` } : {};
  }

  async getDashboard() {
    const res = await this.httpClient.get(API_CONFIG.licenciadoRoutes.dashboard, {
      headers: this.#authHeaders(),
    });
    return res.data;
  }

  async listRepresentatives(query = "") {
    const qs = query.trim() ? `?q=${encodeURIComponent(query.trim())}` : "";
    const res = await this.httpClient.get(`${API_CONFIG.licenciadoRoutes.representatives}${qs}`, {
      headers: this.#authHeaders(),
    });
    return res.data.representatives;
  }

  async createRepresentative(payload) {
    const res = await this.httpClient.post(
      API_CONFIG.licenciadoRoutes.representatives,
      payload,
      { headers: this.#authHeaders() }
    );
    return { representative: res.data.representative, message: res.message };
  }

  async updateRepresentative(id, payload) {
    const res = await this.httpClient.put(
      `${API_CONFIG.licenciadoRoutes.representatives}/${encodeURIComponent(id)}`,
      payload,
      { headers: this.#authHeaders() }
    );
    return { representative: res.data.representative, message: res.message };
  }

  async listPatients(query = "") {
    const qs = query.trim() ? `?q=${encodeURIComponent(query.trim())}` : "";
    const res = await this.httpClient.get(`${API_CONFIG.licenciadoRoutes.patients}${qs}`, {
      headers: this.#authHeaders(),
    });
    return res.data.patients;
  }

  async getPatientRecord(id) {
    const res = await this.httpClient.get(
      `${API_CONFIG.licenciadoRoutes.patients}/${encodeURIComponent(id)}`,
      { headers: this.#authHeaders() }
    );
    return res.data;
  }

  async createPatient(payload) {
    const res = await this.httpClient.post(API_CONFIG.licenciadoRoutes.patients, payload, {
      headers: this.#authHeaders(),
    });
    return { patient: res.data.patient, message: res.message };
  }

  async updatePatient(id, payload) {
    const res = await this.httpClient.put(
      `${API_CONFIG.licenciadoRoutes.patients}/${encodeURIComponent(id)}`,
      payload,
      { headers: this.#authHeaders() }
    );
    return { patient: res.data.patient, message: res.message };
  }

  async listVaccinations(patientId = "") {
    const qs = patientId ? `?patientId=${encodeURIComponent(patientId)}` : "";
    const res = await this.httpClient.get(`${API_CONFIG.licenciadoRoutes.vaccinations}${qs}`, {
      headers: this.#authHeaders(),
    });
    return res.data.vaccinations;
  }

  async registerVaccination(payload) {
    const res = await this.httpClient.post(API_CONFIG.licenciadoRoutes.vaccinations, payload, {
      headers: this.#authHeaders(),
    });
    return { vaccination: res.data.vaccination, message: res.message };
  }

  async fetchVaccinationCardPdf(patientId, { download = true } = {}) {
    const query = download ? "?download=1" : "";
    return this.httpClient.getBlob(
      `${API_CONFIG.licenciadoRoutes.patients}/${encodeURIComponent(
        patientId
      )}/vaccination-card.pdf${query}`,
      { headers: this.#authHeaders() }
    );
  }
}
