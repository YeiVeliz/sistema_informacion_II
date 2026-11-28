/**
 * Gestor de feedback visual de formularios: banners, errores por campo y estado de carga (SRP).
 */
export class FormFeedback {
  constructor(bannerEl) {
    this.bannerEl = bannerEl;
  }

  showBanner(message, type = "success") {
    if (!this.bannerEl) return;
    this.bannerEl.textContent = message;
    this.bannerEl.className = `status-banner ${type}`;
    this.bannerEl.hidden = false;
  }

  hideBanner() {
    if (!this.bannerEl) return;
    this.bannerEl.hidden = true;
    this.bannerEl.textContent = "";
  }

  setFieldError(inputEl, errorEl, message) {
    if (!inputEl || !errorEl) return;
    const group = inputEl.closest(".field-group");
    if (!group) return;

    if (message) {
      group.classList.add("has-error");
      errorEl.textContent = message;
    } else {
      group.classList.remove("has-error");
      errorEl.textContent = "";
    }
  }

  setLoading(buttonEl, isLoading, { idleText, loadingText }) {
    if (!buttonEl) return;
    const textEl = buttonEl.querySelector(".btn-text");
    const spinnerEl = buttonEl.querySelector(".btn-spinner");

    buttonEl.disabled = isLoading;
    if (textEl) textEl.textContent = isLoading ? loadingText : idleText;
    if (spinnerEl) spinnerEl.hidden = !isLoading;
  }
}
