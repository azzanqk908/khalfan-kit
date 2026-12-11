// Live dictation for the chat mic. The browser streams the microphone straight to OpenAI live
// transcription; this module only mints the short-lived token for one connection, so the API key
// stays on the server. Settings come from LIVE_DICTATION_* in .env; empty fields are left out.
const LIVE_AUDIO_RATE = 24000; // the worklet sends 24 kHz 16-bit mono PCM

const list = v => String(v || '').split(',').map(s => s.trim()).filter(Boolean);

export function dictationSettings(env = process.env) {
  const assistant = env.ASSISTANT_NAME || 'Assistant';
  return {
    model: (env.LIVE_DICTATION_MODEL ?? 'gpt-live-transcribe').trim(),
    languages: list(env.LIVE_DICTATION_LANGUAGES ?? 'en'),
    delay: (env.LIVE_DICTATION_DELAY ?? 'low').trim(),
    prompt: (env.LIVE_DICTATION_PROMPT ?? 'A person dictates a message to a personal assistant. Transcribe in the original spoken language.').trim(),
    keywords: list(env.LIVE_DICTATION_KEYWORDS ?? `${assistant},Claude`),
    tokenSeconds: Number(env.LIVE_DICTATION_TOKEN_SECONDS) > 0 ? Number(env.LIVE_DICTATION_TOKEN_SECONDS) : 600,
  };
}

export function sessionBody(s) {
  return {
    expires_after: { anchor: 'created_at', seconds: s.tokenSeconds },
    session: {
      type: 'transcription',
      audio: {
        input: {
          format: { type: 'audio/pcm', rate: LIVE_AUDIO_RATE },
          transcription: {
            model: s.model,
            ...(s.languages.length ? { languages: s.languages } : {}),
            ...(s.delay ? { delay: s.delay } : {}),
            ...(s.prompt ? { prompt: s.prompt } : {}),
            ...(s.keywords.length ? { keywords: s.keywords } : {}),
          },
          // The browser decides where a phrase ends (after a short pause) and commits it.
          turn_detection: null,
        },
      },
    },
  };
}

// Returns { status, body }: 200 with { token, expiresAt, model }, or an error sentence.
export async function createDictationSession({ key, env = process.env, fetchImpl = fetch } = {}) {
  const s = dictationSettings(env);
  if (!key) return { status: 503, body: { error: 'Live speech is not configured: set OPENAI_API_KEY on the server.' } };
  if (!s.model) return { status: 503, body: { error: 'Live speech is turned off.' } };
  let r, text = '';
  try {
    r = await fetchImpl('https://api.openai.com/v1/realtime/client_secrets', {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
      body: JSON.stringify(sessionBody(s)), signal: AbortSignal.timeout(15000),
    });
    text = await r.text();
  } catch {
    return { status: 502, body: { error: 'Could not reach the speech service.' } };
  }
  if (!r.ok) {
    if (r.status === 429 && /insufficient_quota|credit/i.test(text)) return { status: 402, body: { error: 'The speech account has no credit left.' } };
    if (r.status === 429) return { status: 429, body: { error: 'The speech service is busy. Try again in a moment.' } };
    if (r.status === 401 || r.status === 403) return { status: 502, body: { error: 'The speech service refused the API key.' } };
    return { status: r.status, body: { error: text.slice(0, 300) || 'Speech service error' } };
  }
  let j = {}; try { j = JSON.parse(text); } catch {}
  if (typeof j.value !== 'string' || !j.value) return { status: 502, body: { error: 'The speech service returned no live token.' } };
  return { status: 200, body: { token: j.value, expiresAt: typeof j.expires_at === 'number' ? j.expires_at : null, model: s.model } };
}
