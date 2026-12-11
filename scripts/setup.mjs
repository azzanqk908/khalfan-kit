#!/usr/bin/env node
// First-time setup: writes .env from .env.example with a new APP_TOKEN and
// new Web Push (VAPID) keys. It never overwrites an existing .env.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import webpush from 'web-push';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const target = path.join(root, '.env');
if (fs.existsSync(target)) {
  console.log('.env already exists. Nothing changed.');
  process.exit(0);
}
const vapid = webpush.generateVAPIDKeys();
let text = fs.readFileSync(path.join(root, '.env.example'), 'utf8');
const set = (key, value) => { text = text.replace(new RegExp(`^${key}=.*$`, 'm'), `${key}=${value}`); };
set('APP_TOKEN', crypto.randomBytes(24).toString('base64url'));
set('VAPID_PUBLIC_KEY', vapid.publicKey);
set('VAPID_PRIVATE_KEY', vapid.privateKey);
fs.writeFileSync(target, text, { mode: 0o600 });
for (const dir of ['data', 'workspace/uploads']) fs.mkdirSync(path.join(root, dir), { recursive: true });
const memory = path.join(root, 'workspace', 'MEMORY.md');
if (!fs.existsSync(memory)) fs.copyFileSync(path.join(root, 'workspace', 'MEMORY.example.md'), memory);
console.log('Wrote .env with a new APP_TOKEN and push keys. Edit the other values, then run: npm start');
