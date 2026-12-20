import { API_CONFIG } from "../config/apiConfig.js";
import { GreetingFormatter } from "../ui/GreetingFormatter.js";
import { InactivityMonitor } from "../ui/InactivityMonitor.js";

/**
 * Controlador de la vista post-login "Aún en desarrollo" (SRP + DIP).
 * Redirige al personal de enfermería (Licenciado) a su módulo clínico
 * y mantiene al administrador en el módulo en desarrollo con cierre por inactividad.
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

    let user;
    try {
      user = await this.authService.getCurrentUser();
      if (!user) {
        window.location.replace(API_CONFIG.pages.login);
        return;
      }

      if (user.role === "administrador") {
        window.location.replace(API_CONFIG.pages.admin);
        return;
      }

      if (user.role !== "administrador") {
        window.location.replace(API_CONFIG.pages.licenciado);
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

    const inactivityMonitor = new InactivityMonitor({
      timeoutMs: API_CONFIG.inactivityTimeoutMs,
      warningMs: API_CONFIG.inactivityWarningMs,
      onTimeout: async () => {
        await this.authService.logout();
        window.location.replace(`${API_CONFIG.pages.login}?reason=inactivity`);
      },
    });
    inactivityMonitor.start();

    logoutBtn?.addEventListener("click", async () => {
      inactivityMonitor.stop();
      logoutBtn.disabled = true;
      await this.authService.logout();
      window.location.replace(API_CONFIG.pages.login);
    });
  }
}
