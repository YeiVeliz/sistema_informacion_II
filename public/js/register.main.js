import { API_CONFIG } from "./config/apiConfig.js";
import { HttpClient } from "./services/HttpClient.js";
import { SessionStore } from "./services/SessionStore.js";
import { AuthApiService } from "./services/AuthApiService.js";
import { FormFeedback } from "./ui/FormFeedback.js";
import { ThemeManager } from "./ui/ThemeManager.js";
import { RegisterPageController } from "./controllers/RegisterPageController.js";

new ThemeManager().init();

const httpClient = new HttpClient(API_CONFIG.baseUrl);
const sessionStore = new SessionStore();
const authService = new AuthApiService({ httpClient, sessionStore });
const feedback = new FormFeedback(document.getElementById("status-banner"));

const controller = new RegisterPageController({ authService, feedback });
controller.init();
