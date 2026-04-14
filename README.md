# LiveKit + Cartesia (minimal)

Join a LiveKit room in the browser; Next.js mints a JWT, calls Cartesia TTS, and you publish the WAV via Web Audio so others in the room hear it.

## Run

```bash
npm install && cp .env.example .env.local
```

Fill `.env.local`: `NEXT_PUBLIC_LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`, `CARTESIA_API_KEY` (optional `CARTESIA_MODEL_ID`, `CARTESIA_VOICE_ID`).

```bash
npm run dev
```

Open http://localhost:3000 → **Connect** → **Generate & publish TTS**. Same room in a second tab to hear it.

If `npm install` fails on `~/.npm` permissions, use a writable cache, e.g. `NPM_CONFIG_CACHE=/tmp/npm-cache npm install`.

**Where the code lives:** `app/api/livekit-token` (JWT), `app/api/tts` (Cartesia; import `@cartesia/cartesia-js/client` not the package root—root re-exports backcompat that pulls optional `ws` and breaks Next/Turbopack), `app/page.tsx` (room + TTS publish).

## Playground ideas (Cartesia)

1. One “LiveKit + Cartesia” view: env checklist, copyable model/voice/API version, note that keys stay server-side.
2. Output preset for browser decode: `wav` + `pcm_s16le` + sample rate.
3. Structured errors + link to a minimal LiveKit token snippet next to TTS.
