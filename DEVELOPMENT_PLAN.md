# Development Plan — Live Transcription Tool

**Created:** 2026-06-19
**Status of code reviewed:** main @ 2ae3a20
**Last updated:** 2026-11-07 (main @ da0b1aa + lint fixes) — see §5 for current status.

This is the roadmap. `PROJECT.md` is the product brief, `TODO.md` holds small
open tasks, `PERFORMANCE_IMPROVEMENTS.md` documents hot-path optimizations
(all three were trimmed to current state on 2026-11-07).

---

## 1. Where the app actually is

A privacy-first, on-device Dutch transcription tool. Everything runs in the
browser; no data leaves the device.

- **Model:** `onnx-community/whisper-large-v3-turbo` (~1.5GB, WebGPU, fp16
  encoder / q4 decoder) in a Web Worker (`app/whisper-worker.ts`).
- **Audio:** AudioWorklet VAD (`public/audio-processor.js`), warm AudioContext,
  serial chunk queue, warmup inference. Solid performance engineering.
- **Two view modes:**
  - **Editor** — TipTap rich text with a custom timestamp node + "unedited" mark.
  - **Segments** — list with per-segment speaker dropdown, split/merge/delete.
- **Already implemented:** export (TXT/DOCX/JSON), browser summarization
  (Chrome API + WebLLM fallback), speaker management, partial localStorage
  persistence. Docs' Phases 2–6 are largely done.

**Decision on the editor-vs-segments question (2026-06-19):** the two modes stay
**independent**. They cannot be kept in two-way sync without crippling the
editor's free-form editing. Instead we persist both and make switching a
deliberate one-way conversion (or lock mode once content exists). See Phase B.

---

## 2. Issues found, by severity

### 🔴 Critical
1. **Editor content is never persisted.** Only `ltt-segments` and `ltt-speakers`
   reach localStorage. The default mode is `editor`, whose content lives only in
   TipTap state → **all transcribed text is lost on reload.**
   - `app/page.tsx:59-60`, `hooks/useLocalStorage.ts`
2. **Production build likely fails.** No `eslint.ignoreDuringBuilds` in
   `next.config.ts`, and there are 2 ESLint **errors**:
   - `no-explicit-any` — `app/whisper-worker.ts:3`
   - `ban-ts-comment` (`@ts-ignore`) — `lib/tiptap-extensions.ts:95`
   - `npm run dev` working does not prove `npm run build` does. Verify.
3. **View-mode switching silently fragments data.** Transcription routes to
   whichever mode is active (`app/page.tsx:340-354`); switching mid-session
   migrates nothing.

### 🟡 Important
4. **Chrome Summarizer API uses the deprecated shape.** `lib/summarization.ts:15-27`
   calls `window.ai.summarizer.capabilities()`; the shipping API is the global
   `Summarizer.availability()` / `Summarizer.create()`. The Chrome path is
   probably dead on current Chrome — only WebLLM fallback works.
5. **Waveform color is invalid CSS.** `components/AudioWaveform.tsx:28-29` uses
   `hsl(var(--primary) / 0.3)`, but `--primary` is **oklch** (`app/globals.css:54`).
   Waveform renders with fallback colors, not theme colors.
6. **Whisper error handling is brutal.** A single transcription failure resets
   the entire model (`app/whisper-worker.ts:174-177`), forcing a full ~1.5GB
   reload. Still no retry.
7. **Advertised keyboard shortcuts don't exist.** CLAUDE.md promises `1-9`
   speaker assignment, `Tab`/`Shift+Tab` navigation, undo/save. None implemented.
8. **1.5GB auto-downloads on mount** with no consent (`app/page.tsx:105`).
9. **Over-aggressive browser gating.** `isChrome()` blocks Edge
   (`app/page.tsx:43`) and the overlay says "Chrome only," despite the WebGPU /
   WebLLM fallback existing.

