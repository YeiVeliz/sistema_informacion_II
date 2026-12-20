import { API_CONFIG } from "../config/apiConfig.js";
import { GreetingFormatter } from "../ui/GreetingFormatter.js";
import { InactivityMonitor } from "../ui/InactivityMonitor.js";

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getTodayIso() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatDateDisplay(iso) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso ?? ""));
  if (!match) return iso || "—";
  return `${match[3]}/${match[2]}/${match[1]}`;
}

function formatEmissionTimestamp(date = new Date()) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} ${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

function calculateClientAge(birthDateStr) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(birthDateStr ?? "").trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const birthUtc = new Date(Date.UTC(year, month - 1, day));
  if (
    birthUtc.getUTCFullYear() !== year ||
    birthUtc.getUTCMonth() !== month - 1 ||
    birthUtc.getUTCDate() !== day
  ) {
    return null;
  }

  const now = new Date();
  const refUtc = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  if (birthUtc.getTime() > refUtc.getTime()) {
    return { valid: false, label: "La fecha de nacimiento no puede ser futura." };
  }

  let years = now.getFullYear() - year;
  let months = now.getMonth() + 1 - month;
  if (now.getDate() < day) months -= 1;
  if (months < 0) {
    years -= 1;
    months += 12;
  }

  if (years > 12) {
    return {
      valid: false,
      label: `Edad calculada: ${years} años (fuera del rango permitido de 0 a 12 años).`,
    };
  }

  const label =
    years === 0
      ? months === 0
        ? "Recién nacido (0 meses)"
        : months === 1
          ? "1 mes"
          : `${months} meses`
      : months === 0
        ? years === 1
          ? "1 año"
          : `${years} años`
        : `${years === 1 ? "1 año" : `${years} años`} y ${
            months === 1 ? "1 mes" : `${months} meses`
          }`;

  return { valid: true, years, months, label: `Edad calculada: ${label} (válido: 0 a 12 años)` };
}

/**
 * Controlador principal del Módulo de Licenciado (personal de enfermería) (SRP + DIP).
 */
export class LicenciadoPageController {
  constructor({
    authService,
    licenciadoService,
    feedback,
    isAdminMode = false,
    onDataLoaded = null,
    onCorrectDoseRequest = null,
  }) {
    this.authService = authService;
    this.licenciadoService = licenciadoService;
    this.feedback = feedback;
    this.isAdminMode = isAdminMode;
    this.onDataLoaded = onDataLoaded;
    this.onCorrectDoseRequest = onCorrectDoseRequest;

    this.currentUser = null;
    this.clinicInfo = null;
    this.catalogs = { vaccines: [], doses: [] };
    this.representatives = [];
    this.patients = [];
    this.vaccinations = [];
    this.activePatientRecord = null;
    this.activePdfPatientId = null;
    this.inactivityMonitor = null;
  }

  async init() {
    // 1. Verificar sesión activa y rol permitido según la vista
    try {
      const user = await this.authService.getCurrentUser();
      if (!user) {
        window.location.replace(API_CONFIG.pages.login);
        return null;
      }
      if (this.isAdminMode && user.role !== "administrador") {
        window.location.replace(API_CONFIG.pages.licenciado);
        return null;
      }
      if (!this.isAdminMode && user.role === "administrador") {
        window.location.replace(API_CONFIG.pages.admin);
        return null;
      }
      this.currentUser = user;
    } catch (error) {
      const reason = error.status === 403 ? "deactivated" : "expired";
      window.location.replace(`${API_CONFIG.pages.login}?reason=${reason}`);
      return null;
    }

    this.#renderUserHeader();
    this.#setupInactivityMonitor();
    this.#bindNavigationAndModals();
    this.#bindForms();
    this.#bindSearch();

    // Limitar fechas máximas al día de hoy
    const todayIso = getTodayIso();
    const birthInput = document.getElementById("patient-birth-date");
    const appDateInput = document.getElementById("vac-application-date");
    if (birthInput) birthInput.max = todayIso;
    if (appDateInput) {
      appDateInput.max = todayIso;
      appDateInput.value = todayIso;
    }

    document.getElementById("app-shell").hidden = false;
    await this.refreshClinicalData();
    return this.currentUser;
  }

  async refreshClinicalData() {
    await this.#loadAllData();
    if (this.activePatientRecord?.patient?.id) {
      const detailPanel = document.getElementById("patient-detail-panel");
      if (detailPanel && !detailPanel.hidden) {
        await this.#openPatientDetail(this.activePatientRecord.patient.id);
      }
    }
  }

