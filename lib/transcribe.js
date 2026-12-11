// Speech to text for recorded voice notes. OpenAI first (OPENAI_API_KEY), then Groq Whisper
// (GROQ_API_KEY). A silent recording returns '' so the model cannot invent words from silence.
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';

function audioLevel(filePath) {
  return new Promise(resolve => {
    execFile('ffmpeg', ['-i', filePath, '-af', 'volumedetect', '-f', 'null', '-'], { timeout: 20000 }, (err, stdout, stderr) => {
      const m = (stderr || '').match(/max_volume:\s*(-?[\d.]+) dB/);
      resolve(m ? parseFloat(m[1]) : null); // null when ffmpeg is missing
    });
  });
}

// Common silence phrases; used only when the level could not be measured.
const SILENCE = new Set(['thank you', 'thanks', 'thank you very much', 'thank you for watching', 'thanks for watching', 'please subscribe', 'you', 'bye', 'okay', 'ok', '.']);
const empty = t => !t || /^[.\s…،,!?"'-]+$/.test(t);
const silencePhrase = t => SILENCE.has(t.toLowerCase().replace(/[\s.!?،…]+$/, '').trim());

async function provider(url, key, model, filePath, mime, prompt) {
  const form = new FormData();
  form.append('file', new Blob([fs.readFileSync(filePath)], { type: mime }), path.basename(filePath));
  form.append('model', model);
  if (prompt) form.append('prompt', prompt);
  const res = await fetch(url, { method: 'POST', headers: { Authorization: `Bearer ${key}` }, body: form, signal: AbortSignal.timeout(120000) });
  if (!res.ok) throw new Error(`${new URL(url).hostname} ${res.status}`);
  return String((await res.json()).text || '').trim();
}

export async function transcribe(filePath, mime, { prompt = '' } = {}) {
  const lvl = await audioLevel(filePath);
  if (lvl !== null && lvl < -45) return '';
  let text = null;
  if (process.env.OPENAI_API_KEY) {
    try { text = await provider('https://api.openai.com/v1/audio/transcriptions', process.env.OPENAI_API_KEY, process.env.STT_MODEL || 'gpt-4o-transcribe', filePath, mime, prompt); }
    catch (e) { console.warn('OpenAI transcription failed:', e.message); }
  }
  if (text === null && process.env.GROQ_API_KEY) {
    text = await provider('https://api.groq.com/openai/v1/audio/transcriptions', process.env.GROQ_API_KEY, 'whisper-large-v3', filePath, mime, '');
  }
  if (text === null) throw new Error('Voice notes need OPENAI_API_KEY or GROQ_API_KEY on the server.');
  if (empty(text) || (lvl === null && silencePhrase(text))) return '';
  return text;
}
