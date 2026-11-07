# CLAUDE.md

## Project Overview

A **privacy-focused live audio transcription web app** built with Next.js, React, TypeScript, and Tailwind CSS. All transcription and summarization happen **on-device in the browser** — no data leaves the user's device.

### Core functionality

- **On-device transcription** via Transformers.js v4 + WebGPU, with a swappable engine: Whisper large-v3-turbo or Voxtral Mini 3B (currently Voxtral, being A/B tested — see [MODELS.md](MODELS.md))
- **Document-based**: the app is a library of saved transcripts; each document is either a rich-text **editor** document or a speaker-segmented **segments** document. A document's type is chosen at creation and never changes.
- **Near-real-time** transcription via AudioWorklet VAD chunking
- **Browser-based AI summarization** (Chrome Summarizer API + WebLLM fallback)
- **Export** to TXT, JSON, and DOCX
- **localStorage persistence** for documents

### Primary language

Dutch (`nl`). UI copy is in Dutch.

## Architecture

### The document model

The app revolves around `TranscriptDocument` (see [lib/types.ts](lib/types.ts)). A document's **`type` (`"editor"` | `"segments"`) is fixed at creation** — there is intentionally **no in-app conversion or mode switching** because the two document types cannot be converted without loss of information.

### App shell and routing

[app/providers.tsx](app/providers.tsx) (`Providers`, mounted in [app/layout.tsx](app/layout.tsx)) holds the app-level state, exposed via `useApp()`:

- Loads the ASR model **once** at app level (so navigating between documents never reloads the model).
- Auto-loads the model **only if it is already in the browser's Cache Storage** (`isModelCached()`); first-time users start the download themselves. No surprise download.
- Detects WebGPU via `useSyncExternalStore` (SSR-safe, no effect/setState).
- Owns the document collection (`useDocuments`).

Routes (App Router, all client components):

- `/` — [app/page.tsx](app/page.tsx) → [components/DocumentLibrary.tsx](components/DocumentLibrary.tsx) (home: create / open / rename / delete)
- `/doc/[id]` — [app/doc/[id]/page.tsx](app/doc/[id]/page.tsx) → [components/DocumentWorkspace.tsx](components/DocumentWorkspace.tsx) (editing UI for one fixed-type document). Renders nothing until the document is found.

### Data flow for transcription

1. `ControlDock` record toggle → `DocumentWorkspace` `startRecording()` (`useAudioCapture`).
2. `useAudioCapture` runs VAD in the AudioWorklet ([public/audio-processor.js](public/audio-processor.js)); emits 2–10s audio chunks.
3. Chunks are queued serially and sent to the Web Worker via `transcribe()`.
4. [app/whisper-worker.ts](app/whisper-worker.ts) runs the active engine on WebGPU, filters hallucinations, returns text (with a 1-retry-then-reset error policy).
5. `DocumentWorkspace.handleAudioChunk` routes the text by document type: `editor` → `editorRef.appendText()`; `segments` → append a new `TranscriptSegment`.
6. Changes flow back up via `onUpdateDocument(patch)` → `useDocuments.updateDocument` → debounced localStorage write.

## Important notes

### React Compiler enabled (CRITICAL)

`reactCompiler: true` in [next.config.ts](next.config.ts). **Do NOT add `React.memo()`, `useMemo()`, or `useCallback()` for performance** — the compiler handles memoization. (You'll see plain handler functions in `DocumentWorkspace`; that's intentional.) Manual optimization is only appropriate for algorithmic/data-structure changes, debouncing, or direct DOM/Web-API work (AudioWorklet, ProseMirror transactions) — not React-level memoization.

### ⚠️ Webpack, not Turbopack (CRITICAL)