  #renderUserHeader() {
    const welcomeTitleEl = document.getElementById("welcome-title");
    const sidebarNameEl = document.getElementById("sidebar-user-name");
    const sidebarRoleEl = document.getElementById("sidebar-user-role");
    const responsibleEl = document.getElementById("vac-responsible-user");

    const roleLabel = GreetingFormatter.formatRoleLabel(this.currentUser);
    if (welcomeTitleEl) {
      welcomeTitleEl.textContent = GreetingFormatter.formatWelcomeMessage(this.currentUser);
    }
    if (sidebarNameEl) sidebarNameEl.textContent = this.currentUser.fullName;
    if (sidebarRoleEl) sidebarRoleEl.textContent = roleLabel;
    if (responsibleEl) {
      responsibleEl.textContent = `${roleLabel} ${this.currentUser.fullName}`;
    }
  }

  #setupInactivityMonitor() {
    const warningEl = document.getElementById("inactivity-warning");
    this.inactivityMonitor = new InactivityMonitor({
      timeoutMs: API_CONFIG.inactivityTimeoutMs,
      warningMs: API_CONFIG.inactivityWarningMs,
      onWarn: () => {
        if (warningEl) warningEl.hidden = false;
      },
      onActivity: () => {
        if (warningEl) warningEl.hidden = true;
      },
      onTimeout: async () => {
        await this.authService.logout();
        window.location.replace(`${API_CONFIG.pages.login}?reason=inactivity`);
      },
    });
    this.inactivityMonitor.start();
  }

  async #handleAuthFailure(error) {
    if (error?.status === 401 || error?.status === 403) {
      this.inactivityMonitor?.stop();
      await this.authService.logout();
      const reason = error.status === 403 ? "deactivated" : "expired";
      window.location.replace(`${API_CONFIG.pages.login}?reason=${reason}`);
      return true;
    }
    return false;
  }

  #switchView(viewName) {
    this.feedback.hideBanner();
    document.querySelectorAll(".view-section").forEach((sec) => {
      sec.hidden = sec.id !== `view-${viewName}`;
    });
    document.querySelectorAll(".sidebar-nav .nav-item").forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.nav === viewName);
    });

    if (viewName === "pacientes") {
      document.getElementById("patients-list-panel").hidden = false;
      document.getElementById("patient-detail-panel").hidden = true;
    }
  }

  #openModal(modalId) {
    const el = document.getElementById(modalId);
    if (el) el.hidden = false;
  }

  #closeModal(modalId) {
    const el = document.getElementById(modalId);
    if (el) el.hidden = true;
  }

  #bindNavigationAndModals() {
    document.querySelectorAll("[data-nav]").forEach((btn) => {
      btn.addEventListener("click", () => this.#switchView(btn.dataset.nav));
    });

    document.querySelectorAll("[data-close-modal]").forEach((btn) => {
      btn.addEventListener("click", () => this.#closeModal(btn.dataset.closeModal));
    });

    document.querySelectorAll(".modal-overlay").forEach((overlay) => {
      overlay.addEventListener("click", (event) => {
        if (event.target === overlay) overlay.hidden = true;
      });
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        document.querySelectorAll(".modal-overlay").forEach((overlay) => {
          overlay.hidden = true;
        });
      }
    });

    document.getElementById("logout-btn")?.addEventListener("click", async () => {
      this.inactivityMonitor?.stop();
      await this.authService.logout();
      window.location.replace(API_CONFIG.pages.login);
    });

    document.getElementById("open-rep-modal-btn")?.addEventListener("click", () => {
      this.#openRepresentativeModal(null);
    });

    document.getElementById("open-patient-modal-btn")?.addEventListener("click", () => {
      this.#openPatientModal(null);
    });

    document.getElementById("quick-new-patient-btn")?.addEventListener("click", () => {
      this.#switchView("pacientes");
      this.#openPatientModal(null);
    });

    document.getElementById("quick-new-dose-btn")?.addEventListener("click", () => {
      this.#switchView("vacunacion");
      document.getElementById("vac-patient-id")?.focus();
    });

    document.getElementById("detail-back-btn")?.addEventListener("click", () => {
      document.getElementById("patient-detail-panel").hidden = true;
      document.getElementById("patients-list-panel").hidden = false;
    });

    document.getElementById("detail-edit-btn")?.addEventListener("click", () => {
      if (this.activePatientRecord?.patient) {
        this.#openPatientModal(this.activePatientRecord.patient);
      }
    });

    document.getElementById("detail-add-dose-btn")?.addEventListener("click", () => {
      if (this.activePatientRecord?.patient) {
        const patientId = this.activePatientRecord.patient.id;
        this.#switchView("vacunacion");
        const selectEl = document.getElementById("vac-patient-id");
        if (selectEl) selectEl.value = patientId;
        document.getElementById("vac-vaccine-name")?.focus();
      }
    });

    document.getElementById("detail-card-preview-btn")?.addEventListener("click", () => {
      if (this.activePatientRecord?.patient) {
        this.#openCardPdfModal(this.activePatientRecord.patient.id);
      }
    });

    document.getElementById("print-card-btn")?.addEventListener("click", () => {
      const nowText = formatEmissionTimestamp(new Date());
      const headerEmission = document.getElementById("pdf-emission-date");
      const footerEmission = document.getElementById("pdf-footer-emission");
      if (headerEmission) headerEmission.textContent = nowText;
      if (footerEmission) footerEmission.textContent = nowText;
      window.print();
    });

    document.getElementById("download-card-pdf-btn")?.addEventListener("click", async () => {
      if (!this.activePdfPatientId) return;
      const btn = document.getElementById("download-card-pdf-btn");
      btn.disabled = true;
      const originalText = btn.textContent;
      btn.textContent = "Generando PDF...";
      try {
        const { blob, filename } = await this.licenciadoService.fetchVaccinationCardPdf(
          this.activePdfPatientId,
          { download: true }
        );
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.URL.revokeObjectURL(url);
        this.feedback.showBanner(`Tarjeta descargada: ${filename}`, "success");
      } catch (error) {
        if (await this.#handleAuthFailure(error)) return;
        this.feedback.showBanner(
          error.message || "No se pudo descargar la tarjeta PDF.",
          "error"
        );
      } finally {
        btn.disabled = false;
        btn.textContent = originalText;
      }
    });
  }

  #bindSearch() {
    let repTimer = null;
    document.getElementById("rep-search-input")?.addEventListener("input", (event) => {
      window.clearTimeout(repTimer);
      repTimer = window.setTimeout(() => {
        this.#loadRepresentatives(event.target.value);
      }, 220);
    });

    let patientTimer = null;
    document.getElementById("patient-search-input")?.addEventListener("input", (event) => {
      window.clearTimeout(patientTimer);
      patientTimer = window.setTimeout(() => {
        this.#loadPatients(event.target.value);
      }, 220);
    });
  }

  #bindForms() {
    // --- Formulario de Representante ---
    const repForm = document.getElementById("rep-form");
    repForm?.addEventListener("submit", async (event) => {
      event.preventDefault();
      this.#clearFormErrors(repForm);

      const id = document.getElementById("rep-id").value.trim();
      const payload = {
        cedula: document.getElementById("rep-cedula").value.trim(),
        firstName: document.getElementById("rep-first-name").value.trim(),
        lastName: document.getElementById("rep-last-name").value.trim(),
        phone: document.getElementById("rep-phone").value.trim(),
        address: document.getElementById("rep-address").value.trim(),
      };

      const btn = document.getElementById("rep-submit-btn");
      this.feedback.setLoading(btn, true, {
        idleText: id ? "Actualizar representante" : "Guardar representante",
        loadingText: "Guardando...",
      });

      try {
        const res = id
          ? await this.licenciadoService.updateRepresentative(id, payload)
          : await this.licenciadoService.createRepresentative(payload);

        this.#closeModal("rep-modal");
        this.feedback.showBanner(res.message, "success");
        await this.#loadAllData();
      } catch (error) {
        if (await this.#handleAuthFailure(error)) return;
        this.#applyApiFieldErrors(error.details, {
          cedula: ["rep-cedula", "rep-cedula-error"],
          firstName: ["rep-first-name", "rep-first-name-error"],
          lastName: ["rep-last-name", "rep-last-name-error"],
          phone: ["rep-phone", "rep-phone-error"],
          address: ["rep-address", "rep-address-error"],
        });
        if (error.status === 409) {
          this.feedback.setFieldError(
            document.getElementById("rep-cedula"),
            document.getElementById("rep-cedula-error"),
            error.message
          );
        }
        this.feedback.showBanner(error.message || "Error al guardar representante.", "error");
      } finally {
        this.feedback.setLoading(btn, false, {
          idleText: id ? "Actualizar representante" : "Guardar representante",
          loadingText: "Guardando...",
        });
      }
    });

    // --- Vista previa de edad (0 a 12 años) en formulario de paciente ---
    const birthDateInput = document.getElementById("patient-birth-date");
    const agePreviewEl = document.getElementById("patient-age-preview");
    birthDateInput?.addEventListener("input", () => {
      if (!agePreviewEl) return;
      const calc = calculateClientAge(birthDateInput.value);
      if (!calc) {
        agePreviewEl.textContent = "";
        agePreviewEl.classList.remove("invalid");
        return;
      }
      agePreviewEl.textContent = calc.label;
      agePreviewEl.classList.toggle("invalid", !calc.valid);
    });

    // --- Formulario de Paciente Pediátrico ---
    const patientForm = document.getElementById("patient-form");
    patientForm?.addEventListener("submit", async (event) => {
      event.preventDefault();
      this.#clearFormErrors(patientForm);

      const id = document.getElementById("patient-id").value.trim();
      const payload = {
        representativeId: document.getElementById("patient-rep-id").value,
        firstName: document.getElementById("patient-first-name").value.trim(),
        lastName: document.getElementById("patient-last-name").value.trim(),
        birthDate: document.getElementById("patient-birth-date").value,
        gender: document.getElementById("patient-gender").value,
      };

      const btn = document.getElementById("patient-submit-btn");
      this.feedback.setLoading(btn, true, {
        idleText: id ? "Actualizar paciente" : "Guardar paciente",
        loadingText: "Guardando...",
      });

      try {
        const res = id
          ? await this.licenciadoService.updatePatient(id, payload)
          : await this.licenciadoService.createPatient(payload);

        this.#closeModal("patient-modal");
        this.feedback.showBanner(res.message, "success");
        await this.#loadAllData();

        if (id && this.activePatientRecord?.patient?.id === id) {
          await this.#openPatientDetail(id);
        }
      } catch (error) {
        if (await this.#handleAuthFailure(error)) return;
        this.#applyApiFieldErrors(error.details, {
          representativeId: ["patient-rep-id", "patient-rep-error"],
          firstName: ["patient-first-name", "patient-first-name-error"],
          lastName: ["patient-last-name", "patient-last-name-error"],
          birthDate: ["patient-birth-date", "patient-birth-error"],
          gender: ["patient-gender", "patient-gender-error"],
        });
        this.feedback.showBanner(error.message || "Error al guardar paciente.", "error");
      } finally {
        this.feedback.setLoading(btn, false, {
          idleText: id ? "Actualizar paciente" : "Guardar paciente",
          loadingText: "Guardando...",
        });
      }
    });

    // --- Formulario de Registro de Dosis ---
    const vacForm = document.getElementById("vaccination-form");
    vacForm?.addEventListener("submit", async (event) => {
      event.preventDefault();
      this.#clearFormErrors(vacForm);

      const payload = {
        patientId: document.getElementById("vac-patient-id").value,
        vaccineName: document.getElementById("vac-vaccine-name").value,
        doseNumber: document.getElementById("vac-dose-number").value,
        batchNumber: document.getElementById("vac-batch-number").value.trim(),
        applicationDate: document.getElementById("vac-application-date").value,
      };

      const btn = document.getElementById("vac-submit-btn");
      this.feedback.setLoading(btn, true, {
        idleText: "Registrar dosis",
        loadingText: "Registrando...",
      });

      try {
        const res = await this.licenciadoService.registerVaccination(payload);
        this.feedback.showBanner(res.message, "success");
        vacForm.reset();
        document.getElementById("vac-application-date").value = getTodayIso();
        await this.#loadAllData();
      } catch (error) {
        if (await this.#handleAuthFailure(error)) return;
        this.#applyApiFieldErrors(error.details, {
          patientId: ["vac-patient-id", "vac-patient-error"],
          vaccineName: ["vac-vaccine-name", "vac-vaccine-error"],
          doseNumber: ["vac-dose-number", "vac-dose-error"],
          batchNumber: ["vac-batch-number", "vac-batch-error"],
          applicationDate: ["vac-application-date", "vac-date-error"],
        });
        this.feedback.showBanner(error.message || "No se pudo registrar la dosis.", "error");
      } finally {
        this.feedback.setLoading(btn, false, {
          idleText: "Registrar dosis",
          loadingText: "Registrando...",
        });
      }
    });
  }

  #clearFormErrors(formEl) {
    formEl.querySelectorAll(".field-group.has-error").forEach((g) => {
      g.classList.remove("has-error");
    });
    formEl.querySelectorAll(".field-error").forEach((el) => {
      el.textContent = "";
    });
  }

  #applyApiFieldErrors(details, map) {
    if (!details) return;
    Object.entries(details).forEach(([key, message]) => {
      const target = map[key];
      if (!target) return;
      const inputEl = document.getElementById(target[0]);
      const errorEl = document.getElementById(target[1]);
      if (inputEl && errorEl) {
        this.feedback.setFieldError(inputEl, errorEl, message);
      }
    });
  }

  async #loadAllData() {
    try {
      const [dashboard, reps, patients, vaccinations] = await Promise.all([
        this.licenciadoService.getDashboard(),
        this.licenciadoService.listRepresentatives(
          document.getElementById("rep-search-input")?.value || ""
        ),
        this.licenciadoService.listPatients(
          document.getElementById("patient-search-input")?.value || ""
        ),
        this.licenciadoService.listVaccinations(),
      ]);

      this.clinicInfo = dashboard.clinicInfo;
      this.catalogs = dashboard.catalogs;
      this.representatives = reps;
      this.patients = patients;
      this.vaccinations = vaccinations;

      this.#renderDashboard(dashboard);
      this.#populateCatalogSelects(dashboard.catalogs);
      this.#renderRepresentativesTable();
      this.#renderPatientsTable();
      this.#renderAllVaccinationsTable();
      this.#populateRelationSelects();
      this.onDataLoaded?.(dashboard);
    } catch (error) {
      if (await this.#handleAuthFailure(error)) return;
      this.feedback.showBanner(
        error.message || "No se pudieron cargar los datos clínicos.",
        "error"
      );
    }
  }

  async #loadRepresentatives(query = "") {
    try {
      this.representatives = await this.licenciadoService.listRepresentatives(query);
      this.#renderRepresentativesTable();
    } catch (error) {
      await this.#handleAuthFailure(error);
    }
  }

  async #loadPatients(query = "") {
    try {
      this.patients = await this.licenciadoService.listPatients(query);
      this.#renderPatientsTable();
    } catch (error) {
      await this.#handleAuthFailure(error);
    }
  }

  #renderDashboard(dashboard) {
    document.getElementById("stat-representatives").textContent = String(
      dashboard.stats.representativesCount
    );
    document.getElementById("stat-patients").textContent = String(
      dashboard.stats.patientsCount
    );
    document.getElementById("stat-vaccinations").textContent = String(
      dashboard.stats.vaccinationsCount
    );

    const tbody = document.getElementById("recent-vaccinations-tbody");
    if (!dashboard.recentVaccinations.length) {
      tbody.innerHTML =
        '<tr><td colspan="6" class="empty-state">Aún no se han registrado dosis.</td></tr>';
      return;
    }

    tbody.innerHTML = dashboard.recentVaccinations
      .map(
        (dose) => `
          <tr>
            <td>${escapeHtml(formatDateDisplay(dose.applicationDate))}</td>
            <td class="cell-primary">${escapeHtml(dose.patientName)}</td>
            <td>${escapeHtml(dose.vaccineName)}</td>
            <td><span class="chip">${escapeHtml(dose.doseNumber)}</span></td>
            <td>${escapeHtml(dose.batchNumber)}</td>
            <td>${escapeHtml(dose.registeredByName)}</td>
          </tr>
        `
      )
      .join("");
  }

  #populateCatalogSelects(catalogs) {
    const vaccineSelect = document.getElementById("vac-vaccine-name");
    const doseSelect = document.getElementById("vac-dose-number");

    if (vaccineSelect) {
      const currentVal = vaccineSelect.value;
      vaccineSelect.innerHTML = '<option value="">Selecciona una vacuna...</option>';
      catalogs.vaccines.forEach((name) => {
        const opt = document.createElement("option");
        opt.value = name;
        opt.textContent = name;
        vaccineSelect.appendChild(opt);
      });
      if (currentVal && catalogs.vaccines.includes(currentVal)) {
        vaccineSelect.value = currentVal;
      }
    }

    if (doseSelect && doseSelect.options.length <= 1) {
      catalogs.doses.forEach((dose) => {
        const opt = document.createElement("option");
        opt.value = dose;
        opt.textContent = dose;
        doseSelect.appendChild(opt);
      });
    }
  }

  #populateRelationSelects() {
    const repSelect = document.getElementById("patient-rep-id");
    if (repSelect) {
      const currentVal = repSelect.value;
      repSelect.innerHTML = '<option value="">Selecciona un representante...</option>';
      this.representatives.forEach((rep) => {
        const opt = document.createElement("option");
        opt.value = rep.id;
        opt.textContent = `${rep.cedula} — ${rep.fullName}`;
        repSelect.appendChild(opt);
      });
      if (currentVal) repSelect.value = currentVal;
    }

    const vacPatientSelect = document.getElementById("vac-patient-id");
    if (vacPatientSelect) {
      const currentVal = vacPatientSelect.value;
      vacPatientSelect.innerHTML = '<option value="">Selecciona un paciente...</option>';
      this.patients.forEach((p) => {
        const opt = document.createElement("option");
        opt.value = p.id;
        const repTag = p.representative ? ` · Rep. ${p.representative.cedula}` : "";
        opt.textContent = `${p.fullName} (${p.ageLabel})${repTag}`;
        vacPatientSelect.appendChild(opt);
      });
      if (currentVal) vacPatientSelect.value = currentVal;
    }
  }

  #renderRepresentativesTable() {
    const tbody = document.getElementById("representatives-tbody");
    if (!this.representatives.length) {
      tbody.innerHTML =
        '<tr><td colspan="6" class="empty-state">No se encontraron representantes.</td></tr>';
      return;
    }

    tbody.innerHTML = this.representatives
      .map(
        (rep) => `
          <tr>
            <td><span class="chip">${escapeHtml(rep.cedula)}</span></td>
            <td class="cell-primary">${escapeHtml(rep.fullName)}</td>
            <td>${escapeHtml(rep.phone)}</td>
            <td>${escapeHtml(rep.address)}</td>
            <td><span class="chip chip-neutral">${rep.patientsCount}</span></td>
            <td>
              <div class="table-actions">
                <button type="button" class="btn-outline-turquoise btn-sm" data-edit-rep="${escapeHtml(rep.id)}">
                  Editar
                </button>
              </div>
            </td>
          </tr>
        `
      )
      .join("");

    tbody.querySelectorAll("[data-edit-rep]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const rep = this.representatives.find((r) => r.id === btn.dataset.editRep);
        if (rep) this.#openRepresentativeModal(rep);
      });
    });
  }

  #renderPatientsTable() {
    const tbody = document.getElementById("patients-tbody");
    if (!this.patients.length) {
      tbody.innerHTML =
        '<tr><td colspan="5" class="empty-state">No se encontraron pacientes pediátricos.</td></tr>';
      return;
    }

    tbody.innerHTML = this.patients
      .map((p) => {
        const genderLabel = p.gender === "femenino" ? "Femenino" : "Masculino";
        return `
          <tr>
            <td>
              <span class="cell-primary">${escapeHtml(p.fullName)}</span>
              <span class="cell-secondary">${escapeHtml(genderLabel)}</span>
            </td>
            <td>
              <span class="chip">${escapeHtml(p.ageLabel)}</span>
              <span class="cell-secondary">Nac: ${escapeHtml(formatDateDisplay(p.birthDate))}</span>
            </td>
            <td>
              <span class="cell-primary">${escapeHtml(p.representative?.fullName || "—")}</span>
              <span class="cell-secondary">C.I. ${escapeHtml(p.representative?.cedula || "—")}</span>
            </td>
            <td><span class="chip chip-neutral">${p.dosesCount} dosis</span></td>
            <td>
              <div class="table-actions">
                <button type="button" class="btn-primary btn-inline btn-sm" data-view-patient="${escapeHtml(p.id)}">
                  Ver ficha
                </button>
                <button type="button" class="btn-outline-turquoise btn-sm" data-edit-patient="${escapeHtml(p.id)}">
                  Editar
                </button>
                <button type="button" class="btn-secondary btn-sm" data-card-patient="${escapeHtml(p.id)}">
                  Tarjeta PDF
                </button>
              </div>
            </td>
          </tr>
        `;
      })
      .join("");

    tbody.querySelectorAll("[data-view-patient]").forEach((btn) => {
      btn.addEventListener("click", () => this.#openPatientDetail(btn.dataset.viewPatient));
    });

    tbody.querySelectorAll("[data-edit-patient]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const patient = this.patients.find((p) => p.id === btn.dataset.editPatient);
        if (patient) this.#openPatientModal(patient);
      });
    });

    tbody.querySelectorAll("[data-card-patient]").forEach((btn) => {
      btn.addEventListener("click", () => this.#openCardPdfModal(btn.dataset.cardPatient));
    });
  }

  #renderAllVaccinationsTable() {
    const tbody = document.getElementById("all-vaccinations-tbody");
    if (!this.vaccinations.length) {
      tbody.innerHTML =
        '<tr><td colspan="7" class="empty-state">No hay dosis registradas todavía.</td></tr>';
      return;
    }

    tbody.innerHTML = this.vaccinations
      .map((dose) => {
        const correctedBadge = dose.corrected
          ? `<span class="chip chip-warning" title="${escapeHtml(
              dose.corrections?.[dose.corrections.length - 1]?.reason || "Dosis corregida"
            )}">Corregida (${dose.corrections.length})</span>`
          : "";
        const correctBtn = this.isAdminMode
          ? `<button type="button" class="btn-secondary btn-sm" data-correct-dose="${escapeHtml(
              dose.id
            )}">Corregir</button>`
          : "";
        return `
          <tr>
            <td>${escapeHtml(formatDateDisplay(dose.applicationDate))}</td>
            <td>
              <span class="cell-primary">${escapeHtml(dose.patientName)}</span>
              <span class="cell-secondary">Rep. ${escapeHtml(dose.representativeCedula)}</span>
            </td>
            <td>
              <span class="cell-primary">${escapeHtml(dose.vaccineName)}</span>
              ${correctedBadge ? `<span class="cell-secondary">${correctedBadge}</span>` : ""}
            </td>
            <td><span class="chip">${escapeHtml(dose.doseNumber)}</span></td>
            <td>${escapeHtml(dose.batchNumber)}</td>
            <td>${escapeHtml(dose.registeredByName)}</td>
            <td>
              <div class="table-actions">
                <button type="button" class="btn-outline-turquoise btn-sm" data-vac-card="${escapeHtml(
                  dose.patientId
                )}">
                  Tarjeta PDF
                </button>
                ${correctBtn}
              </div>
            </td>
          </tr>
        `;
      })
      .join("");

    tbody.querySelectorAll("[data-vac-card]").forEach((btn) => {
      btn.addEventListener("click", () => this.#openCardPdfModal(btn.dataset.vacCard));
    });

    if (this.isAdminMode && this.onCorrectDoseRequest) {
      tbody.querySelectorAll("[data-correct-dose]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const dose = this.vaccinations.find((v) => v.id === btn.dataset.correctDose);
          if (dose) this.onCorrectDoseRequest(dose);
        });
      });
    }
  }

  #openRepresentativeModal(rep) {
    const form = document.getElementById("rep-form");
    this.#clearFormErrors(form);
    form.reset();

    document.getElementById("rep-id").value = rep?.id || "";
    document.getElementById("rep-cedula").value = rep?.cedula || "";
    document.getElementById("rep-first-name").value = rep?.firstName || "";
    document.getElementById("rep-last-name").value = rep?.lastName || "";
    document.getElementById("rep-phone").value = rep?.phone || "";
    document.getElementById("rep-address").value = rep?.address || "";

    document.getElementById("rep-modal-title").textContent = rep
      ? "Actualizar representante"
      : "Registrar representante";
    document.querySelector("#rep-submit-btn .btn-text").textContent = rep
      ? "Actualizar representante"
      : "Guardar representante";

    this.#openModal("rep-modal");
    document.getElementById("rep-cedula").focus();
  }

  #openPatientModal(patient) {
    const form = document.getElementById("patient-form");
    this.#clearFormErrors(form);
    form.reset();

    if (!this.representatives.length) {
      this.feedback.showBanner(
        "Primero debes registrar al menos un representante antes de registrar un paciente pediátrico.",
        "error"
      );
      this.#switchView("representantes");
      this.#openRepresentativeModal(null);
      return;
    }

    this.#populateRelationSelects();

    document.getElementById("patient-id").value = patient?.id || "";
    document.getElementById("patient-rep-id").value = patient?.representativeId || "";
    document.getElementById("patient-first-name").value = patient?.firstName || "";
    document.getElementById("patient-last-name").value = patient?.lastName || "";
    document.getElementById("patient-birth-date").value = patient?.birthDate || "";
    document.getElementById("patient-gender").value = patient?.gender || "";

    const agePreviewEl = document.getElementById("patient-age-preview");
    if (patient?.birthDate && agePreviewEl) {
      const calc = calculateClientAge(patient.birthDate);
      agePreviewEl.textContent = calc ? calc.label : "";
      agePreviewEl.classList.toggle("invalid", Boolean(calc && !calc.valid));
    } else if (agePreviewEl) {
      agePreviewEl.textContent = "";
      agePreviewEl.classList.remove("invalid");
    }

    document.getElementById("patient-modal-title").textContent = patient
      ? "Editar paciente pediátrico"
      : "Registrar paciente pediátrico";
    document.querySelector("#patient-submit-btn .btn-text").textContent = patient
      ? "Actualizar paciente"
      : "Guardar paciente";

    this.#openModal("patient-modal");
  }

  async #openPatientDetail(patientId) {
    try {
      const record = await this.licenciadoService.getPatientRecord(patientId);
      this.activePatientRecord = record;

      const { patient, representative, vaccinations } = record;
      document.getElementById("detail-patient-name").textContent = `Ficha de ${patient.fullName}`;
      document.getElementById("detail-infante-fullname").textContent = patient.fullName;
      document.getElementById("detail-infante-age").textContent = patient.ageLabel;
      document.getElementById("detail-infante-birth").textContent = formatDateDisplay(
        patient.birthDate
      );
      document.getElementById("detail-infante-gender").textContent =
        patient.gender === "femenino" ? "Femenino" : "Masculino";

      document.getElementById("detail-rep-fullname").textContent =
        representative?.fullName || "—";
      document.getElementById("detail-rep-cedula").textContent =
        representative?.cedula || "—";
      document.getElementById("detail-rep-phone").textContent = representative?.phone || "—";
      document.getElementById("detail-rep-address").textContent =
        representative?.address || "—";

      const tbody = document.getElementById("detail-vaccinations-tbody");
      const colSpan = this.isAdminMode ? 6 : 5;
      if (!vaccinations.length) {
        tbody.innerHTML = `<tr><td colspan="${colSpan}" class="empty-state">Este paciente aún no tiene dosis aplicadas.</td></tr>`;
      } else {
        tbody.innerHTML = vaccinations
          .map((dose) => {
            const correctedBadge = dose.corrected
              ? `<span class="cell-secondary"><span class="chip chip-warning">Corregida (${dose.corrections.length})</span></span>`
              : "";
            const actionCol = this.isAdminMode
              ? `<td><button type="button" class="btn-secondary btn-sm" data-detail-correct-dose="${escapeHtml(
                  dose.id
                )}">Corregir</button></td>`
              : "";
            return `
              <tr>
                <td>${escapeHtml(formatDateDisplay(dose.applicationDate))}</td>
                <td class="cell-primary">${escapeHtml(dose.vaccineName)}${correctedBadge}</td>
                <td><span class="chip">${escapeHtml(dose.doseNumber)}</span></td>
                <td>${escapeHtml(dose.batchNumber)}</td>
                <td>${escapeHtml(dose.registeredByName)}</td>
                ${actionCol}
              </tr>
            `;
          })
          .join("");

        if (this.isAdminMode && this.onCorrectDoseRequest) {
          tbody.querySelectorAll("[data-detail-correct-dose]").forEach((btn) => {
            btn.addEventListener("click", () => {
              const dose = vaccinations.find((v) => v.id === btn.dataset.detailCorrectDose);
              if (dose) {
                this.onCorrectDoseRequest({ ...dose, patientName: patient.fullName });
              }
            });
          });
        }
      }

      document.getElementById("patients-list-panel").hidden = true;
      document.getElementById("patient-detail-panel").hidden = false;
    } catch (error) {
      if (await this.#handleAuthFailure(error)) return;
      this.feedback.showBanner(
        error.message || "No se pudo consultar la ficha del paciente.",
        "error"
      );
    }
  }

  async #openCardPdfModal(patientId) {
    try {
      const record = await this.licenciadoService.getPatientRecord(patientId);
      this.activePdfPatientId = patientId;

      const { patient, representative, vaccinations } = record;
      const emissionText = formatEmissionTimestamp(new Date());

      if (this.clinicInfo) {
        document.getElementById("pdf-clinic-country").textContent =
          this.clinicInfo.countryHeader;
        document.getElementById("pdf-clinic-name").textContent = this.clinicInfo.clinicName;
        document.getElementById("pdf-clinic-sub").textContent = this.clinicInfo.subtitle;
      }

      document.getElementById("pdf-emission-date").textContent = emissionText;
      document.getElementById("pdf-footer-emission").textContent = emissionText;

      document.getElementById("pdf-patient-name").textContent = patient.fullName;
      document.getElementById("pdf-patient-age").textContent = patient.ageLabel;
      document.getElementById("pdf-patient-birth").textContent = formatDateDisplay(
        patient.birthDate
      );
      document.getElementById("pdf-patient-gender").textContent =
        patient.gender === "femenino" ? "Femenino" : "Masculino";

      document.getElementById("pdf-rep-name").textContent = representative?.fullName || "—";
      document.getElementById("pdf-rep-cedula").textContent = representative?.cedula || "—";
      document.getElementById("pdf-rep-phone").textContent = representative?.phone || "—";
      document.getElementById("pdf-rep-address").textContent = representative?.address || "—";

      const tbody = document.getElementById("pdf-vaccinations-tbody");
      if (!vaccinations.length) {
        tbody.innerHTML =
          '<tr><td colspan="4" class="empty-state">Sin dosis aplicadas registradas a la fecha.</td></tr>';
      } else {
        tbody.innerHTML = vaccinations
          .map(
            (dose) => `
              <tr>
                <td class="cell-primary">${escapeHtml(dose.vaccineName)}</td>
                <td>${escapeHtml(dose.doseNumber)}</td>
                <td>${escapeHtml(dose.batchNumber)}</td>
                <td>${escapeHtml(formatDateDisplay(dose.applicationDate))}</td>
              </tr>
            `
          )
          .join("");
      }

      this.#openModal("card-pdf-modal");
    } catch (error) {
      if (await this.#handleAuthFailure(error)) return;
      this.feedback.showBanner(
        error.message || "No se pudo preparar la tarjeta de vacunación.",
        "error"
      );
    }
  }
}
