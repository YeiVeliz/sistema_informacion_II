import { API_CONFIG } from "../config/apiConfig.js";

const ROLE_LABELS = Object.freeze({
  representante: "Padre / Madre o Representante",
  salud: "Personal de salud / Pediatra",
});

/**
 * Controlador de la vista post-login "Aún en desarrollo" (SRP + DIP).
 * Verifica la sesión activa contra el backend y permite cerrar sesión.
 */
export class DevelopmentPageController {
  constructor({ authService }) {
    this.authService = authService;
  }

  async init() {
    const userNameEl = document.getElementById("user-fullname");
    const userEmailEl = document.getElementById("user-email");
    const userRoleEl = document.getElementById("user-role");
    const logoutBtn = document.getElementById("logout-btn");
    const contentEl = document.getElementById("dev-content");

    try {
      const user = await this.authService.getCurrentUser();
      if (!user) {
        window.location.replace(API_CONFIG.pages.login);
        return;
      }

      if (userNameEl) userNameEl.textContent = user.fullName;
      if (userEmailEl) userEmailEl.textContent = user.email;
      if (userRoleEl) userRoleEl.textContent = ROLE_LABELS[user.role] || user.role;
      if (contentEl) contentEl.hidden = false;
    } catch {
      window.location.replace(API_CONFIG.pages.login);
      return;
    }

    logoutBtn?.addEventListener("click", async () => {
      logoutBtn.disabled = true;
      await this.authService.logout();
      window.location.replace(API_CONFIG.pages.login);
    });
  }
}
