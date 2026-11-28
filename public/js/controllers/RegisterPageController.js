import { API_CONFIG } from "../config/apiConfig.js";
import { FieldValidator } from "../ui/FieldValidator.js";
import { bindDeclarativePasswordToggles } from "../ui/PasswordToggle.js";

/**
 * Controlador de la vista de Creación de Cuenta (SRP + DIP).
 */
export class RegisterPageController {
  constructor({ authService, feedback }) {
    this.authService = authService;
    this.feedback = feedback;
  }

  init() {
    const form = document.getElementById("register-form");
    if (!form) return;

    bindDeclarativePasswordToggles(document);

    const firstNameInput = document.getElementById("first-name");
    const lastNameInput = document.getElementById("last-name");
    const regEmailInput = document.getElementById("reg-email");
    const roleSelect = document.getElementById("account-role");
    const regPasswordInput = document.getElementById("reg-password");
    const confirmPasswordInput = document.getElementById("reg-confirm-password");
    const acceptTermsInput = document.getElementById("accept-terms");

    const fieldRefs = {
      firstName: [
        firstNameInput,
        document.getElementById("first-name-error"),
        () => FieldValidator.requiredText(firstNameInput.value, "nombre"),
      ],
      lastName: [
        lastNameInput,
        document.getElementById("last-name-error"),
        () => FieldValidator.requiredText(lastNameInput.value, "apellido"),
      ],
      email: [
        regEmailInput,
        document.getElementById("reg-email-error"),
        () => FieldValidator.email(regEmailInput.value),
      ],
      role: [
        roleSelect,
        document.getElementById("account-role-error"),
        () => FieldValidator.role(roleSelect.value),
      ],
      password: [
        regPasswordInput,
        document.getElementById("reg-password-error"),
        () => FieldValidator.password(regPasswordInput.value),
      ],
      confirmPassword: [
        confirmPasswordInput,
        document.getElementById("reg-confirm-password-error"),
        () =>
          FieldValidator.confirmPassword(regPasswordInput.value, confirmPasswordInput.value),
      ],
      acceptTerms: [
        acceptTermsInput,
        document.getElementById("terms-error"),
        () => FieldValidator.terms(acceptTermsInput.checked),
      ],
    };

    const regSubmitBtn = document.getElementById("reg-submit-btn");

    Object.values(fieldRefs).forEach(([inputEl, errorEl, validator]) => {
      const eventName =
        inputEl.tagName === "SELECT" || inputEl.type === "checkbox" ? "change" : "input";
      inputEl.addEventListener(eventName, () => {
        if (inputEl.closest(".field-group").classList.contains("has-error")) {
          this.feedback.setFieldError(inputEl, errorEl, validator());
        }
      });
    });

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      this.feedback.hideBanner();

      let firstInvalid = null;

      Object.values(fieldRefs).forEach(([inputEl, errorEl, validator]) => {
        const err = validator();
        this.feedback.setFieldError(inputEl, errorEl, err);
        if (err && !firstInvalid) {
          firstInvalid = inputEl;
        }
      });

      if (firstInvalid) {
        firstInvalid.focus();
        return;
      }

      this.feedback.setLoading(regSubmitBtn, true, {
        idleText: "Crear cuenta",
        loadingText: "Creando cuenta...",
      });

      try {
        const email = regEmailInput.value.trim();
        await this.authService.register({
          firstName: firstNameInput.value.trim(),
          lastName: lastNameInput.value.trim(),
          email,
          role: roleSelect.value,
          password: regPasswordInput.value,
          confirmPassword: confirmPasswordInput.value,
          acceptTerms: acceptTermsInput.checked,
        });

        this.feedback.showBanner(
          `¡Cuenta creada con éxito, ${firstNameInput.value.trim()}! Redirigiendo al inicio de sesión...`,
          "success"
        );

        const nextUrl = `${API_CONFIG.pages.login}?registered=1&email=${encodeURIComponent(email)}`;
        window.setTimeout(() => {
          window.location.href = nextUrl;
        }, 900);
      } catch (error) {
        this.feedback.setLoading(regSubmitBtn, false, {
          idleText: "Crear cuenta",
          loadingText: "Creando cuenta...",
        });

        if (error.details) {
          Object.entries(error.details).forEach(([fieldKey, message]) => {
            const ref = fieldRefs[fieldKey];
            if (ref) {
              this.feedback.setFieldError(ref[0], ref[1], message);
            }
          });
        } else if (error.status === 409) {
          this.feedback.setFieldError(regEmailInput, fieldRefs.email[1], error.message);
          regEmailInput.focus();
        }

        this.feedback.showBanner(
          error.message || "No se pudo completar el registro.",
          "error"
        );
      }
    });
  }
}
