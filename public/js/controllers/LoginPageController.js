import { API_CONFIG } from "../config/apiConfig.js";
import { FieldValidator } from "../ui/FieldValidator.js";
import { GreetingFormatter } from "../ui/GreetingFormatter.js";
import { bindPasswordToggle } from "../ui/PasswordToggle.js";
import { RecoveryModal } from "../ui/RecoveryModal.js";

function resolvePostLoginPage(user) {
  return user?.role === "administrador"
    ? API_CONFIG.pages.admin
    : API_CONFIG.pages.licenciado;
}

/**
 * Controlador de la vista de Inicio de Sesión (SRP + DIP).
 */
export class LoginPageController {
  constructor({ authService, feedback }) {
    this.authService = authService;
    this.feedback = feedback;
  }

  async init() {
    const form = document.getElementById("login-form");
    if (!form) return;

    // Si ya existe una sesión válida, redirigimos directamente al panel según el rol
    try {
      const activeUser = await this.authService.getCurrentUser();
      if (activeUser) {
        window.location.replace(resolvePostLoginPage(activeUser));
        return;
      }
    } catch {
      // Token expirado, cuenta desactivada o inválido; continuamos en login
    }

    const emailInput = document.getElementById("email");
    const passwordInput = document.getElementById("password");
    const rememberInput = document.getElementById("remember");
    const emailError = document.getElementById("email-error");
    const passwordError = document.getElementById("password-error");
    const submitBtn = document.getElementById("submit-btn");
    const togglePasswordBtn = document.getElementById("toggle-password");

    bindPasswordToggle(togglePasswordBtn, passwordInput);
    this.#hydrateFromQueryParams(emailInput);

    emailInput.addEventListener("input", () => {
      if (emailInput.closest(".field-group").classList.contains("has-error")) {
        this.feedback.setFieldError(
          emailInput,
          emailError,
          FieldValidator.loginIdentifier(emailInput.value)
        );
      }
    });

    passwordInput.addEventListener("input", () => {
      if (passwordInput.closest(".field-group").classList.contains("has-error")) {
        this.feedback.setFieldError(
          passwordInput,
          passwordError,
          FieldValidator.password(passwordInput.value)
        );
      }
    });

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      this.feedback.hideBanner();

      const emailMsg = FieldValidator.loginIdentifier(emailInput.value);
      const passwordMsg = FieldValidator.password(passwordInput.value);

      this.feedback.setFieldError(emailInput, emailError, emailMsg);
      this.feedback.setFieldError(passwordInput, passwordError, passwordMsg);

      if (emailMsg || passwordMsg) {
        (emailMsg ? emailInput : passwordInput).focus();
        return;
      }

      this.feedback.setLoading(submitBtn, true, {
        idleText: "Ingresar",
        loadingText: "Verificando...",
      });

      try {
        const result = await this.authService.login({
          email: emailInput.value.trim(),
          password: passwordInput.value,
          remember: rememberInput?.checked ?? false,
        });

        const greeting = GreetingFormatter.formatWelcomeMessage(result.user);
        this.feedback.showBanner(`¡${greeting}! Redirigiendo...`, "success");

        const targetPage = resolvePostLoginPage(result.user);
        window.setTimeout(() => {
          window.location.href = targetPage;
        }, 450);
      } catch (error) {
        this.feedback.setLoading(submitBtn, false, {
          idleText: "Ingresar",
          loadingText: "Verificando...",
        });

        if (error.details?.email) {
          this.feedback.setFieldError(emailInput, emailError, error.details.email);
        }
        if (error.details?.password) {
          this.feedback.setFieldError(passwordInput, passwordError, error.details.password);
        }

        this.feedback.showBanner(
          error.message || "No se pudo iniciar sesión. Verifica tus credenciales.",
          "error"
        );
      }
    });

    const recoveryModal = new RecoveryModal({
      modalEl: document.getElementById("recovery-modal"),
      openTriggerEl: document.getElementById("forgot-btn"),
      closeBtnEl: document.getElementById("close-modal"),
      cancelBtnEl: document.getElementById("cancel-modal"),
      formEl: document.getElementById("recovery-form"),
      emailInputEl: document.getElementById("recovery-email"),
      errorEl: document.getElementById("recovery-error"),
      sourceEmailInputEl: emailInput,
      feedback: this.feedback,
      onRecover: (email) => this.authService.recoverPassword(email),
    });
    recoveryModal.init();
  }

  #hydrateFromQueryParams(emailInput) {
    const params = new URLSearchParams(window.location.search);
    const registeredEmail = params.get("email");
    if (registeredEmail && emailInput) {
      emailInput.value = registeredEmail;
    }
    if (params.get("registered") === "1") {
      this.feedback.showBanner(
        "¡Cuenta creada con éxito! Ahora ingresa tu contraseña para iniciar sesión.",
        "success"
      );
      return;
    }

    const reason = params.get("reason");
    if (reason === "inactivity") {
      this.feedback.showBanner(
        "Tu sesión se cerró automáticamente por inactividad. Inicia sesión nuevamente.",
        "error"
      );
    } else if (reason === "deactivated") {
      this.feedback.showBanner(
        "Tu cuenta se encuentra desactivada. Contacta al administrador.",
        "error"
      );
    } else if (reason === "expired") {
      this.feedback.showBanner(
        "Tu sesión ha expirado. Ingresa tus credenciales nuevamente.",
        "error"
      );
    }
  }
}
