import { FieldValidator } from "./FieldValidator.js";

/**
 * Componente de modal de recuperación de contraseña (SRP + DIP).
 */
export class RecoveryModal {
  constructor({
    modalEl,
    openTriggerEl,
    closeBtnEl,
    cancelBtnEl,
    formEl,
    emailInputEl,
    errorEl,
    sourceEmailInputEl,
    feedback,
    onRecover,
  }) {
    this.modalEl = modalEl;
    this.openTriggerEl = openTriggerEl;
    this.closeBtnEl = closeBtnEl;
    this.cancelBtnEl = cancelBtnEl;
    this.formEl = formEl;
    this.emailInputEl = emailInputEl;
    this.errorEl = errorEl;
    this.sourceEmailInputEl = sourceEmailInputEl;
    this.feedback = feedback;
    this.onRecover = onRecover;
  }

  init() {
    if (!this.modalEl) return;

    this.openTriggerEl?.addEventListener("click", () => this.open());
    this.closeBtnEl?.addEventListener("click", () => this.close());
    this.cancelBtnEl?.addEventListener("click", () => this.close());

    this.modalEl.addEventListener("click", (event) => {
      if (event.target === this.modalEl) {
        this.close();
      }
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && !this.modalEl.hidden) {
        this.close();
      }
    });

    this.formEl?.addEventListener("submit", async (event) => {
      event.preventDefault();
      await this.#handleSubmit();
    });
  }

  open() {
    if (this.sourceEmailInputEl) {
      this.emailInputEl.value = this.sourceEmailInputEl.value.trim();
    }
    this.feedback.setFieldError(this.emailInputEl, this.errorEl, "");
    this.modalEl.hidden = false;
    this.emailInputEl.focus();
  }

  close() {
    this.modalEl.hidden = true;
    this.openTriggerEl?.focus();
  }

  async #handleSubmit() {
    const email = this.emailInputEl.value.trim();
    const err = FieldValidator.email(email);
    this.feedback.setFieldError(this.emailInputEl, this.errorEl, err);

    if (err) {
      this.emailInputEl.focus();
      return;
    }

    try {
      const result = await this.onRecover(email);
      this.close();
      this.feedback.showBanner(result.message, "success");
    } catch (error) {
      this.feedback.setFieldError(
        this.emailInputEl,
        this.errorEl,
        error.message || "No se pudo enviar la solicitud."
      );
    }
  }
}
