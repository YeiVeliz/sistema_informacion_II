import { API_CONFIG } from "../config/apiConfig.js";

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatDateTime(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const pad = (n) => String(n).padStart(2, "0");
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function getTodayIso() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
    now.getDate()
  ).padStart(2, "0")}`;
}

function triggerBlobDownload(blob, filename) {
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}

/**
 * Controlador de las vistas exclusivas del Módulo de Administrador (SRP + DIP):
 * Gestión de usuarios, catálogo de vacunas, corrección de dosis, bitácora de auditoría,
 * reportes estadísticos y respaldos SQL/JSON.
 */
export class AdminPanelController {
  constructor({ authService, adminService, feedback, clinicalController }) {
    this.authService = authService;
    this.adminService = adminService;
    this.feedback = feedback;
    this.clinicalController = clinicalController;

    this.currentUser = null;
    this.users = [];
    this.vaccines = [];
    this.auditLogs = [];
  }

  async init(currentUser) {
    this.currentUser = currentUser;
    this.#bindAdminActions();
    this.#bindAdminForms();
    this.#bindAdminFilters();

    const dateInput = document.getElementById("correction-application-date");
    if (dateInput) dateInput.max = getTodayIso();

    await this.refreshAdminData();
  }

  async refreshAdminData() {
    await Promise.all([
      this.#loadUsers(),
      this.#loadVaccines(),
      this.#loadAuditLogs(),
      this.#loadReports(),
    ]);
  }

  async #handleAuthFailure(error) {
    if (error?.status === 401 || error?.status === 403) {
      await this.authService.logout();
      const reason = error.status === 403 ? "deactivated" : "expired";
      window.location.replace(`${API_CONFIG.pages.login}?reason=${reason}`);
      return true;
    }
    return false;
  }

  #bindAdminActions() {
    document.getElementById("open-user-modal-btn")?.addEventListener("click", () => {
      this.#openUserModal(null);
    });

    document.getElementById("open-vaccine-modal-btn")?.addEventListener("click", () => {
      this.#openVaccineModal(null);
    });

    document.getElementById("refresh-audit-btn")?.addEventListener("click", () => {
      this.#loadAuditLogs();
    });

    // Al entrar a auditoría o reportes, refrescamos para reflejar acciones clínicas recientes
    document.querySelectorAll('[data-nav="auditoria"]').forEach((btn) => {
      btn.addEventListener("click", () => this.#loadAuditLogs());
    });
    document.querySelectorAll('[data-nav="reportes"]').forEach((btn) => {
      btn.addEventListener("click", () => this.#loadReports());
    });
    document.querySelectorAll('[data-nav="usuarios"]').forEach((btn) => {
      btn.addEventListener("click", () => this.#loadUsers());
    });
    document.querySelectorAll('[data-nav="catalogo"]').forEach((btn) => {
      btn.addEventListener("click", () => this.#loadVaccines());
    });

    // Respaldo SQL relacional
    document.getElementById("download-backup-sql-btn")?.addEventListener("click", async (e) => {
      const btn = e.currentTarget;
      btn.disabled = true;
      try {
        const { blob, filename } = await this.adminService.downloadBackup("sql");
        triggerBlobDownload(blob, filename);
        this.feedback.showBanner(`Respaldo SQL relacional generado: ${filename}`, "success");
        await Promise.all([this.#loadReports(), this.#loadAuditLogs()]);
      } catch (error) {
        if (await this.#handleAuthFailure(error)) return;
        this.feedback.showBanner(error.message || "Error al generar respaldo SQL.", "error");
      } finally {
        btn.disabled = false;
      }
    });

    // Respaldo JSON integral
    document.getElementById("download-backup-json-btn")?.addEventListener("click", async (e) => {
      const btn = e.currentTarget;
      btn.disabled = true;
      try {
        const { blob, filename } = await this.adminService.downloadBackup("json");
        triggerBlobDownload(blob, filename);
        this.feedback.showBanner(`Respaldo integral JSON generado: ${filename}`, "success");
        await Promise.all([this.#loadReports(), this.#loadAuditLogs()]);
      } catch (error) {
        if (await this.#handleAuthFailure(error)) return;
        this.feedback.showBanner(error.message || "Error al generar respaldo JSON.", "error");
      } finally {
        btn.disabled = false;
      }
    });

    // Reporte CSV
    document.getElementById("download-report-csv-btn")?.addEventListener("click", async (e) => {
      const btn = e.currentTarget;
      btn.disabled = true;
      try {
        const { blob, filename } = await this.adminService.downloadVaccinationsCsv();
        triggerBlobDownload(blob, filename);
        this.feedback.showBanner(`Reporte CSV exportado: ${filename}`, "success");
        await this.#loadAuditLogs();
      } catch (error) {
        if (await this.#handleAuthFailure(error)) return;
        this.feedback.showBanner(error.message || "Error al exportar reporte CSV.", "error");
      } finally {
        btn.disabled = false;
      }
    });
  }

  #bindAdminFilters() {
    let userTimer = null;
    document.getElementById("user-search-input")?.addEventListener("input", () => {
      window.clearTimeout(userTimer);
      userTimer = window.setTimeout(() => this.#loadUsers(), 220);
    });
    document.getElementById("user-role-filter")?.addEventListener("change", () => {
      this.#loadUsers();
    });
    document.getElementById("user-status-filter")?.addEventListener("change", () => {
      this.#loadUsers();
    });

    let vacTimer = null;
    document.getElementById("vaccine-search-input")?.addEventListener("input", () => {
      window.clearTimeout(vacTimer);
      vacTimer = window.setTimeout(() => this.#loadVaccines(), 220);
    });

    let auditTimer = null;
    document.getElementById("audit-search-input")?.addEventListener("input", () => {
      window.clearTimeout(auditTimer);
      auditTimer = window.setTimeout(() => this.#loadAuditLogs(), 220);
    });
    document.getElementById("audit-table-filter")?.addEventListener("change", () => {
      this.#loadAuditLogs();
    });
  }

  #bindAdminForms() {
    // --- Formulario de Usuarios ---
    const userForm = document.getElementById("admin-user-form");
    userForm?.addEventListener("submit", async (event) => {
      event.preventDefault();
      this.#clearErrors(userForm);

      const id = document.getElementById("admin-user-id").value.trim();
      const passwordVal = document.getElementById("admin-user-password").value;
      const payload = {
        firstName: document.getElementById("admin-user-first-name").value.trim(),
        lastName: document.getElementById("admin-user-last-name").value.trim(),
        email: document.getElementById("admin-user-email").value.trim(),
        role: document.getElementById("admin-user-role").value,
        gender: document.getElementById("admin-user-gender").value,
        ...(passwordVal ? { password: passwordVal } : {}),
      };

      const btn = document.getElementById("admin-user-submit-btn");
      this.feedback.setLoading(btn, true, {
        idleText: id ? "Actualizar usuario" : "Guardar usuario",
        loadingText: "Guardando...",
      });

      try {
        const res = id
          ? await this.adminService.updateUser(id, payload)
          : await this.adminService.createUser({ ...payload, password: passwordVal });

        document.getElementById("user-modal").hidden = true;
        this.feedback.showBanner(res.message, "success");
        await Promise.all([this.#loadUsers(), this.#loadAuditLogs(), this.#loadReports()]);
      } catch (error) {
        if (await this.#handleAuthFailure(error)) return;
        this.#applyFieldErrors(error.details, {
          firstName: ["admin-user-first-name", "admin-user-first-name-error"],
          lastName: ["admin-user-last-name", "admin-user-last-name-error"],
          email: ["admin-user-email", "admin-user-email-error"],
          role: ["admin-user-role", "admin-user-role-error"],
          gender: ["admin-user-gender", "admin-user-gender-error"],
          password: ["admin-user-password", "admin-user-password-error"],
        });
        this.feedback.showBanner(error.message || "No se pudo guardar el usuario.", "error");
      } finally {
        this.feedback.setLoading(btn, false, {
          idleText: id ? "Actualizar usuario" : "Guardar usuario",
          loadingText: "Guardando...",
        });
      }
    });

    // --- Formulario de Catálogo de Vacunas ---
    const vaccineForm = document.getElementById("admin-vaccine-form");
    vaccineForm?.addEventListener("submit", async (event) => {
      event.preventDefault();
      this.#clearErrors(vaccineForm);

      const id = document.getElementById("admin-vaccine-id").value.trim();
      const payload = {
        name: document.getElementById("admin-vaccine-name").value.trim(),
        description: document.getElementById("admin-vaccine-description").value.trim(),
        recommendedDoses: Number(document.getElementById("admin-vaccine-doses").value),
        recommendedAge: document.getElementById("admin-vaccine-age").value.trim(),
        active: document.getElementById("admin-vaccine-active").checked,
      };

      const btn = document.getElementById("admin-vaccine-submit-btn");
      this.feedback.setLoading(btn, true, {
        idleText: id ? "Actualizar vacuna" : "Guardar vacuna",
        loadingText: "Guardando...",
      });

      try {
        const res = id
          ? await this.adminService.updateVaccine(id, payload)
          : await this.adminService.createVaccine(payload);

        document.getElementById("vaccine-modal").hidden = true;
        this.feedback.showBanner(res.message, "success");
        await Promise.all([
          this.#loadVaccines(),
          this.#loadAuditLogs(),
          this.#loadReports(),
          this.clinicalController.refreshClinicalData(),
        ]);
      } catch (error) {
        if (await this.#handleAuthFailure(error)) return;
        this.#applyFieldErrors(error.details, {
          name: ["admin-vaccine-name", "admin-vaccine-name-error"],
          description: ["admin-vaccine-description", "admin-vaccine-description-error"],
          recommendedDoses: ["admin-vaccine-doses", "admin-vaccine-doses-error"],
          recommendedAge: ["admin-vaccine-age", "admin-vaccine-age-error"],
        });
        this.feedback.showBanner(error.message || "No se pudo guardar la vacuna.", "error");
      } finally {
        this.feedback.setLoading(btn, false, {
          idleText: id ? "Actualizar vacuna" : "Guardar vacuna",
          loadingText: "Guardando...",
        });
      }
    });

    // --- Formulario de Corrección de Dosis ---
    const correctionForm = document.getElementById("dose-correction-form");
    correctionForm?.addEventListener("submit", async (event) => {
      event.preventDefault();
      this.#clearErrors(correctionForm);

      const doseId = document.getElementById("correction-dose-id").value.trim();
      const payload = {
        vaccineName: document.getElementById("correction-vaccine-name").value,
        doseNumber: document.getElementById("correction-dose-number").value,
        batchNumber: document.getElementById("correction-batch-number").value.trim(),
        applicationDate: document.getElementById("correction-application-date").value,
        reason: document.getElementById("correction-reason").value.trim(),
      };

      const btn = document.getElementById("correction-submit-btn");
      this.feedback.setLoading(btn, true, {
        idleText: "Guardar corrección",
        loadingText: "Guardando...",
      });

      try {
        const res = await this.adminService.correctVaccination(doseId, payload);
        document.getElementById("dose-correction-modal").hidden = true;
        this.feedback.showBanner(res.message, "success");
        await Promise.all([
          this.clinicalController.refreshClinicalData(),
          this.#loadAuditLogs(),
          this.#loadReports(),
        ]);
      } catch (error) {
        if (await this.#handleAuthFailure(error)) return;
        this.#applyFieldErrors(error.details, {
          vaccineName: ["correction-vaccine-name", "correction-vaccine-error"],
          doseNumber: ["correction-dose-number", "correction-dose-error"],
          batchNumber: ["correction-batch-number", "correction-batch-error"],
          applicationDate: ["correction-application-date", "correction-date-error"],
          reason: ["correction-reason", "correction-reason-error"],
        });
        this.feedback.showBanner(error.message || "No se pudo aplicar la corrección.", "error");
      } finally {
        this.feedback.setLoading(btn, false, {
          idleText: "Guardar corrección",
          loadingText: "Guardando...",
        });
      }
    });
  }

  openDoseCorrectionModal(dose) {
    const form = document.getElementById("dose-correction-form");
    this.#clearErrors(form);
    form.reset();

    const vaccineSelect = document.getElementById("correction-vaccine-name");
    const doseSelect = document.getElementById("correction-dose-number");

    const vaccineOptions = new Set([
      ...(this.clinicalController.catalogs?.vaccines || []),
      ...this.vaccines.map((v) => v.name),
      dose.vaccineName,
    ]);
    vaccineSelect.innerHTML = "";
    vaccineOptions.forEach((name) => {
      const opt = document.createElement("option");
      opt.value = name;
      opt.textContent = name;
      vaccineSelect.appendChild(opt);
    });

    const doseOptions = new Set([
      ...(this.clinicalController.catalogs?.doses || []),
      dose.doseNumber,
    ]);
    doseSelect.innerHTML = "";
    doseOptions.forEach((d) => {
      const opt = document.createElement("option");
      opt.value = d;
      opt.textContent = d;
      doseSelect.appendChild(opt);
    });

    document.getElementById("correction-dose-id").value = dose.id;
    vaccineSelect.value = dose.vaccineName;
    doseSelect.value = dose.doseNumber;
    document.getElementById("correction-batch-number").value = dose.batchNumber;
    document.getElementById("correction-application-date").value = dose.applicationDate;

    const metaEl = document.getElementById("correction-dose-meta");
    if (metaEl) {
      metaEl.textContent = `Paciente: ${dose.patientName || "—"} · Registrado originalmente por: ${
        dose.registeredByName || "—"
      } (el autor original se preserva).`;
    }

    const historyBox = document.getElementById("correction-history-box");
    if (historyBox) {
      if (Array.isArray(dose.corrections) && dose.corrections.length > 0) {
        const items = dose.corrections
          .map(
            (c) =>
              `<li><strong>${escapeHtml(formatDateTime(c.correctedAt))}</strong> (${escapeHtml(
                c.correctedByName
              )}): ${escapeHtml(c.reason)}</li>`
          )
          .join("");
        historyBox.innerHTML = `<strong>Correcciones previas (${dose.corrections.length}):</strong><ul>${items}</ul>`;
        historyBox.hidden = false;
      } else {
        historyBox.hidden = true;
        historyBox.innerHTML = "";
      }
    }

    document.getElementById("dose-correction-modal").hidden = false;
    document.getElementById("correction-reason").focus();
  }

  #openUserModal(user) {
    const form = document.getElementById("admin-user-form");
    this.#clearErrors(form);
    form.reset();

    document.getElementById("admin-user-id").value = user?.id || "";
    document.getElementById("admin-user-first-name").value = user?.firstName || "";
    document.getElementById("admin-user-last-name").value = user?.lastName || "";
    document.getElementById("admin-user-email").value = user?.email || "";
    document.getElementById("admin-user-role").value =
      user?.role === "administrador" ? "administrador" : "licenciado";
    document.getElementById("admin-user-gender").value =
      user?.gender === "femenino" ? "femenino" : "masculino";

    const passLabel = document.getElementById("admin-user-password-label");
    const passInput = document.getElementById("admin-user-password");
    if (user) {
      passLabel.textContent = "Nueva contraseña (opcional)";
      passInput.placeholder = "Dejar vacío para conservar la actual";
    } else {
      passLabel.textContent = "Contraseña";
      passInput.placeholder = "Mínimo 6 caracteres";
    }

    document.getElementById("user-modal-title").textContent = user
      ? "Editar usuario"
      : "Registrar usuario";
    document.querySelector("#admin-user-submit-btn .btn-text").textContent = user
      ? "Actualizar usuario"
      : "Guardar usuario";

    document.getElementById("user-modal").hidden = false;
    document.getElementById("admin-user-first-name").focus();
  }

  #openVaccineModal(vaccine) {
    const form = document.getElementById("admin-vaccine-form");
    this.#clearErrors(form);
    form.reset();

    document.getElementById("admin-vaccine-id").value = vaccine?.id || "";
    document.getElementById("admin-vaccine-name").value = vaccine?.name || "";
    document.getElementById("admin-vaccine-description").value = vaccine?.description || "";
    document.getElementById("admin-vaccine-doses").value = vaccine?.recommendedDoses || 1;
    document.getElementById("admin-vaccine-age").value = vaccine?.recommendedAge || "";
    document.getElementById("admin-vaccine-active").checked =
      vaccine ? vaccine.active !== false : true;

    document.getElementById("vaccine-modal-title").textContent = vaccine
      ? "Editar vacuna del catálogo"
      : "Registrar vacuna";
    document.querySelector("#admin-vaccine-submit-btn .btn-text").textContent = vaccine
      ? "Actualizar vacuna"
      : "Guardar vacuna";

    document.getElementById("vaccine-modal").hidden = false;
    document.getElementById("admin-vaccine-name").focus();
  }

  async #loadUsers() {
    try {
      const query = document.getElementById("user-search-input")?.value || "";
      const role = document.getElementById("user-role-filter")?.value || "";
      const status = document.getElementById("user-status-filter")?.value || "";
      this.users = await this.adminService.listUsers({ query, role, status });
      this.#renderUsersTable();
    } catch (error) {
      await this.#handleAuthFailure(error);
    }
  }

  async #loadVaccines() {
    try {
      const query = document.getElementById("vaccine-search-input")?.value || "";
      this.vaccines = await this.adminService.listVaccines(query);
      this.#renderVaccinesTable();
    } catch (error) {
      await this.#handleAuthFailure(error);
    }
  }

  async #loadAuditLogs() {
    try {
      const table = document.getElementById("audit-table-filter")?.value || "";
      const query = document.getElementById("audit-search-input")?.value || "";
      this.auditLogs = await this.adminService.listAuditLogs({ table, query });
      this.#renderAuditTable();
    } catch (error) {
      await this.#handleAuthFailure(error);
    }
  }

  async #loadReports() {
    try {
      const report = await this.adminService.getReports();
      this.#renderReports(report);
    } catch (error) {
      await this.#handleAuthFailure(error);
    }
  }

  #renderUsersTable() {
    const tbody = document.getElementById("admin-users-tbody");
    if (!tbody) return;
    if (!this.users.length) {
      tbody.innerHTML =
        '<tr><td colspan="5" class="empty-state">No se encontraron usuarios.</td></tr>';
      return;
    }

    tbody.innerHTML = this.users
      .map((u) => {
        const isSelf = this.currentUser && u.id === this.currentUser.id;
        const roleChip =
          u.role === "administrador"
            ? '<span class="chip chip-admin">Administrador</span>'
            : `<span class="chip">${u.gender === "femenino" ? "Licenciada" : "Licenciado"}</span>`;
        const statusChip = u.active
          ? '<span class="chip chip-active">Activa</span>'
          : '<span class="chip chip-inactive">Desactivada</span>';
        const toggleBtn = isSelf
          ? '<span class="cell-secondary">Sesión actual</span>'
          : u.active
            ? `<button type="button" class="btn-danger-outline" data-toggle-user="${escapeHtml(
                u.id
              )}" data-next-active="false">Desactivar</button>`
            : `<button type="button" class="btn-outline-turquoise btn-sm" data-toggle-user="${escapeHtml(
                u.id
              )}" data-next-active="true">Activar</button>`;

        return `
          <tr>
            <td class="cell-primary">${escapeHtml(u.fullName)}</td>
            <td>${escapeHtml(u.email)}</td>
            <td>${roleChip}</td>
            <td>${statusChip}</td>
            <td>
              <div class="table-actions">
                <button type="button" class="btn-outline-turquoise btn-sm" data-edit-user="${escapeHtml(
                  u.id
                )}">Editar</button>
                ${toggleBtn}
              </div>
            </td>
          </tr>
        `;
      })
      .join("");

    tbody.querySelectorAll("[data-edit-user]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const user = this.users.find((u) => u.id === btn.dataset.editUser);
        if (user) this.#openUserModal(user);
      });
    });

    tbody.querySelectorAll("[data-toggle-user]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.dataset.toggleUser;
        const nextActive = btn.dataset.nextActive === "true";
        btn.disabled = true;
        try {
          const res = await this.adminService.setUserStatus(id, nextActive);
          this.feedback.showBanner(res.message, "success");
          await Promise.all([this.#loadUsers(), this.#loadAuditLogs(), this.#loadReports()]);
        } catch (error) {
          if (await this.#handleAuthFailure(error)) return;
          this.feedback.showBanner(error.message || "Error al cambiar estado.", "error");
          btn.disabled = false;
        }
      });
    });
  }

  #renderVaccinesTable() {
    const tbody = document.getElementById("admin-vaccines-tbody");
    if (!tbody) return;
    if (!this.vaccines.length) {
      tbody.innerHTML =
        '<tr><td colspan="6" class="empty-state">No se encontraron vacunas en el catálogo.</td></tr>';
      return;
    }

    tbody.innerHTML = this.vaccines
      .map(
        (v) => `
          <tr>
            <td class="cell-primary">${escapeHtml(v.name)}</td>
            <td class="audit-details-cell">${escapeHtml(v.description)}</td>
            <td><span class="chip">${v.recommendedDoses} ${
              v.recommendedDoses === 1 ? "dosis" : "dosis"
            }</span></td>
            <td>${escapeHtml(v.recommendedAge)}</td>
            <td>${
              v.active
                ? '<span class="chip chip-active">Activa</span>'
                : '<span class="chip chip-inactive">Inactiva</span>'
            }</td>
            <td>
              <button type="button" class="btn-outline-turquoise btn-sm" data-edit-vaccine="${escapeHtml(
                v.id
              )}">Editar</button>
            </td>
          </tr>
        `
      )
      .join("");

    tbody.querySelectorAll("[data-edit-vaccine]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const vaccine = this.vaccines.find((v) => v.id === btn.dataset.editVaccine);
        if (vaccine) this.#openVaccineModal(vaccine);
      });
    });
  }

  #renderAuditTable() {
    const tbody = document.getElementById("admin-audit-tbody");
    if (!tbody) return;
    if (!this.auditLogs.length) {
      tbody.innerHTML =
        '<tr><td colspan="6" class="empty-state">No se encontraron registros en la bitácora.</td></tr>';
      return;
    }

    tbody.innerHTML = this.auditLogs
      .map(
        (log) => `
          <tr>
            <td>${escapeHtml(formatDateTime(log.timestamp))}</td>
            <td>
              <span class="cell-primary">${escapeHtml(log.userName)}</span>
              <span class="cell-secondary">${escapeHtml(log.userEmail || log.userRole || "—")}</span>
            </td>
            <td><span class="chip">${escapeHtml(log.action)}</span></td>
            <td><span class="chip chip-neutral">${escapeHtml(log.tableName)}</span></td>
            <td><code class="record-id-code" title="${escapeHtml(log.recordId)}">${escapeHtml(
              log.recordId
            )}</code></td>
            <td class="audit-details-cell">${escapeHtml(log.details || "—")}</td>
          </tr>
        `
      )
      .join("");
  }

  #renderReports(report) {
    const { summary, byVaccine, byAgeGroup, byProfessional, recentBackups } = report;

    document.getElementById("rep-kpi-users").textContent = String(summary.usersTotal);
    document.getElementById(
      "rep-kpi-users-sub"
    ).textContent = `${summary.activeUsers} activos · ${summary.inactiveUsers} desactivados`;

    document.getElementById("rep-kpi-vaccines").textContent = String(summary.activeVaccines);
    document.getElementById(
      "rep-kpi-vaccines-sub"
    ).textContent = `De ${summary.vaccinesTotal} configuradas en catálogo`;

    document.getElementById("rep-kpi-corrections").textContent = String(
      summary.correctedVaccinations
    );
    document.getElementById(
      "rep-kpi-audit-sub"
    ).textContent = `Dosis corregidas · ${summary.auditLogsCount} eventos en bitácora`;

    const lastBackupChip = document.getElementById("last-backup-chip");
    if (lastBackupChip) {
      lastBackupChip.textContent = summary.lastBackupAt
        ? `Último respaldo: ${formatDateTime(summary.lastBackupAt)}`
        : "Último respaldo: sin registros";
    }

    this.#renderBarList(
      document.getElementById("report-by-vaccine"),
      byVaccine.map((i) => ({ label: i.vaccineName, count: i.count })),
      "Aún no hay dosis aplicadas para graficar."
    );

    this.#renderBarList(
      document.getElementById("report-by-age"),
      byAgeGroup,
      "Aún no hay pacientes registrados."
    );

    this.#renderBarList(
      document.getElementById("report-by-professional"),
      byProfessional.map((i) => ({ label: i.professionalName, count: i.count })),
      "Aún no hay actividad registrada por profesionales."
    );

    const backupsTbody = document.getElementById("recent-backups-tbody");
    if (backupsTbody) {
      if (!recentBackups.length) {
        backupsTbody.innerHTML =
          '<tr><td colspan="3" class="empty-state">Aún no se han ejecutado respaldos.</td></tr>';
      } else {
        backupsTbody.innerHTML = recentBackups
          .map(
            (b) => `
              <tr>
                <td>${escapeHtml(formatDateTime(b.timestamp))}</td>
                <td class="cell-primary">${escapeHtml(b.userName)}</td>
                <td><code class="record-id-code" title="${escapeHtml(b.recordId)}">${escapeHtml(
                  b.recordId
                )}</code></td>
              </tr>
            `
          )
          .join("");
      }
    }
  }

  #renderBarList(container, items, emptyText) {
    if (!container) return;
    const total = items.reduce((sum, item) => sum + item.count, 0);
    if (!items.length || total === 0) {
      container.innerHTML = `<p class="empty-state">${escapeHtml(emptyText)}</p>`;
      return;
    }

    const max = Math.max(...items.map((i) => i.count), 1);
    container.innerHTML = items
      .map((item) => {
        const pct = Math.round((item.count / max) * 100);
        return `
          <div class="report-bar-row">
            <div class="report-bar-meta">
              <span>${escapeHtml(item.label)}</span>
              <span>${item.count}</span>
            </div>
            <div class="report-bar-track">
              <div class="report-bar-fill" style="width: ${pct}%"></div>
            </div>
          </div>
        `;
      })
      .join("");
  }

  #clearErrors(formEl) {
    formEl.querySelectorAll(".field-group.has-error").forEach((g) => {
      g.classList.remove("has-error");
    });
    formEl.querySelectorAll(".field-error").forEach((el) => {
      el.textContent = "";
    });
  }

  #applyFieldErrors(details, map) {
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
}
