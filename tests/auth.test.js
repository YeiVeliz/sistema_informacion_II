import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { UserRepository } from "../src/domain/interfaces/UserRepository.js";
import { JsonUserRepository } from "../src/infrastructure/repositories/JsonUserRepository.js";
import { JsonVaccineRepository } from "../src/infrastructure/repositories/JsonVaccineRepository.js";
import { JsonAuditLogRepository } from "../src/infrastructure/repositories/JsonAuditLogRepository.js";
import { createContainer } from "../src/main/container.js";
import { createApp } from "../src/main/app.js";
import { GreetingFormatter } from "../public/js/ui/GreetingFormatter.js";

/**
 * Repositorio en memoria para probar casos de uso sin disco (demuestra LSP + DIP).
 */
class InMemoryUserRepository extends UserRepository {
  constructor() {
    super();
    this.items = new Map();
  }

  async findByEmail(email) {
    const normalized = email.trim().toLowerCase();
    for (const user of this.items.values()) {
      if (user.email === normalized) return user;
    }
    return null;
  }

  async findById(id) {
    return this.items.get(id) ?? null;
  }

  async count() {
    return this.items.size;
  }

  async save(user) {
    this.items.set(user.id, user);
    return user;
  }
}

class InMemoryAuditLogRepository {
  constructor() {
    this.logs = [];
  }
  async findAll() {
    return this.logs;
  }
  async append(entry) {
    this.logs.push(entry);
    return entry;
  }
}

describe("Casos de uso de Autenticación (Pruebas unitarias con DIP/LSP)", () => {
  it("permite registrar un licenciado con género, iniciar sesión y obtener su perfil", async () => {
    const container = createContainer({
      userRepository: new InMemoryUserRepository(),
      auditLogRepository: new InMemoryAuditLogRepository(),
    });

    const registered = await container.registerUserUseCase.execute({
      firstName: "Allison",
      lastName: "Cameron",
      email: "allison@vacunikids.com",
      gender: "femenino",
      password: "Password123",
      confirmPassword: "Password123",
      acceptTerms: true,
    });

    assert.equal(registered.user.email, "allison@vacunikids.com");
    assert.equal(registered.user.fullName, "Allison Cameron");
    assert.equal(registered.user.role, "licenciado");
    assert.equal(registered.user.gender, "femenino");
    assert.equal(registered.user.passwordHash, undefined);

    const loginResult = await container.loginUserUseCase.execute({
      email: "ALLISON@VACUNIKIDS.COM",
      password: "Password123",
      remember: true,
    });

    assert.ok(loginResult.token);
    assert.equal(loginResult.user.id, registered.user.id);
    assert.equal(loginResult.user.role, "licenciado");
    assert.equal(loginResult.user.gender, "femenino");

    const claims = container.tokenService.verify(loginResult.token);
    assert.equal(claims.sub, registered.user.id);

    const profile = await container.getCurrentUserUseCase.execute(claims.sub);
    assert.equal(profile.user.email, "allison@vacunikids.com");
    assert.equal(profile.user.gender, "femenino");
  });

  it("genera el saludo correcto según rol y género (hombre, mujer y administrador)", () => {
    assert.equal(
      GreetingFormatter.formatWelcomeMessage({
        role: "administrador",
        fullName: "Administrador",
        gender: "masculino",
      }),
      "Bienvenido administrador"
    );

    assert.equal(
      GreetingFormatter.formatWelcomeMessage({
        role: "licenciado",
        fullName: "Gregory House",
        gender: "masculino",
      }),
      "Bienvenido licenciado, Gregory House"
    );

    assert.equal(
      GreetingFormatter.formatWelcomeMessage({
        role: "licenciado",
        fullName: "Allison Cameron",
        gender: "femenino",
      }),
      "Bienvenida licenciada, Allison Cameron"
    );

    assert.equal(
      GreetingFormatter.formatRoleLabel({ role: "licenciado", gender: "femenino" }),
      "Licenciada"
    );
    assert.equal(
      GreetingFormatter.formatRoleLabel({ role: "licenciado", gender: "masculino" }),
      "Licenciado"
    );
  });

  it("permite iniciar sesión al administrador con administrador / 123456", async () => {
    const container = createContainer({
      userRepository: new InMemoryUserRepository(),
      auditLogRepository: new InMemoryAuditLogRepository(),
    });
    await container.ensureAdminUser();

    const loginResult = await container.loginUserUseCase.execute({
      email: "administrador",
      password: "123456",
    });

    assert.ok(loginResult.token);
    assert.equal(loginResult.user.email, "administrador");
    assert.equal(loginResult.user.role, "administrador");
  });

  it("rechaza género inválido, rol distinto a licenciado, contraseña incorrecta y correo duplicado", async () => {
    const container = createContainer({
      userRepository: new InMemoryUserRepository(),
      auditLogRepository: new InMemoryAuditLogRepository(),
    });

    await assert.rejects(
      () =>
        container.registerUserUseCase.execute({
          firstName: "Fake",
          lastName: "Admin",
          email: "fakeadmin@vacunikids.com",
          role: "administrador",
          gender: "masculino",
          password: "Secret123",
          confirmPassword: "Secret123",
          acceptTerms: true,
        }),
      { statusCode: 400 }
    );

    await assert.rejects(
      () =>
        container.registerUserUseCase.execute({
          firstName: "Sin",
          lastName: "Genero",
          email: "singenero@vacunikids.com",
          role: "licenciado",
          password: "Secret123",
          confirmPassword: "Secret123",
          acceptTerms: true,
        }),
      { statusCode: 400 }
    );

    await container.registerUserUseCase.execute({
      firstName: "James",
      lastName: "Wilson",
      email: "wilson@vacunikids.com",
      role: "licenciado",
      gender: "masculino",
      password: "Secret123",
      confirmPassword: "Secret123",
      acceptTerms: true,
    });

    await assert.rejects(
      () =>
        container.registerUserUseCase.execute({
          firstName: "James",
          lastName: "Wilson",
          email: "wilson@vacunikids.com",
          role: "licenciado",
          gender: "masculino",
          password: "Secret123",
          confirmPassword: "Secret123",
          acceptTerms: true,
        }),
      { statusCode: 409 }
    );

    await assert.rejects(
      () =>
        container.loginUserUseCase.execute({
          email: "wilson@vacunikids.com",
          password: "WrongPassword",
        }),
      { statusCode: 401 }
    );
  });
});

