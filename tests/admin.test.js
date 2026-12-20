import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { JsonUserRepository } from "../src/infrastructure/repositories/JsonUserRepository.js";
import { JsonRepresentativeRepository } from "../src/infrastructure/repositories/JsonRepresentativeRepository.js";
import { JsonPatientRepository } from "../src/infrastructure/repositories/JsonPatientRepository.js";
import { JsonVaccineRepository } from "../src/infrastructure/repositories/JsonVaccineRepository.js";
import { JsonVaccinationRepository } from "../src/infrastructure/repositories/JsonVaccinationRepository.js";
import { JsonAuditLogRepository } from "../src/infrastructure/repositories/JsonAuditLogRepository.js";
import { createContainer } from "../src/main/container.js";
import { createApp } from "../src/main/app.js";

function isoDateYearsAgo(years) {
  const d = new Date();
  d.setFullYear(d.getFullYear() - years);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
}

describe("Módulo de Administrador — Acceso global, usuarios, catálogo, correcciones, auditoría y respaldos", () => {
  let server;
  let baseUrl;
  let tmpDir;
  let adminToken;
  let adminUser;
  let licenciadoToken;

  before(async () => {
    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "vacunikids-admin-"));
    const container = createContainer({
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

    const adminLoginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "administrador", password: "123456" }),
    });
    const adminLoginJson = await adminLoginRes.json();
    adminToken = adminLoginJson.data.token;
    adminUser = adminLoginJson.data.user;

    const licLoginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "demo@vacunikids.com", password: "Vacuni2026" }),
    });
    const licLoginJson = await licLoginRes.json();
    licenciadoToken = licLoginJson.data.token;
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
    await fs.rm(tmpDir, { recursive: true, force: true });
  });

  it("sirve /admin.html y restringe /api/admin/* exclusivamente al administrador", async () => {
    const htmlRes = await fetch(`${baseUrl}/admin.html`);
    assert.equal(htmlRes.status, 200);
    const html = await htmlRes.text();
    assert.ok(html.includes("Módulo de Administrador"));

    for (const route of ["/api/admin/users", "/api/admin/vaccines", "/api/admin/audit-logs", "/api/admin/reports", "/api/admin/backup?format=sql"]) {
      const denied = await fetch(`${baseUrl}${route}`, {
        headers: { Authorization: `Bearer ${licenciadoToken}` },
      });
      assert.equal(denied.status, 403);
    }
  });

  it("gestiona usuarios (crear, editar, desactivar/activar) conservando auditoría e impidiendo auto-desactivación", async () => {
    const headers = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${adminToken}`,
    };

    // Crear usuario licenciado
    const createRes = await fetch(`${baseUrl}/api/admin/users`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        firstName: "Robert",
        lastName: "Chase",
        email: "chase@vacunikids.com",
        role: "licenciado",
        gender: "masculino",
        password: "Password123",
      }),
    });
    assert.equal(createRes.status, 201);
    const created = (await createRes.json()).data.user;
    assert.equal(created.active, true);

    // Editar usuario
    const editRes = await fetch(`${baseUrl}/api/admin/users/${created.id}`, {
      method: "PUT",
      headers,
      body: JSON.stringify({
        firstName: "Robert",
        lastName: "Chase MD",
        email: "chase@vacunikids.com",
        role: "licenciado",
        gender: "masculino",
      }),
    });
    assert.equal(editRes.status, 200);
    assert.equal((await editRes.json()).data.user.lastName, "Chase MD");

    // Desactivar cuenta
    const disableRes = await fetch(`${baseUrl}/api/admin/users/${created.id}/status`, {
      method: "PATCH",
      headers,
      body: JSON.stringify({ active: false }),
    });
    assert.equal(disableRes.status, 200);
    assert.equal((await disableRes.json()).data.user.active, false);

    // Usuario desactivado no puede iniciar sesión
    const blockedLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "chase@vacunikids.com", password: "Password123" }),
    });
    assert.equal(blockedLogin.status, 403);

    // Administrador no puede desactivarse a sí mismo
    const selfDisable = await fetch(`${baseUrl}/api/admin/users/${adminUser.id}/status`, {
      method: "PATCH",
      headers,
      body: JSON.stringify({ active: false }),
    });
    assert.equal(selfDisable.status, 403);

    // Reactivar cuenta
    const enableRes = await fetch(`${baseUrl}/api/admin/users/${created.id}/status`, {
      method: "PATCH",
      headers,
      body: JSON.stringify({ active: true }),
    });
    assert.equal(enableRes.status, 200);
    assert.equal((await enableRes.json()).data.user.active, true);
  });

  it("configura el catálogo de vacunas y lo sincroniza con el módulo clínico", async () => {
    const headers = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${adminToken}`,
    };

    const listRes = await fetch(`${baseUrl}/api/admin/vaccines`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(listRes.status, 200);
    const initialList = (await listRes.json()).data.vaccines;
    assert.ok(initialList.length >= 10);

    // Registrar nueva vacuna
    const createRes = await fetch(`${baseUrl}/api/admin/vaccines`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        name: "Meningococo Conjugada",
        description: "Protección pediátrica contra enfermedad meningocócica.",
        recommendedDoses: 2,
        recommendedAge: "9 y 12 meses",
        active: true,
      }),
    });
    assert.equal(createRes.status, 201);
    const createdVac = (await createRes.json()).data.vaccine;

    // Verificar que aparece en el dashboard clínico
    const dashRes = await fetch(`${baseUrl}/api/licenciado/dashboard`, {
      headers: { Authorization: `Bearer ${licenciadoToken}` },
    });
    const dashJson = await dashRes.json();
    assert.ok(dashJson.data.catalogs.vaccines.includes("Meningococo Conjugada"));

    // Actualizar vacuna
    const updateRes = await fetch(`${baseUrl}/api/admin/vaccines/${createdVac.id}`, {
      method: "PUT",
      headers,
      body: JSON.stringify({
        name: "Meningococo Conjugada",
        description: "Esquema actualizado de protección contra meningococo.",
        recommendedDoses: 3,
        recommendedAge: "9, 12 y 24 meses",
        active: true,
      }),
    });
    assert.equal(updateRes.status, 200);
    assert.equal((await updateRes.json()).data.vaccine.recommendedDoses, 3);
  });

  it("permite corrección de dosis con motivo obligatorio, consulta bitácora, reportes y respaldos SQL/JSON", async () => {
    const adminHeaders = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${adminToken}`,
    };
    const licHeaders = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${licenciadoToken}`,
    };

    // Crear representante, paciente y dosis (como licenciado)
    const repRes = await fetch(`${baseUrl}/api/licenciado/representatives`, {
      method: "POST",
      headers: licHeaders,
      body: JSON.stringify({
        cedula: "V-24111222",
        firstName: "Laura",
        lastName: "Mendoza",
        phone: "0414-3216549",
        address: "Sector Centro, Calle 8",
      }),
    });
    const repId = (await repRes.json()).data.representative.id;

    const patRes = await fetch(`${baseUrl}/api/licenciado/patients`, {
      method: "POST",
      headers: licHeaders,
      body: JSON.stringify({
        representativeId: repId,
        firstName: "Mateo",
        lastName: "Mendoza",
        birthDate: isoDateYearsAgo(3),
        gender: "masculino",
      }),
    });
    const patientId = (await patRes.json()).data.patient.id;

    const doseRes = await fetch(`${baseUrl}/api/licenciado/vaccinations`, {
      method: "POST",
      headers: licHeaders,
      body: JSON.stringify({
        patientId,
        vaccineName: "BCG",
        doseNumber: "Dosis Única",
        batchNumber: "ERR-001",
        applicationDate: isoDateYearsAgo(2),
      }),
    });
    const originalDose = (await doseRes.json()).data.vaccination;

    // Corrección sin motivo debe fallar (400)
    const badCorrection = await fetch(
      `${baseUrl}/api/admin/vaccinations/${originalDose.id}/correct`,
      {
        method: "POST",
        headers: adminHeaders,
        body: JSON.stringify({
          vaccineName: "BCG",
          doseNumber: "Dosis Única",
          batchNumber: "LOTE-BCG-999",
          applicationDate: isoDateYearsAgo(2),
          reason: "",
        }),
      }
    );
    assert.equal(badCorrection.status, 400);

    // Corrección válida como administrador
    const okCorrection = await fetch(
      `${baseUrl}/api/admin/vaccinations/${originalDose.id}/correct`,
      {
        method: "POST",
        headers: adminHeaders,
        body: JSON.stringify({
          vaccineName: "BCG",
          doseNumber: "Dosis Única",
          batchNumber: "LOTE-BCG-999",
          applicationDate: isoDateYearsAgo(2),
          reason: "Error tipográfico al transcribir el número de lote del frasco.",
        }),
      }
    );
    assert.equal(okCorrection.status, 200);
    const correctedJson = await okCorrection.json();
    assert.equal(correctedJson.data.vaccination.batchNumber, "LOTE-BCG-999");
    assert.equal(correctedJson.data.vaccination.corrected, true);
    // El autor original sigue vinculado de forma irrevocable
    assert.equal(
      correctedJson.data.vaccination.registeredByUserId,
      originalDose.registeredByUserId
    );
    assert.equal(correctedJson.data.vaccination.registeredByName, "Gregory House");

    // Bitácora de auditoría contiene CORRECCION_DOSIS con usuario, tabla, ID y timestamp
    const auditRes = await fetch(`${baseUrl}/api/admin/audit-logs?table=vaccinations`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(auditRes.status, 200);
    const logs = (await auditRes.json()).data.auditLogs;
    const correctionLog = logs.find(
      (l) => l.action === "CORRECCION_DOSIS" && l.recordId === originalDose.id
    );
    assert.ok(correctionLog);
    assert.equal(correctionLog.tableName, "vaccinations");
    assert.ok(correctionLog.timestamp);

    // Reportes del sistema
    const reportsRes = await fetch(`${baseUrl}/api/admin/reports`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(reportsRes.status, 200);
    const reportsJson = await reportsRes.json();
    assert.equal(reportsJson.data.summary.correctedVaccinations, 1);
    assert.ok(reportsJson.data.byVaccine.some((item) => item.vaccineName === "BCG"));

    // Exportación CSV
    const csvRes = await fetch(`${baseUrl}/api/admin/reports/vaccinations.csv`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(csvRes.status, 200);
    const csvText = await csvRes.text();
    assert.ok(csvText.includes("LOTE-BCG-999"));

    // Respaldo SQL relacional
    const sqlRes = await fetch(`${baseUrl}/api/admin/backup?format=sql`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(sqlRes.status, 200);
    assert.ok(sqlRes.headers.get("x-backup-checksum-sha256"));
    const sqlText = await sqlRes.text();
    assert.ok(sqlText.includes("CREATE TABLE IF NOT EXISTS vaccinations"));
    assert.ok(sqlText.includes("CREATE TABLE IF NOT EXISTS vaccination_corrections"));
    assert.ok(sqlText.includes("INSERT INTO vaccination_corrections"));
    assert.ok(sqlText.includes("LOTE-BCG-999"));
    assert.ok(sqlText.includes("COMMIT;"));

    // Respaldo JSON integral
    const jsonRes = await fetch(`${baseUrl}/api/admin/backup?format=json`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(jsonRes.status, 200);
    const backupJson = await jsonRes.json();
    assert.equal(backupJson.metadata.system, "VacuniKids");
    assert.ok(backupJson.metadata.checksumSha256);
    assert.ok(backupJson.data.vaccinations.length >= 1);
  });
});
