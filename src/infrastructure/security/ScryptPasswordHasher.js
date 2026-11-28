import crypto from "node:crypto";
import { promisify } from "node:util";
import { PasswordHasher } from "../../domain/interfaces/PasswordHasher.js";

const scryptAsync = promisify(crypto.scrypt);
const KEY_LENGTH = 64;

/**
 * Implementación concreta de PasswordHasher con crypto.scrypt + salt aleatorio (SRP + LSP).
 */
export class ScryptPasswordHasher extends PasswordHasher {
  async hash(plainPassword) {
    const salt = crypto.randomBytes(16).toString("hex");
    const derivedKey = await scryptAsync(plainPassword, salt, KEY_LENGTH);
    return `scrypt$${salt}$${derivedKey.toString("hex")}`;
  }

  async verify(plainPassword, storedHash) {
    if (typeof storedHash !== "string") return false;
    const parts = storedHash.split("$");
    if (parts.length !== 3 || parts[0] !== "scrypt") return false;

    const [, salt, storedHex] = parts;
    const storedBuffer = Buffer.from(storedHex, "hex");
    const derivedBuffer = await scryptAsync(plainPassword, salt, storedBuffer.length);

    if (storedBuffer.length !== derivedBuffer.length) return false;
    return crypto.timingSafeEqual(storedBuffer, derivedBuffer);
  }
}