### 🟢 Minor / debt
- No responsive layout (fixed `w-80` / `w-20` / `w-64` columns).
- 18 ESLint warnings (unused vars, exhaustive-deps).
- Zero tests.
- No recording timer / segment count / duration counter.
- Dead code: `currentRecordingTime` prop, `insertTimestampAtCursor`, unused
  summarization params (`customPrompt`/`_type` in Chrome path).
- Docs (`CLAUDE.md`, `TODO.md`, `PROJECT.md`) describe an obsolete architecture.

---

## 3. Roadmap

Sequenced **stabilize → unify boundaries → polish → extend**.

### Phase A — Stabilize (make it trustworthy) ✅ DONE (2026-06-19)
- [x] **A1.** Persist editor content to localStorage. TipTap JSON via
      `editor.getJSON()` on `onUpdate` → `ltt-editor` store; restored on mount via
      `initialContent`. Debounced by `useLocalStorage`.
- [x] **A2.** Fixed the 2 lint errors (`no-explicit-any` in worker,
      `@ts-ignore`→`@ts-expect-error` in tiptap-extensions). `npm run lint` now
      reports 0 errors; `npm run build` passes.
- [x] **A3.** Worker now retries transcription once before resetting the model;
      full ~1.5GB reset only after all attempts fail.
- [x] **A4.** Waveform resolves theme tokens (`--muted-foreground`/`--primary`)
      to concrete oklch values at runtime instead of the invalid `hsl(var(...))`.

### Phase B — Resolve the editor/segments boundary ✅ DONE, then SUPERSEDED by Phase E
Modes stay independent. Goal: never silently fork data.
Chosen approach: **B3 (lock mode once content exists)** — B2 conversion was
rejected as too lossy on round-trip switches.
**Note:** Phase E (document-based system) removed the in-session mode toggle
entirely, so the B3 lock/clear UI no longer exists — a document's type is fixed
at creation, which dissolves the forking problem at the root.
- [x] **B1.** Both stores persist (A1 covers editor `ltt-editor`; segments
      already persist to `ltt-segments`).
- [x] **B3.** The view toggle locks once the active view holds content: the
      other tab is `disabled` with an explanatory tooltip, and a "Nieuwe sessie"
      action (with confirm dialog) clears both stores + the live editor to
      unlock. Speakers are preserved. Empty-text TipTap docs don't count as
      content (`isEditorContentEmpty`).
- [ ] **B2.** (Not pursued) One-way conversion on switch — revisit only if users
      ask to carry content between views.

### Phase C — Polish UX (partially done 2026-06-19)
- [x] **C1.** Resolved by removing the claim: CLAUDE.md now states there are no
      `1-9` / `Tab` shortcuts (speaker assignment is dropdown-only). Only
      Ctrl/Cmd+Enter (split) exists.
- [x] **C2.** Mount-time auto-download replaced with a one-click "Download model
      (~1,5 GB)" consent gate. A `ltt-model-ready` flag remembers prior
      downloads so returning users auto-load from cache and skip the gate.
- [~] **C3.** Browser gating relaxed to WebGPU feature-detection (done). Chrome
      Summarizer API modernization *not* done — deferred (needs Chrome AI to
      verify; current WebLLM fallback still works).
- [x] **C4.** Recording timer (M:SS) + live word/segment count added; layout
      now stacks responsively below `lg` (editor formatting toolbar hidden on
      mobile as a known trade-off).

### Phase D — Extend
- [x] **D1.** Multi-document management — delivered as Phase E (below).
- [ ] **D2.** Tests for pure logic: export, speaker color, hallucination filters,
      VAD constant math, document migration.
- [x] **D3.** Docs synced (2026-06-20): `CLAUDE.md` rewritten to the document-based
      architecture (refreshed again 2026-11-07, when `TODO.md` / `PROJECT.md` /
      `PERFORMANCE_IMPROVEMENTS.md` were trimmed to current state); originally marked
      outdated with pointers to the current docs.

