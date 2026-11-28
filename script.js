(() => {
  const statusBanner = document.getElementById("status-banner");
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  function showBanner(message, type) {
    if (!statusBanner) return;
    statusBanner.textContent = message;
    statusBanner.className = `status-banner ${type}`;
    statusBanner.hidden = false;
  }

  function hideBanner() {
    if (!statusBanner) return;
    statusBanner.hidden = true;
    statusBanner.textContent = "";
  }

  function setFieldError(inputEl, errorEl, message) {
    if (!inputEl || !errorEl) return;
    const group = inputEl.closest(".field-group");
    if (message) {
      group.classList.add("has-error");
      errorEl.textContent = message;
    } else {
      group.classList.remove("has-error");
      errorEl.textContent = "";
    }
  }

  function validateEmail(value) {
    const trimmed = value.trim();
    if (!trimmed) return "Ingresa tu correo electrónico.";
    if (!emailPattern.test(trimmed)) return "Ingresa un correo electrónico válido.";
    return "";
  }

  function validatePassword(value) {
    if (!value) return "Ingresa tu contraseña.";
    if (value.length < 6) return "La contraseña debe tener al menos 6 caracteres.";
    return "";
  }

  function bindPasswordToggle(buttonEl, inputEl) {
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

  // Botones de mostrar/ocultar contraseña (ambas vistas)
  document.querySelectorAll("[data-toggle-password]").forEach((btn) => {
    const targetId = btn.getAttribute("data-toggle-password");
    bindPasswordToggle(btn, document.getElementById(targetId));
  });

  // =========================================================================
  // Vista: Iniciar Sesión (index.html)
  // =========================================================================
  const loginForm = document.getElementById("login-form");
  if (loginForm) {
    const emailInput = document.getElementById("email");
    const passwordInput = document.getElementById("password");
    const emailError = document.getElementById("email-error");
    const passwordError = document.getElementById("password-error");
    const submitBtn = document.getElementById("submit-btn");
    const btnText = submitBtn.querySelector(".btn-text");
    const btnSpinner = submitBtn.querySelector(".btn-spinner");
    const togglePasswordBtn = document.getElementById("toggle-password");

    const forgotBtn = document.getElementById("forgot-btn");
    const socialButtons = document.querySelectorAll(".btn-social");

    const recoveryModal = document.getElementById("recovery-modal");
    const closeModalBtn = document.getElementById("close-modal");
    const cancelModalBtn = document.getElementById("cancel-modal");
    const recoveryForm = document.getElementById("recovery-form");
    const recoveryEmail = document.getElementById("recovery-email");
    const recoveryError = document.getElementById("recovery-error");

    bindPasswordToggle(togglePasswordBtn, passwordInput);

    emailInput.addEventListener("input", () => {
      if (emailInput.closest(".field-group").classList.contains("has-error")) {
        setFieldError(emailInput, emailError, validateEmail(emailInput.value));
      }
    });

    passwordInput.addEventListener("input", () => {
      if (passwordInput.closest(".field-group").classList.contains("has-error")) {
        setFieldError(passwordInput, passwordError, validatePassword(passwordInput.value));
      }
    });

    loginForm.addEventListener("submit", (event) => {
      event.preventDefault();
      hideBanner();

      const eMsg = validateEmail(emailInput.value);
      const pMsg = validatePassword(passwordInput.value);

      setFieldError(emailInput, emailError, eMsg);
      setFieldError(passwordInput, passwordError, pMsg);

      if (eMsg || pMsg) {
        (eMsg ? emailInput : passwordInput).focus();
        return;
      }

      submitBtn.disabled = true;
      btnText.textContent = "Verificando...";
      btnSpinner.hidden = false;

      window.setTimeout(() => {
        submitBtn.disabled = false;
        btnText.textContent = "Ingresar";
        btnSpinner.hidden = true;
        showBanner(
          `¡Bienvenido a VacuniKids! Sesión iniciada correctamente como ${emailInput.value.trim()}.`,
          "success"
        );
      }, 950);
    });

    socialButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        const provider = btn.dataset.provider;
        showBanner(`Conectando con tu cuenta de ${provider}...`, "success");
      });
    });

    // Modal de recuperación de contraseña
    if (recoveryModal) {
      function openModal() {
        recoveryEmail.value = emailInput.value.trim();
        setFieldError(recoveryEmail, recoveryError, "");
        recoveryModal.hidden = false;
        recoveryEmail.focus();
      }

      function closeModal() {
        recoveryModal.hidden = true;
        forgotBtn.focus();
      }

      forgotBtn.addEventListener("click", openModal);
      closeModalBtn.addEventListener("click", closeModal);
      cancelModalBtn.addEventListener("click", closeModal);

      recoveryModal.addEventListener("click", (event) => {
        if (event.target === recoveryModal) {
          closeModal();
        }
      });

      document.addEventListener("keydown", (event) => {
        if (event.key === "Escape" && !recoveryModal.hidden) {
          closeModal();
        }
      });

      recoveryForm.addEventListener("submit", (event) => {
        event.preventDefault();
        const err = validateEmail(recoveryEmail.value);
        setFieldError(recoveryEmail, recoveryError, err);
        if (err) {
          recoveryEmail.focus();
          return;
        }

        closeModal();
        showBanner(
          `Enviamos instrucciones de recuperación a ${recoveryEmail.value.trim()}.`,
          "success"
        );
      });
    }
  }

  // =========================================================================
  // Vista: Crear Cuenta (registro.html)
  // =========================================================================
  const registerForm = document.getElementById("register-form");
  if (registerForm) {
    const firstNameInput = document.getElementById("first-name");
    const lastNameInput = document.getElementById("last-name");
    const regEmailInput = document.getElementById("reg-email");
    const roleSelect = document.getElementById("account-role");
    const regPasswordInput = document.getElementById("reg-password");
    const confirmPasswordInput = document.getElementById("reg-confirm-password");
    const acceptTermsInput = document.getElementById("accept-terms");

    const firstNameError = document.getElementById("first-name-error");
    const lastNameError = document.getElementById("last-name-error");
    const regEmailError = document.getElementById("reg-email-error");
    const roleError = document.getElementById("account-role-error");
    const regPasswordError = document.getElementById("reg-password-error");
    const confirmPasswordError = document.getElementById("reg-confirm-password-error");
    const termsError = document.getElementById("terms-error");

    const regSubmitBtn = document.getElementById("reg-submit-btn");
    const regBtnText = regSubmitBtn.querySelector(".btn-text");
    const regBtnSpinner = regSubmitBtn.querySelector(".btn-spinner");

    function validateRequiredText(value, label) {
      return value.trim().length >= 2 ? "" : `Ingresa tu ${label}.`;
    }

    function validateRole(value) {
      return value ? "" : "Selecciona un tipo de cuenta.";
    }

    function validateConfirmPassword(password, confirm) {
      if (!confirm) return "Confirma tu contraseña.";
      if (password !== confirm) return "Las contraseñas no coinciden.";
      return "";
    }

    function validateTerms(checked) {
      return checked ? "" : "Debes aceptar los términos para continuar.";
    }

    const liveValidations = [
      [firstNameInput, firstNameError, () => validateRequiredText(firstNameInput.value, "nombre")],
      [lastNameInput, lastNameError, () => validateRequiredText(lastNameInput.value, "apellido")],
      [regEmailInput, regEmailError, () => validateEmail(regEmailInput.value)],
      [roleSelect, roleError, () => validateRole(roleSelect.value)],
      [regPasswordInput, regPasswordError, () => validatePassword(regPasswordInput.value)],
      [
        confirmPasswordInput,
        confirmPasswordError,
        () => validateConfirmPassword(regPasswordInput.value, confirmPasswordInput.value),
      ],
      [acceptTermsInput, termsError, () => validateTerms(acceptTermsInput.checked)],
    ];

    liveValidations.forEach(([inputEl, errorEl, validator]) => {
      const eventName =
        inputEl.tagName === "SELECT" || inputEl.type === "checkbox" ? "change" : "input";
      inputEl.addEventListener(eventName, () => {
        if (inputEl.closest(".field-group").classList.contains("has-error")) {
          setFieldError(inputEl, errorEl, validator());
        }
      });
    });

    registerForm.addEventListener("submit", (event) => {
      event.preventDefault();
      hideBanner();

      let firstInvalid = null;

      liveValidations.forEach(([inputEl, errorEl, validator]) => {
        const err = validator();
        setFieldError(inputEl, errorEl, err);
        if (err && !firstInvalid) {
          firstInvalid = inputEl;
        }
      });

      if (firstInvalid) {
        firstInvalid.focus();
        return;
      }

      regSubmitBtn.disabled = true;
      regBtnText.textContent = "Creando cuenta...";
      regBtnSpinner.hidden = false;

      window.setTimeout(() => {
        regSubmitBtn.disabled = false;
        regBtnText.textContent = "Crear cuenta";
        regBtnSpinner.hidden = true;
        showBanner(
          `¡Cuenta creada con éxito, ${firstNameInput.value.trim()}! Ya puedes iniciar sesión en VacuniKids.`,
          "success"
        );
        registerForm.reset();
      }, 950);
    });
  }
})();