Dev and build use `--webpack`. Transformers.js v3 had Turbopack compatibility issues in Web Workers (`process.env` undefined); this has **not been re-tested since the v4 upgrade**. [app/whisper-worker.ts](app/whisper-worker.ts) also includes a `process.env` polyfill. Keep `--webpack` until Turbopack is verified to work (see Transformers.js issue #1026).

[next.config.ts](next.config.ts) also aliases `sharp$`/`onnxruntime-node$` to false and strips `node:` prefixes for browser builds.

### Tailwind CSS v4

- Theme via `@theme inline` in [app/globals.css](app/globals.css) (no `tailwind.config.js`).
- Tokens are **OKLCH**, not HSL. Canvas consumers (WaveSurfer) can't use `var(--token)` — resolve to a concrete value with `getComputedStyle` (see `AudioWaveform`).
- Dark mode via `@custom-variant dark`.

### shadcn/ui

- Config: [components.json](components.json) (style "new-york", icons lucide-react). Add components with `npx shadcn@latest add <name>`.

### ESLint

- Flat config ([eslint.config.mjs](eslint.config.mjs)), Next core-web-vitals + TypeScript.
- `pnpm lint` is expected to report **0 errors** (a few warnings remain).
- The React Compiler `react-hooks` rules are errors, notably:
  - **synchronous `setState` inside an effect** — prefer `useSyncExternalStore` / lazy init (see `useWebGPUSupported` in [app/providers.tsx](app/providers.tsx), `useLocalStorage`, `useIsMobile`).
  - **reading `ref.current` during render** (including in effect dependency arrays). For the TipTap editor, components receive the `editor` instance as a prop (lifted into `DocumentWorkspace` state via `TranscriptEditor`'s `onEditorChange`) and subscribe with TipTap's `useEditorState` — see `EditorFormatting` / `EditorOutline`. `editorRef` (the imperative handle) is only for event handlers like `appendText`.

## Data models

```typescript
type DocumentType = "editor" | "segments"

interface TranscriptDocument {
  id: string
  name: string
  type: DocumentType // fixed at creation
  createdAt: number
  updatedAt: number
  editorContent: JSONContent | null // used when type === "editor" (TipTap JSON)
  segments: TranscriptSegment[] // used when type === "segments"
  speakers: Speaker[] // per-document; used when type === "segments"
}

interface TranscriptSegment {
  id: string
  text: string
  speaker: number | null // speaker id, null = unassigned
  timestamp: number // absolute (Date.now())
  isEdited: boolean
  createdAt: number
}

interface Speaker {
  id: number
  name: string
  color: string // generated via getSpeakerColor() (golden-angle HSL→hex)
}
```

### localStorage keys

- `ltt-documents` — the full document collection (content included; rewritten debounced on edits)
- `ltt-migrated-v1` — one-time migration guard
- The open document lives in the URL (`/doc/[id]`), not in localStorage.
- Access goes through [hooks/useLocalStorage.ts](hooks/useLocalStorage.ts): a module-level cache per key + `useSyncExternalStore`. Server render and hydration see `initialValue`; the stored value takes over right after. Writes are debounced (500ms).
- Legacy keys `ltt-segments` / `ltt-editor` / `ltt-speakers` are migrated into documents on first run by `useDocuments`, then left in place.

## Key features & patterns

### Model loading (non-blocking)

- Model: set by `ASR_ENGINE` in [lib/constants.ts](lib/constants.ts) — `onnx-community/whisper-large-v3-turbo` (~1.5GB; encoder fp16, decoder q4) or `onnx-community/Voxtral-Mini-3B-2507-ONNX` (currently active). WebGPU. Cached in browser Cache Storage by Transformers.js.
- The app is **usable while the model downloads** — only recording is gated on it. Status + download live in the `ControlDock`.
- Warmup inference runs once after load to compile shaders.

### Transcription engine (worker)

- [app/whisper-worker.ts](app/whisper-worker.ts) defines a small `TranscriptionEngine` interface (`load` / `transcribe` / `reset`) with two implementations — `WhisperEngine` (`AutoTokenizer`/`AutoProcessor`/`WhisperForConditionalGeneration`) and `VoxtralEngine` (`VoxtralProcessor`/`VoxtralForConditionalGeneration`, transcription selected via a `[TRANSCRIBE]` chat-template instruction rather than a `generate()` option). The active engine is chosen once at module load from `ASR_ENGINE` in [lib/constants.ts](lib/constants.ts) — switching models is a one-line constant change, nothing outside the worker needs to know which engine is active. Language `nl` for both.
- Error policy: **retry a chunk once**, only resetting the whole model after repeated failure (a reset forces a full reload).
- Hallucination filtering in both the worker and `DocumentWorkspace.handleAudioChunk`.
- Engine internals (`tokenizer`/`processor`/`model`) are typed `any` (with eslint-disable) — Transformers.js union return types are awkward to type; runtime is correct.
- This engine seam only covers one-shot "chunk in → text out" models. A genuinely streaming model (continuous audio, incremental token output) doesn't fit `transcribe(chunk): Promise<string>` and would need its own audio-capture path alongside `useAudioCapture`, not a third `TranscriptionEngine` — see MODELS.md.

### AudioWorklet VAD

- [public/audio-processor.js](public/audio-processor.js) runs VAD off the main thread. Tunables in [lib/constants.ts](lib/constants.ts): `SPEECH_THRESHOLD` 0.04, `SILENCE_DURATION_MS` 1000, min/max chunk 2000/10000ms, 16kHz, 10MB buffer cap.
- AudioContext is kept warm (suspended, not closed) between recordings.

### Segments editing

Segment documents support: per-segment **speaker dropdown**, **split** (Ctrl/Cmd+Enter at cursor), **merge** with next, **delete** (confirm), and inline `contentEditable` text. There are **no** `1-9` / `Tab` keyboard shortcuts — speaker assignment is dropdown-only.

### Summarization

[lib/summarization.ts](lib/summarization.ts): tries Chrome Summarizer API, falls back to WebLLM (`Llama-3.2-1B`). Note: the Chrome path uses an **older `window.ai.summarizer` API shape** and may not work on current Chrome — the WebLLM fallback is the reliable path. Modernizing this is an open task.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
