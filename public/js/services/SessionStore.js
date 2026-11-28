const TOKEN_KEY = "vacunikids_auth_token";
const USER_KEY = "vacunikids_auth_user";

/**
 * Adaptador de almacenamiento de sesión en el navegador (SRP + DIP).
 * Soporta "Recordarme" alternando entre localStorage y sessionStorage.
 */
export class SessionStore {
  save({ token, user, remember = false }) {
    this.clear();
    const targetStorage = remember ? window.localStorage : window.sessionStorage;
    targetStorage.setItem(TOKEN_KEY, token);
    if (user) {
      targetStorage.setItem(USER_KEY, JSON.stringify(user));
    }
  }

  getToken() {
    return (
      window.localStorage.getItem(TOKEN_KEY) ||
      window.sessionStorage.getItem(TOKEN_KEY) ||
      null
    );
  }

  getCachedUser() {
    const raw =
      window.localStorage.getItem(USER_KEY) ||
      window.sessionStorage.getItem(USER_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }

  clear() {
    window.localStorage.removeItem(TOKEN_KEY);
    window.localStorage.removeItem(USER_KEY);
    window.sessionStorage.removeItem(TOKEN_KEY);
    window.sessionStorage.removeItem(USER_KEY);
  }
}
