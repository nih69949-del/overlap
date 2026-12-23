import "server-only";
import { createHash, randomBytes, timingSafeEqual } from "crypto";

// Short, hard-to-guess event links like /e/k7x2mq9fpa.
// No look-alike characters (0/o, 1/l) so links are easy to read out loud.
const ALPHABET = "23456789abcdefghijkmnpqrstuvwxyz";

export function newEventId(length = 10): string {
  const bytes = randomBytes(length);
  let id = "";
  for (let i = 0; i < length; i++) id += ALPHABET[bytes[i] % ALPHABET.length];
  return id;
}

export function isEventId(s: string): boolean {
  return /^[2-9a-km-z]{10}$/.test(s);
}

// A secret kept in the browser that proves "this is my response" or
// "I made this event". We only store a hash of it, never the secret itself.
export function newToken(): string {
  return randomBytes(24).toString("base64url");
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function tokenMatches(token: string | undefined | null, hash: string): boolean {
  if (!token) return false;
  const a = Buffer.from(hashToken(token));
  const b = Buffer.from(hash);
  return a.length === b.length && timingSafeEqual(a, b);
}
