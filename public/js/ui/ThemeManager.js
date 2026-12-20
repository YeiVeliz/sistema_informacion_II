const STORAGE_KEY = "vacunikids_theme";
const VALID_THEMES = Object.freeze(["light", "dark"]);

const MOON_ICON =
  '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>';
const SUN_ICON =
  '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>';

/**
 * Gestor de tema Claro (Turquesa) / Oscuro (Azul Rey) con persistencia en localStorage (SRP).
 */
export class ThemeManager {
  constructor({ storage = null, root = null } = {}) {
    this.storage =
      storage || (typeof window !== "undefined" ? window.localStorage : null);
    this.root =
      root || (typeof document !== "undefined" ? document.documentElement : null);
    this.buttons = [];
  }

  getSavedTheme() {
    try {
      const saved = this.storage?.getItem(STORAGE_KEY);
      if (VALID_THEMES.includes(saved)) return saved;
    } catch {
      // Almacenamiento no disponible
    }
    return "light";
  }

  getCurrentTheme() {
    const attr = this.root?.dataset?.theme;
    if (VALID_THEMES.includes(attr)) return attr;
    return this.getSavedTheme();
  }

  applyTheme(theme) {
    const resolved = VALID_THEMES.includes(theme) ? theme : "light";
    if (this.root) {
      this.root.dataset.theme = resolved;
    }
    try {
      this.storage?.setItem(STORAGE_KEY, resolved);
    } catch {
      // Ignorar si localStorage está bloqueado
    }
    this.#syncButtons(resolved);
    return resolved;
  }

  toggle() {
    const next = this.getCurrentTheme() === "dark" ? "light" : "dark";
    return this.applyTheme(next);
  }

  init(container = typeof document !== "undefined" ? document : null) {
    const initial = this.getSavedTheme();
    this.buttons = container
      ? Array.from(container.querySelectorAll("[data-theme-toggle]"))
      : [];

    this.buttons.forEach((btn) => {
      if (btn.dataset.themeBound === "1") return;
      btn.dataset.themeBound = "1";
      btn.addEventListener("click", () => this.toggle());
    });

    this.applyTheme(initial);
    return initial;
  }

  #syncButtons(theme) {
    const isDark = theme === "dark";
    const labelText = isDark ? "Modo claro" : "Modo oscuro";
    const ariaLabel = isDark
      ? "Cambiar a modo claro (turquesa)"
      : "Cambiar a modo oscuro (azul rey)";

    this.buttons.forEach((btn) => {
      btn.setAttribute("aria-pressed", String(isDark));
      btn.setAttribute("aria-label", ariaLabel);
      btn.setAttribute("title", ariaLabel);

      const iconHost = btn.querySelector("[data-theme-icon]");
      const labelHost = btn.querySelector("[data-theme-label]");
      if (iconHost) {
        iconHost.innerHTML = isDark ? SUN_ICON : MOON_ICON;
      }
      if (labelHost) {
        labelHost.textContent = labelText;
      }
    });
  }
}
