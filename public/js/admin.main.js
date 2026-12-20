import { API_CONFIG } from "./config/apiConfig.js";
import { HttpClient } from "./services/HttpClient.js";
import { SessionStore } from "./services/SessionStore.js";
import { AuthApiService } from "./services/AuthApiService.js";
import { LicenciadoApiService } from "./services/LicenciadoApiService.js";
import { AdminApiService } from "./services/AdminApiService.js";
import { FormFeedback } from "./ui/FormFeedback.js";
import { ThemeManager } from "./ui/ThemeManager.js";
import { MobileNavDrawer } from "./ui/MobileNavDrawer.js";
import { LicenciadoPageController } from "./controllers/LicenciadoPageController.js";
import { AdminPanelController } from "./controllers/AdminPanelController.js";

new ThemeManager().init();

new MobileNavDrawer({
  sidebarEl: document.getElementById("app-sidebar"),
  toggleBtnEl: document.getElementById("mobile-menu-btn"),
  closeBtnEl: document.getElementById("sidebar-close-btn"),
  backdropEl: document.getElementById("sidebar-backdrop"),
}).init();

const sessionStore = new SessionStore();
const authHttpClient = new HttpClient(API_CONFIG.baseUrl);
const licenciadoHttpClient = new HttpClient(API_CONFIG.licenciadoBaseUrl);
const adminHttpClient = new HttpClient(API_CONFIG.adminBaseUrl);

const authService = new AuthApiService({ httpClient: authHttpClient, sessionStore });
const licenciadoService = new LicenciadoApiService({
  httpClient: licenciadoHttpClient,
  sessionStore,
});
const adminService = new AdminApiService({
  httpClient: adminHttpClient,
  sessionStore,
});
const feedback = new FormFeedback(document.getElementById("status-banner"));

let adminPanelController = null;

const clinicalController = new LicenciadoPageController({
  authService,
  licenciadoService,
  feedback,
  isAdminMode: true,
  onCorrectDoseRequest: (dose) => {
    adminPanelController?.openDoseCorrectionModal(dose);
  },
});

adminPanelController = new AdminPanelController({
  authService,
  adminService,
  feedback,
  clinicalController,
});

(async () => {
  const currentUser = await clinicalController.init();
  if (currentUser) {
    await adminPanelController.init(currentUser);
  }
})();
