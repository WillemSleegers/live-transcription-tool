/**
 * Type definitions for transcription segments, speakers, and documents
 */

import type { JSONContent } from "@tiptap/react"

export interface TranscriptSegment {
  id: string
  text: string
  speaker: number | null // null = unassigned
  timestamp: number // absolute timestamp (Date.now())
  isEdited: boolean // whether user has edited this segment
  createdAt: number // timestamp when segment was created
}

export interface Speaker {
  id: number
  name: string // "Speaker 1" or custom name
  color: string // for visual coding
}

/**
 * A document's type is chosen at creation and never changes. A "editor"
 * document is a single rich-text transcript; a "segments" document is a
 * speaker-segmented list. This makes the two editing models mutually exclusive
 * per document, so transcription can never fork between them.
 */
export type DocumentType = "editor" | "segments"

/**
 * A saved transcription document. Holds the content for its `type`; the other
 * type's fields stay empty/null.
 */
export interface TranscriptDocument {
  id: string
  name: string
  type: DocumentType
  createdAt: number
  updatedAt: number
  editorContent: JSONContent | null // used when type === "editor"
  segments: TranscriptSegment[] // used when type === "segments"
  speakers: Speaker[] // used when type === "segments"
}

/** @deprecated Superseded by per-document `DocumentType`. */
export type ViewMode = "editor" | "segments"
