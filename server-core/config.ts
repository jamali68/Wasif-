import crypto from 'node:crypto';

let ephemeralSigningKey: string | null = null;

export function assertServerRuntime(): void {
  if (typeof window !== 'undefined') {
    throw new Error('Server-core modules must never execute in the browser.');
  }
}

export function getSigningSecret(): string {
  assertServerRuntime();
  const envSecret = process.env.SCORE_SIGNING_SECRET?.trim();
  if (envSecret && envSecret.length >= 16) {
    return envSecret;
  }
  if (!ephemeralSigningKey) {
    ephemeralSigningKey = crypto.randomBytes(32).toString('hex');
  }
  return ephemeralSigningKey;
}

export function getAllowedOrigins(): string[] {
  assertServerRuntime();
  const defaults = [
    'https://wasifgame.netlify.app',
    'https://light-serenity-pv9wh.web.app',
    'https://light-serenity-pv9wh.firebaseapp.com',
    'http://localhost:3000',
    'http://localhost:8888',
    'http://127.0.0.1:3000',
  ];
  const extraRaw = process.env.ALLOWED_ORIGINS?.trim() ?? '';
  if (!extraRaw) return defaults;

  const extras = extraRaw
    .split(',')
    .map((entry) => entry.trim())
    .filter((entry) => entry.startsWith('https://') || entry.startsWith('http://'));

  return Array.from(new Set([...defaults, ...extras]));
}

export function isSigningConfigured(): boolean {
  assertServerRuntime();
  const envSecret = process.env.SCORE_SIGNING_SECRET?.trim();
  return Boolean(envSecret && envSecret.length >= 16);
}
