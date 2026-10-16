import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

export const SESSION_COOKIE = '__Host-altiera_session';
export const SESSION_MAX_AGE_SECONDS = 8 * 60 * 60;

export function getGateConfig(env = process.env) {
  const accessCode = env.ALTIERA_ACCESS_CODE;
  const sessionSecret = env.ALTIERA_SESSION_SECRET;
  if (typeof accessCode !== 'string' || Buffer.byteLength(accessCode) < 12) {
    throw new Error('ALTIERA_ACCESS_CODE must contain at least 12 bytes.');
  }
  if (typeof sessionSecret !== 'string' || Buffer.byteLength(sessionSecret) < 32) {
    throw new Error('ALTIERA_SESSION_SECRET must contain at least 32 bytes.');
  }
  return { accessCode, sessionSecret };
}

function constantTimeEqual(left, right) {
  const leftDigest = createHash('sha256').update(left).digest();
  const rightDigest = createHash('sha256').update(right).digest();
  return timingSafeEqual(leftDigest, rightDigest);
}

export function validateAccessCode(candidate, expected) {
  return typeof candidate === 'string' && constantTimeEqual(candidate, expected);
}

function sign(value, secret) {
  return createHmac('sha256', secret).update(value).digest('base64url');
}

export function createSessionToken(secret, now = Date.now()) {
  const expiresAt = Math.floor(now / 1000) + SESSION_MAX_AGE_SECONDS;
  const payload = `${expiresAt}.${randomBytes(16).toString('base64url')}`;
  return `${payload}.${sign(payload, secret)}`;
}

export function verifySessionToken(token, secret, now = Date.now()) {
  if (typeof token !== 'string') return false;
  const [expiresAtText, nonce, signature, ...extra] = token.split('.');
  if (extra.length || !/^\d+$/.test(expiresAtText) || !/^[\w-]{20,30}$/.test(nonce)) return false;
  const expiresAt = Number(expiresAtText);
  if (!Number.isSafeInteger(expiresAt) || expiresAt <= Math.floor(now / 1000)) return false;
  return constantTimeEqual(signature, sign(`${expiresAtText}.${nonce}`, secret));
}

export function hasValidSession(event, secret, now = Date.now()) {
  const cookieHeader = event.headers?.cookie || event.headers?.Cookie || '';
  const token = cookieHeader.split(';').map(cookie => cookie.trim())
    .find(cookie => cookie.startsWith(`${SESSION_COOKIE}=`))
    ?.slice(SESSION_COOKIE.length + 1);
  return verifySessionToken(token, secret, now);
}

export function isSameOrigin(event) {
  const origin = event.headers?.origin || event.headers?.Origin;
  if (!origin || !event.rawUrl) return false;
  try {
    return new URL(origin).origin === new URL(event.rawUrl).origin;
  } catch {
    return false;
  }
}
