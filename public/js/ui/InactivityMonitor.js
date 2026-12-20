const ACTIVITY_EVENTS = ["mousemove", "mousedown", "keydown", "scroll", "touchstart", "click"];

/**
 * Monitor de inactividad para cierre automático de sesión (SRP).
 * Usa marcas de tiempo reales para seguir siendo preciso incluso si la pestaña entra en suspensión.
 */
export class InactivityMonitor {
  constructor({
    timeoutMs,
    warningMs = 60 * 1000,
    onWarn = null,
    onActivity = null,
    onTimeout,
  }) {
    this.timeoutMs = timeoutMs;
    this.warningMs = Math.min(warningMs, Math.floor(timeoutMs / 2));
    this.onWarn = onWarn;
    this.onActivity = onActivity;
    this.onTimeout = onTimeout;

    this.lastActivityAt = Date.now();
    this.warned = false;
    this.expired = false;
    this.intervalId = null;
  }

  #handleActivity = () => {
    if (this.expired) return;
    this.lastActivityAt = Date.now();
    if (this.warned) {
      this.warned = false;
      this.onActivity?.();
    }
  };

  #handleVisibilityChange = () => {
    if (document.visibilityState === "visible") {
      this.#tick();
    }
  };

  #tick = () => {
    if (this.expired) return;
    const elapsed = Date.now() - this.lastActivityAt;
    const remaining = this.timeoutMs - elapsed;

    if (remaining <= 0) {
      this.expired = true;
      this.stop();
      this.onTimeout?.();
      return;
    }

    if (remaining <= this.warningMs && !this.warned) {
      this.warned = true;
      this.onWarn?.(Math.ceil(remaining / 1000));
    }
  };

  start() {
    this.stop();
    this.lastActivityAt = Date.now();
    this.warned = false;
    this.expired = false;

    ACTIVITY_EVENTS.forEach((evt) => {
      window.addEventListener(evt, this.#handleActivity, { passive: true });
    });
    document.addEventListener("visibilitychange", this.#handleVisibilityChange);

    this.intervalId = window.setInterval(this.#tick, 5000);
  }

  stop() {
    ACTIVITY_EVENTS.forEach((evt) => {
      window.removeEventListener(evt, this.#handleActivity);
    });
    document.removeEventListener("visibilitychange", this.#handleVisibilityChange);
    if (this.intervalId !== null) {
      window.clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }
}
