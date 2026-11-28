import { API_CONFIG } from "./config/apiConfig.js";
import { HttpClient } from "./services/HttpClient.js";
import { SessionStore } from "./services/SessionStore.js";
import { AuthApiService } from "./services/AuthApiService.js";
import { DevelopmentPageController } from "./controllers/DevelopmentPageController.js";

const httpClient = new HttpClient(API_CONFIG.baseUrl);
const sessionStore = new SessionStore();
const authService = new AuthApiService({ httpClient, sessionStore });

const controller = new DevelopmentPageController({ authService });
controller.init();
