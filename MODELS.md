# ASR Model Research

Research done 2026-06-20. Key constraint: **must run in-browser on-device via Transformers.js + WebGPU, with Dutch support**.

## Current model

**`onnx-community/whisper-large-v3-turbo`** (~1.5GB, encoder fp16 + decoder q4)
- Proven, works well for Dutch
- Distilled from Whisper Large-v3

---

## Candidates

### Cohere Transcribe — most actionable swap
**`onnx-community/cohere-transcribe-03-2026-ONNX`**
- 2B parameters, released March 2026
- 14 languages including Dutch
- 23 quantized variants available, including q4 WebGPU — already packaged for Transformers.js
- Claims 3× faster than other dedicated ASR models in the same size range, "best-in-class accuracy"
- No concrete Dutch-language benchmark to verify those claims
- Lowest-friction candidate to actually try

### Voxtral Mini — interesting but bigger lift
**`mistralai/Voxtral-Mini-4B-Realtime-2602`**
- Mistral's 4B realtime ASR model
- 13+ languages (Dutch support likely but inconsistent across docs)
- Q4 quantized at ~2.5GB, runs client-side via WebGPU/WebAssembly
- Not via Transformers.js — different runtime, would require a separate integration path
- Real-time capable with <500ms latency
- Worth watching but more effort to integrate

### Whisper Large-v3 (full) — marginal upgrade
**`onnx-community/whisper-large-v3`**
- ~3GB, ~3–4× slower than turbo
- Marginally better accuracy (turbo was distilled from it)
- Same Dutch training data, small practical gain

---

## Ruled out (not browser-ready)

| Model | Reason |
|---|---|
| **NVIDIA Nemotron 3.5 ASR** (0.6B, 40 langs incl. Dutch) | Server-only — built for NVIDIA NIM/NeMo, no Transformers.js path |
| **NVIDIA Parakeet TDT 0.6B v3** (25 European langs incl. Dutch) | ONNX export possible but needs custom JS decoder; no plug-and-play integration |
| **NVIDIA Canary-Qwen 2.5B** | Top of HF Open ASR Leaderboard (5.63% WER) but English-focused, no browser path |
| **Moonshine** | Fast on-device but English-only |

---

## Also noted

**Transformers.js v4** (released April 2026, stable on npm) has a rewritten C++ WebGPU backend with ~4× speedup on some models. Project currently uses v3 — a separate upgrade worth evaluating.
