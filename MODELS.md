# ASR Model Research

Original research 2026-06-20. **Updated 2026-08-23.** Key constraint: **must run in-browser on-device via Transformers.js + WebGPU, with Dutch support**.

## Current status (2026-08-23)

Transformers.js is upgraded to v4. `app/whisper-worker.ts` now exposes a `TranscriptionEngine` interface with two implementations, selected via `ASR_ENGINE` in `lib/constants.ts` — see CLAUDE.md's "Transcription engine (worker)" section:

- **`whisper`** — `onnx-community/whisper-large-v3-turbo` (~1.5GB). Proven, was the sole model until this change.
- **`voxtral`** — `onnx-community/Voxtral-Mini-3B-2507-ONNX` (~3B params). **Currently active, being A/B tested against Whisper on real Dutch audio.** No prior head-to-head Dutch benchmark exists between the two — this in-app comparison is how we'll find out.

Nothing released since June 2026 clearly obsoletes Whisper for Dutch on paper; the point of wiring Voxtral in is to actually test it rather than guess from spec sheets.

---

## Candidates

### Cohere Transcribe — most actionable swap
**`onnx-community/cohere-transcribe-03-2026-ONNX`**
- 2B parameters, released March 2026
- 14 languages including Dutch
- 36 quantized variants, including q4 WebGPU — already packaged for Transformers.js
- One-line pipeline swap: `pipeline("automatic-speech-recognition", "onnx-community/cohere-transcribe-03-2026-ONNX", { dtype: "q4", device: "webgpu" })`
- **New since June:** an official reference browser implementation exists — the `webml-community/Cohere-Transcribe-WebGPU` Space
- Claims 3× faster real-time factor than other dedicated ASR models in the same size range, "best-in-class accuracy"
- Still no concrete Dutch-language benchmark to verify those claims

### Voxtral Mini 3B (ONNX) — now wired in as an engine, being A/B tested

**`onnx-community/Voxtral-Mini-3B-2507-ONNX`** — see "Current status" above.

- Offline/chunk-based (`VoxtralForConditionalGeneration` + `VoxtralProcessor`), same "chunk in → text out" shape as Whisper — fits the existing `TranscriptionEngine` interface directly
- Transcription mode selected via a chat-template instruction (`"lang:nl [TRANSCRIBE]"`), not a `generate()` option like Whisper's `language`/`task`
- 8 languages, Dutch included

### Voxtral Mini 4B Realtime — has an ONNX export now, but a different shape entirely

**`mistralai/Voxtral-Mini-4B-Realtime-2602`** / **`onnx-community/Voxtral-Mini-4B-Realtime-2602-ONNX`**

- **Correction:** an official ONNX/Transformers.js export now exists (`VoxtralRealtimeForConditionalGeneration` + `VoxtralRealtimeProcessor`), contradicting the earlier "no export" note in this file
- 13 languages with **published Dutch (nl) benchmarks**; configurable delay 240ms–2.4s, matching offline models at the recommended 480ms setting
- **Does not fit our `TranscriptionEngine` interface.** Its reference implementation (`mistralai/Voxtral-Realtime-WebGPU`) feeds a continuously-growing audio buffer into one long-lived `generate()` call via an async generator, streaming tokens out through a custom `BaseStreamer` — the opposite of "send a discrete VAD chunk, get text back". Integrating it would mean a second, parallel recording path (its own AudioWorklet capture, bypassing `useAudioCapture`'s VAD chunking) that still terminates in the same document-append callback `DocumentWorkspace.handleAudioChunk` uses today. Not a `TranscriptionEngine`, an alternate mode alongside it.
- Worth it for the live-captioning feel (words appear as spoken, not chunk-by-chunk), not for raw speed — see CLAUDE.md for the recording pipeline this would sit beside

### Whisper Large-v3 (full) — marginal upgrade
**`onnx-community/whisper-large-v3`**
- ~3GB, ~3–4× slower than turbo
- Marginally better accuracy (turbo was distilled from it)
- Same Dutch training data, small practical gain

---

## Ruled out (not browser-ready or no Dutch)

| Model | Reason |
|---|---|
| **IBM Granite 4.0 1B Speech** | Has a WebGPU/Transformers.js demo and is tiny (1B), but ASR covers only en/fr/de/es/pt/ja — **no Dutch** |
| **NVIDIA Nemotron 3.5 ASR** (0.6B, 40 langs incl. Dutch) | Server-only — built for NVIDIA NIM/NeMo, no Transformers.js path |
| **NVIDIA Parakeet TDT 0.6B v3** (25 European langs incl. Dutch) | ONNX export possible but needs custom JS decoder; no plug-and-play integration |
| **NVIDIA Canary-Qwen 2.5B** | Top of HF Open ASR Leaderboard (5.63% WER) but English-focused, no browser path |
| **Moonshine** | Fast on-device but English-only |

---

## Runtime

**Transformers.js v4** (released April 2026, stable on npm) — rewritten C++ WebGPU backend, ~4× speedup on some models, ~200 tested architectures, support for models >8B params. Project is still on v3. All three current browser ASR demos (Cohere Transcribe, Voxtral, Granite Speech) target v4, so the upgrade is a prerequisite for evaluating any of them.
