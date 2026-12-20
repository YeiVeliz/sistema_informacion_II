import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { User } from "../src/domain/entities/User.js";
import { JsonUserRepository } from "../src/infrastructure/repositories/JsonUserRepository.js";
import { JsonRepresentativeRepository } from "../src/infrastructure/repositories/JsonRepresentativeRepository.js";
import { JsonPatientRepository } from "../src/infrastructure/repositories/JsonPatientRepository.js";
import { JsonVaccineRepository } from "../src/infrastructure/repositories/JsonVaccineRepository.js";
import { JsonVaccinationRepository } from "../src/infrastructure/repositories/JsonVaccinationRepository.js";
import { JsonAuditLogRepository } from "../src/infrastructure/repositories/JsonAuditLogRepository.js";
import { createContainer } from "../src/main/container.js";
import { createApp } from "../src/main/app.js";
import { InactivityMonitor } from "../public/js/ui/InactivityMonitor.js";
import { ThemeManager } from "../public/js/ui/ThemeManager.js";

function isoDateYearsAgo(years, extraMonths = 0) {
  const d = new Date();
  d.setFullYear(d.getFullYear() - years);
  d.setMonth(d.getMonth() - extraMonths);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

describe("Módulo de Licenciado — Pruebas integrales de negocio y API HTTP", () => {
  let server;
  let baseUrl;
  let tmpDir;
  let container;
  let licenciadoToken;
  let adminToken;
  let licenciadoUser;

  before(async () => {
    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "vacunikids-licenciado-"));
    container = createContainer({
      userRepository: new JsonUserRepository(path.join(tmpDir, "users.json")),
      representativeRepository: new JsonRepresentativeRepository(
        path.join(tmpDir, "representatives.json")
      ),
      patientRepository: new JsonPatientRepository(path.join(tmpDir, "patients.json")),
      vaccineRepository: new JsonVaccineRepository(path.join(tmpDir, "vaccines.json")),
      vaccinationRepository: new JsonVaccinationRepository(
        path.join(tmpDir, "vaccinations.json")
      ),
      auditLogRepository: new JsonAuditLogRepository(path.join(tmpDir, "audit_logs.json")),
    });

    await container.seedDemoUserIfEmpty();

    const { app } = createApp({ container });
    await new Promise((resolve) => {
      server = app.listen(0, "127.0.0.1", () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });

    // Registrar una licenciada para las pruebas clínicas
    const regRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        firstName: "Allison",
        lastName: "Cameron",
        email: "cameron@vacunikids.com",
        gender: "femenino",
        password: "Password123",
        confirmPassword: "Password123",
        acceptTerms: true,
      }),
    });
    assert.equal(regRes.status, 201);

    const loginLicRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "cameron@vacunikids.com",
        password: "Password123",
      }),
    });
    const loginLicJson = await loginLicRes.json();
    licenciadoToken = loginLicJson.data.token;
    licenciadoUser = loginLicJson.data.user;

    const loginAdminRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "administrador",
        password: "123456",
      }),
    });
    const loginAdminJson = await loginAdminRes.json();
    adminToken = loginAdminJson.data.token;
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
    await fs.rm(tmpDir, { recursive: true, force: true });
  });

  it("instancia correctamente InactivityMonitor sin errores de métodos privados", () => {
    const monitor = new InactivityMonitor({
      timeoutMs: 60000,
      warningMs: 10000,
      onTimeout: () => {},
    });
    assert.equal(monitor.timeoutMs, 60000);
    assert.equal(monitor.expired, false);
  });

  it("alterna y persiste el modo claro (turquesa) y modo oscuro (azul rey) con ThemeManager", () => {
    const mem = new Map();
    const fakeStorage = {
      getItem: (k) => (mem.has(k) ? mem.get(k) : null),
      setItem: (k, v) => mem.set(k, String(v)),
    };
    const fakeRoot = { dataset: {} };

    const manager = new ThemeManager({ storage: fakeStorage, root: fakeRoot });
    assert.equal(manager.init(null), "light");
    assert.equal(fakeRoot.dataset.theme, "light");

    assert.equal(manager.toggle(), "dark");
    assert.equal(fakeRoot.dataset.theme, "dark");
    assert.equal(fakeStorage.getItem("vacunikids_theme"), "dark");

    // Recarga simulada recupera el tema oscuro guardado
    const reloaded = new ThemeManager({ storage: fakeStorage, root: { dataset: {} } });
    assert.equal(reloaded.getSavedTheme(), "dark");
  });

  it("sirve la vista HTML del módulo de licenciado y permite acceso clínico al licenciado y acceso global al administrador", async () => {
    const viewRes = await fetch(`${baseUrl}/licenciado.html`);
    assert.equal(viewRes.status, 200);
    const html = await viewRes.text();
    assert.ok(html.includes("Módulo de Licenciado"));

    const adminAllowed = await fetch(`${baseUrl}/api/licenciado/dashboard`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(adminAllowed.status, 200);

    const licAllowed = await fetch(`${baseUrl}/api/licenciado/dashboard`, {
      headers: { Authorization: `Bearer ${licenciadoToken}` },
    });
    assert.equal(licAllowed.status, 200);

    // El licenciado NO puede acceder a controles administrativos
    const licDeniedAdmin = await fetch(`${baseUrl}/api/admin/users`, {
      headers: { Authorization: `Bearer ${licenciadoToken}` },
    });
    assert.equal(licDeniedAdmin.status, 403);
  });

  it("impide iniciar sesión o usar la API si la cuenta está desactivada", async () => {
    const disabledHash = await container.passwordHasher.hash("Clave123");
    const disabledUser = new User({
      id: "user-desactivado-1",
      firstName: "Eric",
      lastName: "Foreman",
      email: "foreman@vacunikids.com",
      role: "licenciado",
      gender: "masculino",
      active: false,
      passwordHash: disabledHash,
    });
    await container.userRepository.save(disabledUser);

    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "foreman@vacunikids.com",
        password: "Clave123",
      }),
    });
    assert.equal(loginRes.status, 403);

    // Incluso con un token firmado manualmente, el middleware bloquea cuentas desactivadas
    const forgedToken = container.tokenService.sign(
      { sub: disabledUser.id, email: disabledUser.email, role: disabledUser.role },
      { expiresInSeconds: 3600 }
    );
    const meRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${forgedToken}` },
    });
    assert.equal(meRes.status, 403);
  });

  it("gestiona representantes, pacientes pediátricos (0-12 años), vacunación inmutable y tarjeta PDF", async () => {
    const authHeaders = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${licenciadoToken}`,
    };

    // 1. Registrar representante
    const repRes = await fetch(`${baseUrl}/api/licenciado/representatives`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({
        cedula: "v-19888777",
        firstName: "María Elena",
        lastName: "Pérez Gómez",
        phone: "0412-5551234",
        address: "Urbanización Los Laureles, Calle 4",
      }),
    });
    assert.equal(repRes.status, 201);
    const repJson = await repRes.json();
    const repId = repJson.data.representative.id;
    assert.equal(repJson.data.representative.cedula, "V-19888777");

    // 2. Rechazar cédula duplicada
    const dupRepRes = await fetch(`${baseUrl}/api/licenciado/representatives`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({
        cedula: "V-19888777",
        firstName: "Otra",
        lastName: "Persona",
        phone: "0414-0001111",
        address: "Otra dirección válida",
      }),
    });
    assert.equal(dupRepRes.status, 409);

    // 3. Actualizar representante
    const updRepRes = await fetch(`${baseUrl}/api/licenciado/representatives/${repId}`, {
      method: "PUT",
      headers: authHeaders,
      body: JSON.stringify({
        cedula: "V-19888777",
        firstName: "María Elena",
        lastName: "Pérez de Silva",
        phone: "0412-9998877",
        address: "Av. Bolívar, Edif. Turquesa, Piso 2",
      }),
    });
    assert.equal(updRepRes.status, 200);
    const updRepJson = await updRepRes.json();
    assert.equal(updRepJson.data.representative.phone, "0412-9998877");

    // 4. Rechazar paciente mayor de 12 años (13 años)
    const tooOldRes = await fetch(`${baseUrl}/api/licenciado/patients`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({
        representativeId: repId,
        firstName: "Carlos",
        lastName: "Silva",
        birthDate: isoDateYearsAgo(13, 1),
        gender: "masculino",
      }),
    });
    assert.equal(tooOldRes.status, 400);

    // 5. Registrar paciente pediátrico válido (4 años)
    const validBirth = isoDateYearsAgo(4, 2);
    const patRes = await fetch(`${baseUrl}/api/licenciado/patients`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({
        representativeId: repId,
        firstName: "Sofía",
        lastName: "Silva Pérez",
        birthDate: validBirth,
        gender: "femenino",
      }),
    });
    assert.equal(patRes.status, 201);
    const patJson = await patRes.json();
    const patientId = patJson.data.patient.id;
    assert.equal(patJson.data.patient.ageYears, 4);

    // 6. Buscar paciente por cédula del representante y por nombre
    const searchByCedula = await fetch(
      `${baseUrl}/api/licenciado/patients?q=${encodeURIComponent("19888777")}`,
      { headers: { Authorization: `Bearer ${licenciadoToken}` } }
    );
    const searchByCedulaJson = await searchByCedula.json();
    assert.equal(searchByCedulaJson.data.patients.length, 1);
    assert.equal(searchByCedulaJson.data.patients[0].id, patientId);

    // 7. Editar paciente
    const updPatRes = await fetch(`${baseUrl}/api/licenciado/patients/${patientId}`, {
      method: "PUT",
      headers: authHeaders,
      body: JSON.stringify({
        representativeId: repId,
        firstName: "Sofía Valentina",
        lastName: "Silva Pérez",
        birthDate: validBirth,
        gender: "femenino",
      }),
    });
    assert.equal(updPatRes.status, 200);

    // 8. Registrar dos dosis en orden desordenado para validar orden cronológico y vinculación automática
    const dateLater = isoDateYearsAgo(1, 0);
    const dateEarlier = isoDateYearsAgo(3, 0);

    const dose1Res = await fetch(`${baseUrl}/api/licenciado/vaccinations`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({
        patientId,
        vaccineName: "SRP (Trivalente Viral)",
        doseNumber: "1er Refuerzo",
        batchNumber: "lote-srp-90",
        applicationDate: dateLater,
        registeredByUserId: "usuario-falso-ignorado",
      }),
    });
    assert.equal(dose1Res.status, 201);
    const dose1Json = await dose1Res.json();
    assert.equal(dose1Json.data.vaccination.registeredByUserId, licenciadoUser.id);
    assert.equal(dose1Json.data.vaccination.registeredByName, "Allison Cameron");
    assert.equal(dose1Json.data.vaccination.batchNumber, "LOTE-SRP-90");

    const dose2Res = await fetch(`${baseUrl}/api/licenciado/vaccinations`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({
        patientId,
        vaccineName: "Pentavalente (DTP-HB-Hib)",
        doseNumber: "1ra Dosis",
        batchNumber: "LOTE-PENTA-01",
        applicationDate: dateEarlier,
      }),
    });
    assert.equal(dose2Res.status, 201);

    // 9. Consultar ficha individual y verificar orden cronológico ascendente
    const recordRes = await fetch(`${baseUrl}/api/licenciado/patients/${patientId}`, {
      headers: { Authorization: `Bearer ${licenciadoToken}` },
    });
    assert.equal(recordRes.status, 200);
    const recordJson = await recordRes.json();
    assert.equal(recordJson.data.vaccinations.length, 2);
    assert.equal(recordJson.data.vaccinations[0].applicationDate, dateEarlier);
    assert.equal(recordJson.data.vaccinations[1].applicationDate, dateLater);

    // 10. Confirmar que NO existe eliminación de dosis (inmutabilidad)
    const deleteAttempt = await fetch(
      `${baseUrl}/api/licenciado/vaccinations/${dose1Json.data.vaccination.id}`,
      {
        method: "DELETE",
        headers: { Authorization: `Bearer ${licenciadoToken}` },
      }
    );
    assert.equal(deleteAttempt.status, 404);

    // 11. Generar tarjeta de vacunación en PDF y verificar contenido estructural
    const pdfRes = await fetch(
      `${baseUrl}/api/licenciado/patients/${patientId}/vaccination-card.pdf?download=1`,
      { headers: { Authorization: `Bearer ${licenciadoToken}` } }
    );
    assert.equal(pdfRes.status, 200);
    assert.equal(pdfRes.headers.get("content-type"), "application/pdf");
    const pdfBytes = Buffer.from(await pdfRes.arrayBuffer());
    const pdfAscii = pdfBytes.toString("latin1");
    assert.ok(pdfAscii.startsWith("%PDF-1.4"));
    assert.ok(pdfAscii.includes("AMBULATORIO URBANO VACUNIKIDS"));
    assert.ok(pdfAscii.includes("LOTE-PENTA-01"));
    assert.ok(pdfAscii.includes("LOTE-SRP-90"));
    assert.ok(pdfAscii.includes("%%EOF"));
  });
});