describe("API HTTP de VacuniKids (Pruebas de integración con JsonUserRepository)", () => {
  let server;
  let baseUrl;
  let tmpDir;

  before(async () => {
    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "vacunikids-test-"));
    const usersFile = path.join(tmpDir, "users.json");
    const container = createContainer({
      userRepository: new JsonUserRepository(usersFile),
      vaccineRepository: new JsonVaccineRepository(path.join(tmpDir, "vaccines.json")),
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
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
    await fs.rm(tmpDir, { recursive: true, force: true });
  });

  it("sirve las vistas HTML principales", async () => {
    for (const route of ["/", "/registro.html", "/en-desarrollo.html"]) {
      const res = await fetch(`${baseUrl}${route}`);
      assert.equal(res.status, 200);
      const html = await res.text();
      assert.ok(html.includes("Vacunikids") || html.includes("VacuniKids"));
    }
  });

  it("permite iniciar sesión como administrador (administrador / 123456) y consultar /api/auth/me", async () => {
    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "administrador",
        password: "123456",
      }),
    });

    assert.equal(loginRes.status, 200);
    const loginJson = await loginRes.json();
    assert.equal(loginJson.ok, true);
    assert.equal(loginJson.data.user.email, "administrador");
    assert.equal(loginJson.data.user.role, "administrador");

    const meRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${loginJson.data.token}` },
    });
    assert.equal(meRes.status, 200);
    const meJson = await meRes.json();
    assert.equal(meJson.data.user.role, "administrador");
  });

  it("permite iniciar sesión con el usuario demo inicial y consultar /api/auth/me", async () => {
    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "demo@vacunikids.com",
        password: "Vacuni2026",
        remember: false,
      }),
    });

    assert.equal(loginRes.status, 200);
    const loginJson = await loginRes.json();
    assert.equal(loginJson.ok, true);
    assert.ok(loginJson.data.token);
    assert.equal(loginJson.data.user.email, "demo@vacunikids.com");
    assert.equal(loginJson.data.user.role, "licenciado");
    assert.equal(loginJson.data.user.gender, "masculino");

    const meRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${loginJson.data.token}` },
    });
    assert.equal(meRes.status, 200);
    const meJson = await meRes.json();
    assert.equal(meJson.data.user.fullName, "Gregory House");
  });

  it("bloquea /api/auth/me sin token o con token inválido", async () => {
    const noToken = await fetch(`${baseUrl}/api/auth/me`);
    assert.equal(noToken.status, 401);

    const badToken = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: "Bearer token.invalido.firma" },
    });
    assert.equal(badToken.status, 401);
  });

  it("registra una licenciada nueva en JSON con género femenino y permite autenticarse", async () => {
    const regRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        firstName: "Lisa",
        lastName: "Cuddy",
        email: "cuddy@vacunikids.com",
        role: "licenciado",
        gender: "femenino",
        password: "Password2026",
        confirmPassword: "Password2026",
        acceptTerms: true,
      }),
    });

    assert.equal(regRes.status, 201);
    const regJson = await regRes.json();
    assert.equal(regJson.data.user.role, "licenciado");
    assert.equal(regJson.data.user.gender, "femenino");

    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "cuddy@vacunikids.com",
        password: "Password2026",
      }),
    });
    assert.equal(loginRes.status, 200);
    const loginJson = await loginRes.json();
    assert.equal(loginJson.data.user.gender, "femenino");

    const recoverRes = await fetch(`${baseUrl}/api/auth/recover`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "cuddy@vacunikids.com" }),
    });
    assert.equal(recoverRes.status, 200);
  });
});
