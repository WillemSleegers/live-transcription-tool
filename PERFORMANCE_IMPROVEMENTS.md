# Performance Notes

Deliberate optimizations in the transcription hot path that are still in the code.
They look like things you could "simplify" — don't, without measuring. For the
overall architecture see [CLAUDE.md](CLAUDE.md).

## 1. Text insertion uses a raw ProseMirror transaction

**Where:** `appendText` in [components/TranscriptEditor.tsx](components/TranscriptEditor.tsx)

Transcribed text is appended with a single `state.tr`, `tr.insertText(text, pos, pos, marks)`
and `editor.view.dispatch(tr)`, with the `unedited` (and optional timestamp) marks created
once up front. The TipTap `.chain().command(...)` API caused visible lag on every append.
The transaction sets the `preventUneditedRemoval` meta so the `UneditedMark` plugin
leaves freshly inserted text highlighted.

## 2. The `UneditedMark` plugin only scans what changed

**Where:** `appendTransaction` in [lib/tiptap-extensions.ts](lib/tiptap-extensions.ts)

The plugin that removes the "unedited" highlight when the user edits text:

- returns early unless a transaction has `docChanged` (cursor/selection moves are ignored);
- computes the changed range from the transaction steps' maps;
- runs `nodesBetween` over that range only, not the whole document or selection.

Previously every cursor movement triggered a scan, which got slow on long transcripts.

## 3. Speech-indicator state is debounced

**Where:** the `audioLevel` message handler in [hooks/useAudioCapture.ts](hooks/useAudioCapture.ts)

The AudioWorklet posts an audio level per 128-frame block (~125 messages/s at 16 kHz).
`setHasSpeech` is only called when the value actually changes, and then through a
150 ms debounce (tracked in `lastSpeechStateRef` / `speechDebounceTimerRef`, cleared on
stop). This cuts re-renders from ~125/s to a handful per second while the indicator
still feels instant.

## General rules

- **No `React.memo` / `useMemo` / `useCallback`** for render performance — the React
  Compiler handles memoization (see CLAUDE.md).
- High-frequency values that don't need to re-render go in **refs**, not state
  (e.g. `recordingStartTimeRef` in `DocumentWorkspace`).
- Debounce high-frequency state updates and **clear pending timers** on stop/unmount.
- Prefer direct ProseMirror transactions over TipTap chains in hot paths.
