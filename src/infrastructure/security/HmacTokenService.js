import crypto from "node:crypto";
import { TokenService } from "../../domain/interfaces/TokenService.js";

/**
 * Implementación concreta de TokenService usando tokens firmados HMAC-SHA256 (formato JWT HS256) (SRP + LSP).
 */
export class HmacTokenService extends TokenService {
  constructor(secret) {
    super();
    if (!secret || secret.length < 16) {
      throw new Error("HmacTokenService requiere una clave secreta de al menos 16 caracteres.");
    }
    this.secret = secret;
  }

  #base64UrlEncode(input) {
    const buffer = Buffer.isBuffer(input) ? input : Buffer.from(input, "utf8");
    return buffer
      .toString("base64")
      .replace(/=/g, "")
      .replace(/\+/g, "-")
      .replace(/\//g, "_");
  }

  #base64UrlDecode(str) {
    const normalized = str.replace(/-/g, "+").replace(/_/g, "/");
    const padLength = (4 - (normalized.length % 4)) % 4;
    return Buffer.from(normalized + "=".repeat(padLength), "base64").toString("utf8");
  }

  #signSegment(data) {
    const digest = crypto.createHmac("sha256", this.secret).update(data).digest();
    return this.#base64UrlEncode(digest);
  }

  sign(payload, { expiresInSeconds = 86400 } = {}) {
    const now = Math.floor(Date.now() / 1000);
    const header = { alg: "HS256", typ: "JWT" };
    const claims = {
      ...payload,
      iat: now,
      exp: now + expiresInSeconds,
    };

    const encodedHeader = this.#base64UrlEncode(JSON.stringify(header));
    const encodedPayload = this.#base64UrlEncode(JSON.stringify(claims));
    const signingInput = `${encodedHeader}.${encodedPayload}`;
    const signature = this.#signSegment(signingInput);

    return `${signingInput}.${signature}`;
  }

  verify(token) {
    if (typeof token !== "string") return null;
    const segments = token.split(".");
    if (segments.length !== 3) return null;

    const [encodedHeader, encodedPayload, providedSignature] = segments;
    const expectedSignature = this.#signSegment(`${encodedHeader}.${encodedPayload}`);

    const providedBuf = Buffer.from(providedSignature, "utf8");
    const expectedBuf = Buffer.from(expectedSignature, "utf8");

    if (
      providedBuf.length !== expectedBuf.length ||
      !crypto.timingSafeEqual(providedBuf, expectedBuf)
    ) {
      return null;
    }

    try {
      const claims = JSON.parse(this.#base64UrlDecode(encodedPayload));
      const now = Math.floor(Date.now() / 1000);
      if (typeof claims.exp !== "number" || claims.exp <= now) {
        return null;
      }
      return claims;
    } catch {
      return null;
    }
  }
}
