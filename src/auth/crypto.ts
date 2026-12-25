export const PBKDF2_ITERATIONS = 120000;

function bytesToBase64(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin);
}

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export function generateSalt(byteLength = 16): string {
  const buf = new Uint8Array(byteLength);
  crypto.getRandomValues(buf);
  return bytesToBase64(buf);
}

export function normalizeSecret(input: string): string {
  return input.trim().toLowerCase().replace(/\s+/g, ' ');
}

export async function hashSecretPBKDF2(
  secret: string,
  saltBase64?: string,
  iterations = PBKDF2_ITERATIONS
): Promise<{ hash: string; salt: string; iterations: number }> {
  const salt = saltBase64 || generateSalt(16);
  const saltBytes = base64ToBytes(salt);
  const encoder = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBytes.buffer as ArrayBuffer,
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );
  return {
    hash: bytesToBase64(new Uint8Array(bits)),
    salt,
    iterations,
  };
}

export async function verifySecretPBKDF2(
  candidate: string,
  expectedHash: string,
  saltBase64: string,
  iterations = PBKDF2_ITERATIONS
): Promise<boolean> {
  if (!expectedHash || !saltBase64) return false;
  try {
    const derived = await hashSecretPBKDF2(candidate, saltBase64, iterations);
    return timingSafeEqual(derived.hash, expectedHash);
  } catch {
    return false;
  }
}

export function generateRecoveryCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  let raw = '';
  for (let i = 0; i < 12; i++) {
    raw += alphabet[bytes[i] % alphabet.length];
  }
  return `${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}`;
}

export function validateUsername(username: string): string | null {
  const u = username.trim();
  if (u.length < 3) return 'Username minimal 3 karakter.';
  if (u.length > 24) return 'Username maksimal 24 karakter.';
  if (!/^[a-zA-Z0-9._-]+$/.test(u)) {
    return 'Username hanya boleh huruf, angka, titik, garis bawah, atau strip.';
  }
  return null;
}

export function validatePassword(password: string): string | null {
  if (password.length < 8) return 'Password minimal 8 karakter.';
  return null;
}
