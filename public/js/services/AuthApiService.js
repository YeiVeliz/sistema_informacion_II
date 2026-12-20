import { API_CONFIG } from "../config/apiConfig.js";

/**
 * Servicio de autenticación del frontend (SRP + DIP).
 * Orquesta las llamadas a la API de autenticación y sincroniza la sesión local.
 */
export class AuthApiService {
  constructor({ httpClient, sessionStore }) {
    this.httpClient = httpClient;
    this.sessionStore = sessionStore;
  }

  async login({ email, password, remember = false }) {
    const response = await this.httpClient.post(API_CONFIG.routes.login, {
      email,
      password,
      remember,
    });

    const { token, user } = response.data;
    this.sessionStore.save({ token, user, remember });
    return { token, user, message: response.message };
  }

  async register(payload) {
    const response = await this.httpClient.post(API_CONFIG.routes.register, payload);
    return { user: response.data.user, message: response.message };
  }

  async recoverPassword(email) {
    const response = await this.httpClient.post(API_CONFIG.routes.recover, { email });
    return { message: response.message };
  }

  async getCurrentUser() {
    const token = this.sessionStore.getToken();
    if (!token) return null;

    try {
      const response = await this.httpClient.get(API_CONFIG.routes.me, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      return response.data.user;
    } catch (error) {
      if (error.status === 401 || error.status === 403) {
        this.sessionStore.clear();
      }
      throw error;
    }
  }

  async logout() {
    const token = this.sessionStore.getToken();
    try {
      if (token) {
        await this.httpClient.post(
          API_CONFIG.routes.logout,
          {},
          { headers: { Authorization: `Bearer ${token}` } }
        );
      }
    } catch {
      // Cerramos la sesión localmente incluso si el servidor no responde
    } finally {
      this.sessionStore.clear();
    }
  }
}