### Phase E — Document-based system ✅ DONE (2026-06-19)
Pivot: instead of one session that toggles between editor/segments, the app is
now a library of **documents**. A document's **type is chosen at creation and
fixed** (text vs. segments), which dissolves the editor/segments forking problem
(and removes the Phase B mode-lock).
- [x] `TranscriptDocument` model + `DocumentType` ([lib/types.ts](lib/types.ts)).
- [x] `useDocuments` hook ([hooks/useDocuments.ts](hooks/useDocuments.ts)) —
      collection + current id in localStorage, CRUD, and one-time migration of
      legacy `ltt-segments` / `ltt-editor` / `ltt-speakers` into documents.
- [x] `DocumentLibrary` ([components/DocumentLibrary.tsx](components/DocumentLibrary.tsx)) —
      home view: create (text/segments), open, rename, delete.
- [x] `DocumentWorkspace` ([components/DocumentWorkspace.tsx](components/DocumentWorkspace.tsx)) —
      the editing UI bound to one fixed-type document, with a back button; no
      mode toggle. Speakers are per-document.
- [x] `app/page.tsx` slimmed to: load model once (app-level, so switching docs
      never reloads the 1.5GB model) + route between library and workspace.

**Follow-ups / known gaps:**
- Whole-documents array is persisted on every keystroke (debounced). Fine for a
  handful of docs; switch to per-document keys if it grows.
- No in-app rename from the workspace (rename lives in the library).
- Editor formatting toolbar still hidden on mobile (from Phase C).

---

### Phase F — Model upgrades (in progress, 2026-08-23)

- [x] **F1.** Transformers.js v3 → v4; package manager npm → pnpm.
- [x] **F2.** Pluggable `TranscriptionEngine` in the worker (`whisper` / `voxtral`),
      selected by `ASR_ENGINE` in `lib/constants.ts`.
- [ ] **F3.** A/B test Voxtral Mini 3B (currently active) against Whisper on real
      Dutch audio; pick the default. Next candidate: Cohere Transcribe. See
      [MODELS.md](MODELS.md).
- [ ] **F4.** Re-test Turbopack on Transformers.js v4 (drop `--webpack` if it works).

---

## 4. Lint regression fixed (2026-11-07)

`pnpm lint` had regressed to 11 errors (stricter React Compiler `react-hooks`
rules). Now 0 errors; `tsc` and `pnpm build` pass.

- `EditorFormatting` / `EditorOutline` read `editorRef.current` in effect deps
  (also a latent bug: they only noticed the editor by accident of a parent
  re-render). The TipTap `editor` is now lifted into `DocumentWorkspace` state
  (`TranscriptEditor` `onEditorChange`) and read via `useEditorState`.
- `useLocalStorage` rewritten on `useSyncExternalStore` (no setState-in-effect).
- shadcn `useIsMobile` → `useSyncExternalStore`; `SidebarMenuSkeleton` random
  width → `useState` lazy init.

---

## 5. Current status & next up (2026-11-07)

Phases A, B (superseded), C, E done; F in progress. Open, roughly in priority order:

1. **F3** — finish the Voxtral vs Whisper comparison.
2. **C3 remainder** — modernize the Chrome Summarizer path (`window.ai.summarizer`
   → global `Summarizer`); only the WebLLM fallback works today.
3. **D2** — tests for pure logic (export, speaker colours, hallucination filters,
   document migration). There are still zero tests.
4. **Legacy re-import** — `useDocuments`' migration effect can see the
   server-snapshot `migrated = false` on first render, so if a user deletes all
   documents while legacy `ltt-segments` / `ltt-editor` keys still exist, those
   are re-imported on the next load. Fix: read the guard from localStorage
   directly, or remove the legacy keys after migrating.
5. Phase E follow-ups (per-document storage keys, in-workspace rename, mobile
   formatting toolbar) and the remaining 6 lint warnings.
