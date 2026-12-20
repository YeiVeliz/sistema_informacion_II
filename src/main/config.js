import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "../..");

export const config = Object.freeze({
  port: Number(process.env.PORT) || 3000,
  tokenSecret:
    process.env.TOKEN_SECRET || "vacunikids-unerg-solid-dev-secret-2026",
  usersDataFile:
    process.env.USERS_DATA_FILE || path.join(ROOT_DIR, "data", "users.json"),
  representativesDataFile:
    process.env.REPRESENTATIVES_DATA_FILE ||
    path.join(ROOT_DIR, "data", "representatives.json"),
  patientsDataFile:
    process.env.PATIENTS_DATA_FILE || path.join(ROOT_DIR, "data", "patients.json"),
  vaccinesDataFile:
    process.env.VACCINES_DATA_FILE || path.join(ROOT_DIR, "data", "vaccines.json"),
  vaccinationsDataFile:
    process.env.VACCINATIONS_DATA_FILE ||
    path.join(ROOT_DIR, "data", "vaccinations.json"),
  auditLogsDataFile:
    process.env.AUDIT_LOGS_DATA_FILE ||
    path.join(ROOT_DIR, "data", "audit_logs.json"),
  publicDir: path.join(ROOT_DIR, "public"),
  seedDemoUser: process.env.SEED_DEMO_USER !== "false",
  clinicInfo: Object.freeze({
    countryHeader:
      process.env.CLINIC_COUNTRY_HEADER ||
      "REPÚBLICA BOLIVARIANA DE VENEZUELA · MINISTERIO DE SALUD",
    clinicName:
      process.env.CLINIC_NAME || "AMBULATORIO URBANO VACUNIKIDS",
    subtitle:
      process.env.CLINIC_SUBTITLE ||
      "Programa Ampliado de Inmunización (PAI) · Control Pediátrico de 0 a 12 años",
  }),
  adminAccount: Object.freeze({
    firstName: process.env.ADMIN_FIRST_NAME || "Administrador",
    lastName: process.env.ADMIN_LAST_NAME || "",
    email: (process.env.ADMIN_EMAIL || "administrador").trim().toLowerCase(),
    password: process.env.ADMIN_PASSWORD || "123456",
  }),
});
