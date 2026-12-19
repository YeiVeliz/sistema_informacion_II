import { API_CONFIG } from "../config/apiConfig.js";
import { GreetingFormatter } from "../ui/GreetingFormatter.js";

/**
 * Controlador de la vista post-login "Aún en desarrollo" (SRP + DIP).
 * Verifica la sesión activa contra el backend y muestra el saludo según rol y género.
 */
export class DevelopmentPageController {
  constructor({ authService }) {
    this.authService = authService;
  }

  async init() {
    const devTitleEl = document.getElementById("dev-title");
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

      if (devTitleEl) devTitleEl.textContent = GreetingFormatter.formatWelcomeMessage(user);
      if (userEmailEl) userEmailEl.textContent = user.email;
      if (userRoleEl) userRoleEl.textContent = GreetingFormatter.formatRoleLabel(user);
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
