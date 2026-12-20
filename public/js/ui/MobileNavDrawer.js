/**
 * Controlador de cajón lateral deslizable (drawer) para tablets y celulares (SRP).
 */
export class MobileNavDrawer {
  constructor({ sidebarEl, toggleBtnEl, closeBtnEl, backdropEl } = {}) {
    this.sidebarEl = sidebarEl;
    this.toggleBtnEl = toggleBtnEl;
    this.closeBtnEl = closeBtnEl;
    this.backdropEl = backdropEl;
  }

  open() {
    if (!this.sidebarEl) return;
    this.sidebarEl.classList.add("is-open");
    if (this.backdropEl) this.backdropEl.hidden = false;
    this.toggleBtnEl?.setAttribute("aria-expanded", "true");
    document.body.classList.add("drawer-open");
  }

  close() {
    if (!this.sidebarEl) return;
    this.sidebarEl.classList.remove("is-open");
    if (this.backdropEl) this.backdropEl.hidden = true;
    this.toggleBtnEl?.setAttribute("aria-expanded", "false");
    document.body.classList.remove("drawer-open");
  }

  toggle() {
    if (this.sidebarEl?.classList.contains("is-open")) {
      this.close();
    } else {
      this.open();
    }
  }

  init() {
    if (!this.sidebarEl) return;

    this.toggleBtnEl?.addEventListener("click", () => this.toggle());
    this.closeBtnEl?.addEventListener("click", () => this.close());
    this.backdropEl?.addEventListener("click", () => this.close());

    // Al seleccionar una opción del menú en móvil/tablet, cerramos el cajón automáticamente
    this.sidebarEl.querySelectorAll("[data-nav]").forEach((navBtn) => {
      navBtn.addEventListener("click", () => this.close());
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && this.sidebarEl.classList.contains("is-open")) {
        this.close();
      }
    });

    window.addEventListener("resize", () => {
      if (window.innerWidth > 1024) {
        this.close();
      }
    });
  }
}
