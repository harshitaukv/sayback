// SayBack server entry point. Starts with no keys: AI judging is optional, the seal key is generated.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp, VERSION } from './app';
import { Store } from './db';
import { createJudge } from './judge';
import { loadSealKey } from './seal';
import { createCloudVoice } from './tts';

const here = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const DB_PATH = process.env.DB_PATH || path.resolve('data/sayback.db');
const CLIENT_DIR = process.env.CLIENT_DIR || path.join(here, 'client');

const store = new Store(DB_PATH);
const judge = createJudge(process.env);
const sealKey = loadSealKey(process.env, DB_PATH === ':memory:' ? null : DB_PATH + '.sealkey');
const voice = createCloudVoice(process.env);
const demoTools = process.env.DEMO_TOOLS !== 'off';
const { app, hub } = createApp({ store, judge, voice, sealKey, clientDir: CLIENT_DIR, demoTools, env: process.env });

const server = app.listen(PORT, '0.0.0.0', () => {
  console.log(`SayBack ${VERSION} running at http://localhost:${PORT}`);
  console.log(`  Officer dashboard: http://localhost:${PORT}/officer`);
  console.log(`  Answer checking:   ${judge.mode === 'ai' ? 'AI model with rule fallback' : 'built-in rules (AI key not set)'}`);
  console.log(`  Cloud voice:       ${voice.enabled ? 'Sarvam AI' : 'browser voices only (key not set)'}`);
  if (demoTools) console.log('  Demo sign-in:      demo@sayback.app / SayBack@2026  (set DEMO_TOOLS=off in production)');
});

function shutdown() {
  hub.close();
  server.close(() => { store.close(); process.exit(0); });
  setTimeout(() => process.exit(0), 3000).unref();
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
