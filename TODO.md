# TODO

Small open tasks that aren't on the roadmap. Larger work (model A/B test, Chrome
Summarizer modernization, tests, storage) lives in
[DEVELOPMENT_PLAN.md](DEVELOPMENT_PLAN.md) §5.

## UX

- [ ] **Tune `SPEECH_THRESHOLD` for noisy rooms.** Currently 0.04 in
      [lib/constants.ts](lib/constants.ts); may trigger on background noise or miss
      quiet speakers. Test in a real meeting room.
- [ ] **Decide whether VAD settings belong in the UI.** Speech threshold, silence
      duration (1000 ms) and min/max chunk (2 s / 10 s) are constants today. Could go in
      the existing Settings dialog — or stay hidden for simplicity.
- [ ] **Short onboarding/help.** What the two document types are, that the model
      downloads once, that highlighted text is unedited, Ctrl/Cmd+Enter to split a
      segment.

## Accessibility

- [ ] **Accessibility pass on custom controls.** No `aria-label`s outside the shadcn
      primitives yet: icon-only buttons (formatting, segment actions, record), live
      announcements for new transcription text, focus management after split/merge/delete.

## Tech debt

- [ ] **Clear the remaining 6 ESLint warnings** (`pnpm lint`): unused params in
      `lib/summarization.ts` and `public/audio-processor.js`, exhaustive-deps in
      `AudioWaveform` and `useWhisperTranscription`.
- [ ] **Blocked upgrades to revisit:** ESLint 10 (waiting on `eslint-plugin-react`,
      `-import`, `-jsx-a11y` via `eslint-config-next`) and TypeScript 7 (waiting on
      `@typescript-eslint`, which supports < 6.1).
