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
  publicDir: path.join(ROOT_DIR, "public"),
  seedDemoUser: process.env.SEED_DEMO_USER !== "false",
  adminAccount: Object.freeze({
    firstName: process.env.ADMIN_FIRST_NAME || "Administrador",
    lastName: process.env.ADMIN_LAST_NAME || "",
    email: (process.env.ADMIN_EMAIL || "administrador").trim().toLowerCase(),
    password: process.env.ADMIN_PASSWORD || "123456",
  }),
});
