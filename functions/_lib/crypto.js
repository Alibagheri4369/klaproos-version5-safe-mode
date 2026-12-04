/* Crypto helpers backed by WebCrypto (works on Cloudflare Workers with nodejs_compat). */

const encoder = new TextEncoder();

export function sha256Hex(input) {
  return sha256HexAsync(input);
}

export async function sha256HexAsync(input) {
  const data = encoder.encode(String(input ?? ''));
  const digest = await crypto.subtle.digest('SHA-256', data);
  return bufToHex(digest);
}

export function bufToHex(buf) {
  const bytes = new Uint8Array(buf);
  let out = '';
  for (let i = 0; i < bytes.length; i++) out += bytes[i].toString(16).padStart(2, '0');
  return out;
}

export function hexToBytes(hex) {
  const clean = String(hex || '');
  const out = new Uint8Array(Math.floor(clean.length / 2));
  for (let i = 0; i < out.length; i++) out[i] = parseInt(clean.substr(i * 2, 2), 16);
  return out;
}

export function randomBytesBase64Url(byteLength) {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function randomUuid() {
  return crypto.randomUUID();
}

export function bufToBase64Url(buf) {
  const bytes = new Uint8Array(buf);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function textToBase64Url(str) {
  return bufToBase64Url(encoder.encode(String(str ?? '')));
}

export function base64UrlToText(str) {
  const clean = String(str || '').replace(/-/g, '+').replace(/_/g, '/');
  const pad = clean.length % 4 === 0 ? '' : '='.repeat(4 - (clean.length % 4));
  const bin = atob(clean + pad);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

export async function hmacSha256Base64Url(message, secret) {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(String(secret)),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(String(message)));
  return bufToBase64Url(sig);
}

export function randomIntInclusive(min, max) {
  const range = max - min + 1;
  const bytes = new Uint32Array(1);
  crypto.getRandomValues(bytes);
  return min + (bytes[0] % range);
}

export function randomHex(byteLength) {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return bufToHex(bytes);
}

export async function timingSafeTextEqual(a, b) {
  const bufA = new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(String(a ?? ''))));
  const bufB = new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(String(b ?? ''))));
  let diff = 0;
  for (let i = 0; i < bufA.length; i++) diff |= bufA[i] ^ bufB[i];
  return diff === 0;
}

const PBKDF2_ITERATIONS = 100000;

async function pbkdf2Hex(password, saltHex) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(String(password)), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: hexToBytes(saltHex), iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' },
    key,
    256
  );
  return bufToHex(bits);
}

export async function hashPassword(password) {
  const salt = randomHex(16);
  const derived = await pbkdf2Hex(password, salt);
  return `pbkdf2$${salt}$${derived}`;
}

export async function verifyPassword(password, storedHash) {
  if (!storedHash || typeof storedHash !== 'string') return false;
  const parts = storedHash.split('$');
  if (parts.length !== 3) return false;
  const [scheme, salt, expectedHex] = parts;
  if (scheme !== 'pbkdf2' || !salt || !expectedHex) return false;
  try {
    const derived = await pbkdf2Hex(password, salt);
    if (derived.length !== expectedHex.length) return false;
    let diff = 0;
    for (let i = 0; i < derived.length; i++) diff |= derived.charCodeAt(i) ^ expectedHex.charCodeAt(i);
    return diff === 0;
  } catch {
    return false;
  }
}
