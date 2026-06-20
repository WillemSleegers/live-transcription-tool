import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"
import type { Editor } from "@tiptap/core"
import type { JSONContent } from "@tiptap/react"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * Concatenate all text in a TipTap document. Used for word counts and to detect
 * whether an editor document holds any real content.
 */
function getEditorText(content: JSONContent | null | undefined): string {
  if (!content) return ""
  let text = ""
  const walk = (node: JSONContent) => {
    if (node.type === "text" && node.text) text += node.text + " "
    node.content?.forEach(walk)
  }
  walk(content)
  return text.trim()
}

/** Count words in an editor document. */
export function getEditorWordCount(content: JSONContent | null | undefined): number {
  const text = getEditorText(content)
  return text ? text.split(/\s+/).length : 0
}

/** Format a millisecond duration as M:SS. */
export function formatDuration(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000))
  const m = Math.floor(totalSec / 60)
  const s = totalSec % 60
  return `${m}:${s.toString().padStart(2, "0")}`
}

/**
 * Calculate overall download progress weighted by file size
 * @param fileProgress Map of file names to their download progress (loaded/total bytes)
 * @returns Progress percentage (0-100)
 */
export function calculateWeightedProgress(
  fileProgress: Map<string, { loaded: number; total: number }>
): number {
  const files = Array.from(fileProgress.values());

  if (files.length === 0) {
    return 0;
  }

  const totalBytes = files.reduce((sum, f) => sum + f.total, 0);
  const loadedBytes = files.reduce((sum, f) => sum + f.loaded, 0);

  return totalBytes > 0 ? Math.round((loadedBytes / totalBytes) * 100) : 0;
}

/** Return the `unedited` mark's timestamp at the current cursor, or null if none. */
export function getTimestampAtCursor(editor: Editor): number | null {
  const { from } = editor.state.selection
  let timestampMs: number | null = null
  editor.state.doc.nodesBetween(from, from, (node) => {
    const uneditedMark = node.marks.find((mark) => mark.type.name === "unedited")
    if (uneditedMark && uneditedMark.attrs.time != null) {
      timestampMs = uneditedMark.attrs.time
    }
  })
  return timestampMs
}

/**
 * Format timestamp for display (HH:MM:SS)
 * @param timestamp Unix timestamp in milliseconds (from Date.now())
 * @returns Formatted time string
 */
export function formatTimestamp(timestamp: number): string {
  const date = new Date(timestamp)
  const hours = date.getHours().toString().padStart(2, '0')
  const minutes = date.getMinutes().toString().padStart(2, '0')
  const seconds = date.getSeconds().toString().padStart(2, '0')
  return `${hours}:${minutes}:${seconds}`
}
