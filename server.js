// Khalfan Kit server. Loads .env, builds the app (lib/app.js) and listens.
// The chat turn runs on the Claude Agent SDK with workspace/ as the agent's home.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { query } from '@anthropic-ai/claude-agent-sdk';
import { createApp } from './lib/app.js';

const root = path.dirname(fileURLToPath(import.meta.url));

// Minimal .env loader (no dotenv dependency). Values already in the environment win.
const envFile = path.join(root, '.env');
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, 'utf8').split('\n')) {
    const m = line.match(/^([A-Z_][A-Z0-9_]*)=(.*)$/);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^"(.*)"$/, '$1');
  }
}

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '127.0.0.1';
const { app, close } = await createApp({ root, query });
const server = app.listen(PORT, HOST, () => console.log(`${process.env.ASSISTANT_NAME || 'Khalfan'} listening on http://${HOST}:${PORT}`));

for (const signal of ['SIGTERM', 'SIGINT']) process.once(signal, () => {
  const deadline = setTimeout(() => process.exit(0), 18000); deadline.unref();
  server.close();
  close().finally(() => process.exit(0));
});
