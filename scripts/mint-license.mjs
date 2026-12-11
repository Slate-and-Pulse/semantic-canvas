#!/usr/bin/env node
/**
 * Offline Ed25519 keypair & license minting CLI for Semantic Canvas Pro.
 *
 * Usage:
 *   node scripts/mint-license.mjs --init-keys
 *   node scripts/mint-license.mjs --priv <base64-pkcs8> --id SC-2026-001 --holder "Jane Doe" --tier pro --seats 1 --updates-until 2027-12-11
 */

import crypto from 'node:crypto';

function getArg(flag, fallback = '') {
  const idx = process.argv.indexOf(flag);
  if (idx >= 0 && process.argv[idx + 1]) return process.argv[idx + 1];
  return fallback;
}

function toBase64Url(buf) {
  return Buffer.from(buf)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

if (process.argv.includes('--init-keys')) {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
  const pubSpkiB64 = publicKey.export({ type: 'spki', format: 'der' }).toString('base64');
  const privPkcs8B64 = privateKey.export({ type: 'pkcs8', format: 'der' }).toString('base64');
  console.log('\n=== Semantic Canvas Pro Ed25519 Keypair ===');
  console.log('PUBLIC KEY (paste into CANVAS_PUBLIC_KEY_SPKI_B64 in src/shared/license.ts):');
  console.log(pubSpkiB64);
  console.log('\nPRIVATE KEY (store strictly offline, NEVER commit to Git):');
  console.log(privPkcs8B64);
  console.log('');
  process.exit(0);
}

const privB64 = getArg('--priv');
if (!privB64) {
  console.error('Usage: node scripts/mint-license.mjs --init-keys');
  console.error('   or: node scripts/mint-license.mjs --priv <base64-pkcs8> [--id SC-001] [--holder "Name"] [--tier pro|team|site] [--seats 1] [--updates-until YYYY-MM-DD]');
  process.exit(1);
}

const tier = getArg('--tier', 'pro');
const seats = Number.parseInt(getArg('--seats', tier === 'team' ? '5' : '1'), 10) || 1;
const id = getArg('--id', `SC-${Date.now().toString(36).toUpperCase()}`);
const holder = getArg('--holder', '');
const updatesUntil = getArg('--updates-until', '');

const payload = {
  v: 1,
  id,
  tier,
  seats,
  ...(holder ? { holder } : {}),
  issuedAt: new Date().toISOString().slice(0, 10),
  ...(updatesUntil ? { updatesUntil } : {}),
};

const privateKey = crypto.createPrivateKey({
  key: Buffer.from(privB64, 'base64'),
  format: 'der',
  type: 'pkcs8',
});

const payloadB64Url = toBase64Url(Buffer.from(JSON.stringify(payload), 'utf8'));
const signingInput = Buffer.from(`SC1.${payloadB64Url}`, 'utf8');
const signature = crypto.sign(null, signingInput, privateKey);
const key = `SC1.${payloadB64Url}.${toBase64Url(signature)}`;

console.log(key);
