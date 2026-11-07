# Project Brief: Privacy-Focused Live Transcription

What the product is and the promises it makes. For architecture and code conventions
see [CLAUDE.md](CLAUDE.md); for status and roadmap see
[DEVELOPMENT_PLAN.md](DEVELOPMENT_PLAN.md); for model research see [MODELS.md](MODELS.md).

## Goal

A web app for live transcription of Dutch speech — meetings, interviews,
conversations — where you can correct the text and label speakers while it is being
transcribed. **Everything runs on-device in the browser; no audio or text ever leaves
the user's device.**

## Privacy guarantees

These are product requirements, not implementation details. Don't add anything that
breaks them.

- All transcription happens on-device (Transformers.js + WebGPU).
- All summarization happens on-device (Chrome built-in AI or WebLLM).
- No data sent to any server, no API keys, no tracking.
- Works offline once the models are downloaded.
- Transcripts live only in the browser's localStorage; models in the browser cache.

## What the app does

- **Document library.** Each transcript is a document; its type is chosen at creation
  and never changes:
  - **Text document** — one continuous rich-text transcript (headings, lists, bold/italic).
  - **Segment document** — separate segments per utterance, each with a speaker and
    timestamp; split, merge, delete, assign speakers.
- **Live transcription** in short chunks (2–10 s, split at pauses), appended to the open
  document while you keep editing. Freshly transcribed, unedited text is highlighted.
- **Summarization** of a transcript, optionally with a custom prompt.
- **Export** to TXT, DOCX and JSON.
- Dutch (`nl`) UI and transcription language.

## User flow

1. Open the app → document library. First time: download the speech model (one click,
   no automatic download). Afterwards it loads from cache automatically.
2. Create a text or segment document.
3. Record. Text appears every few seconds; fix mistakes and assign speakers as you go.
4. Stop, review, summarize and/or export. Documents are saved automatically.

## Requirements

- **Browser:** WebGPU is required for transcription (recent Chrome or Edge; Safari/Firefox
  as their WebGPU support allows). The Chrome Summarizer API path is optional; WebLLM is
  the fallback.
- **Hardware:** a GPU with enough memory for the active model — Whisper large-v3-turbo
  (~1.5 GB download) or Voxtral Mini 3B (larger). 16 GB RAM recommended.

## Ideas not (yet) built

From the original spec and later notes — none are committed to.

- Smart focus: focus a new segment only if the user isn't already editing; "new segments"
  indicator with scroll-to.
- Smart speaker default: new segments inherit the last assigned speaker.
- Keyboard speaker assignment (`1`–`9`) and jumping between unassigned segments.
- Multiple summary types (key points, TL;DR, headline).
- Virtualized segment list for very long transcripts.
- Audio playback synchronized with the transcript.
- Search within and across transcripts.
- Transcribing uploaded audio files.
- Automatic speaker diarization, once a browser-ready model exists.
- Dark mode toggle (the CSS already supports dark mode).
- Languages beyond Dutch.
