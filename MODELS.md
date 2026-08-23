# ASR Model Research

Original research 2026-06-20. **Updated 2026-08-23.** Key constraint: **must run in-browser on-device via Transformers.js + WebGPU, with Dutch support**.

## Current model

**`onnx-community/whisper-large-v3-turbo`** (~1.5GB, encoder fp16 + decoder q4)
- Proven, works well for Dutch
- Distilled from Whisper Large-v3

Nothing released since June 2026 clearly obsoletes it for Dutch, but two candidates are now genuinely reachable (see below).

---

## Recommended path (as of 2026-08-23)

1. **Upgrade Transformers.js v3 → v4** first. Independently valuable (rewritten C++ WebGPU runtime) and it is the prerequisite for both candidates below. Caveat: v4 migrated its own build from Webpack to esbuild — re-test our `--webpack` constraint, since the Turbopack incompatibility was a v3-era problem.
2. **A/B `cohere-transcribe-03-2026-ONNX` against Whisper turbo** on real Dutch audio.
3. Keep **Voxtral Mini 3B ONNX** as the second candidate.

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

### Voxtral Mini 3B (ONNX) — now viable in-browser
**`onnx-community/Voxtral-Mini-3B-2507-ONNX`**
- **Corrects the June note that Voxtral had no Transformers.js path** — this variant runs 100% in-browser on WebGPU via Transformers.js + ONNX Runtime Web
- 8 languages, Dutch included
- Smaller than the 4B realtime variant; offline (not streaming) transcription

### Voxtral Mini 4B Realtime — still blocked on an ONNX export
**`mistralai/Voxtral-Mini-4B-Realtime-2602`**
- ≈3.4B LM + ≈970M audio encoder
- 13 languages with **published Dutch (nl) benchmarks**
- Configurable delay 240ms–2.4s; at the recommended 480ms setting it matches leading offline open-source transcription models
- Requires `transformers >= 5.2.0`; **no official ONNX / Transformers.js export.** Community ports exist in Rust, MLX, and C. Official demo is the `mistralai/Voxtral-Realtime-WebGPU` Space
- Watch for an `onnx-community` export — that would make it the strongest candidate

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
