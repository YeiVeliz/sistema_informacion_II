/**
 * Controlador reutilizable para alternar visibilidad de contraseñas (SRP).
 */
export function bindPasswordToggle(buttonEl, inputEl) {
  if (!buttonEl || !inputEl) return;

  const iconEye = buttonEl.querySelector(".icon-eye");
  const iconEyeOff = buttonEl.querySelector(".icon-eye-off");

  buttonEl.addEventListener("click", () => {
    const isPassword = inputEl.type === "password";
    inputEl.type = isPassword ? "text" : "password";

    if (iconEye) iconEye.hidden = isPassword;
    if (iconEyeOff) iconEyeOff.hidden = !isPassword;

    buttonEl.setAttribute("aria-pressed", String(isPassword));
    buttonEl.setAttribute(
      "aria-label",
      isPassword ? "Ocultar contraseña" : "Mostrar contraseña"
    );
  });
}

export function bindDeclarativePasswordToggles(root = document) {
  root.querySelectorAll("[data-toggle-password]").forEach((btn) => {
    const targetId = btn.getAttribute("data-toggle-password");
    bindPasswordToggle(btn, document.getElementById(targetId));
  });
}
