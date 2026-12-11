# Voice

## Voice notes to text (speech-to-text)
Used for WhatsApp voice notes and audio the owner shares.
- Hosted: OpenAI `gpt-4o-transcribe`, Groq Whisper (fast, free tier), Deepgram,
  ElevenLabs Scribe. Pick one that handles the owner's language and accent well;
  test with three real notes before you choose.
- Local: [whisper.cpp](https://github.com/ggerganov/whisper.cpp) or faster-whisper
  on the server (no cost, needs CPU or GPU time).

Build `connectors/voice/transcribe.py --file F --lang auto` that prints `{text, language}`.
Add to the persona: "For audio files, run transcribe.py and answer from the text."

## Dictation in the app
The simplest: the phone keyboard's own microphone. A better one: record in the
browser (`MediaRecorder`), upload to a route that calls the transcriber, put the text
in the message field for the owner to check.

## Spoken replies (text-to-speech)
OpenAI TTS, ElevenLabs or the browser's own `speechSynthesis` (free, lower quality).

## Live voice conversation
OpenAI Realtime API or similar over WebRTC, with a tool that hands real work to the
chat agent (`POST /api/chat`). This is a large feature; build it last.
