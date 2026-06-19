"use client"

import { useEffect, useRef } from "react"
import { useLocalStorage } from "./useLocalStorage"
import type {
  TranscriptDocument,
  DocumentType,
  TranscriptSegment,
  Speaker,
} from "@/lib/types"
import type { JSONContent } from "@tiptap/react"

function createId(): string {
  return `doc-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

function defaultName(type: DocumentType): string {
  const now = new Date()
  const date = now.toLocaleDateString("nl-NL", { day: "numeric", month: "short" })
  const time = now.toLocaleTimeString("nl-NL", { hour: "2-digit", minute: "2-digit" })
  const label = type === "editor" ? "Tekstdocument" : "Segmentdocument"
  return `${label} ${date} ${time}`
}

export interface UseDocumentsReturn {
  documents: TranscriptDocument[]
  currentDocument: TranscriptDocument | null
  createDocument: (type: DocumentType, name?: string) => string
  updateDocument: (id: string, patch: Partial<TranscriptDocument>) => void
  renameDocument: (id: string, name: string) => void
  deleteDocument: (id: string) => void
  openDocument: (id: string) => void
  closeDocument: () => void
}

/**
 * Manages the collection of saved transcript documents plus which one is open.
 * Persists to localStorage and migrates pre-document data on first run.
 */
export function useDocuments(): UseDocumentsReturn {
  const [documents, setDocuments] = useLocalStorage<TranscriptDocument[]>("ltt-documents", [])
  const [currentId, setCurrentId] = useLocalStorage<string | null>("ltt-current-doc", null)
  const [migrated, setMigrated] = useLocalStorage<boolean>("ltt-migrated-v1", false)
  const migrationRan = useRef(false)

  // One-time migration: turn the old single-session localStorage keys
  // (ltt-segments / ltt-editor / ltt-speakers) into initial documents.
  useEffect(() => {
    if (migrated || migrationRan.current) return
    migrationRan.current = true
    if (typeof window === "undefined") return

    try {
      const segmentsRaw = window.localStorage.getItem("ltt-segments")
      const editorRaw = window.localStorage.getItem("ltt-editor")
      const speakersRaw = window.localStorage.getItem("ltt-speakers")

      const legacySegments: TranscriptSegment[] = segmentsRaw ? JSON.parse(segmentsRaw) : []
      const legacyEditor: JSONContent | null = editorRaw ? JSON.parse(editorRaw) : null
      const legacySpeakers: Speaker[] = speakersRaw ? JSON.parse(speakersRaw) : []

      const now = Date.now()
      const migratedDocs: TranscriptDocument[] = []

      // An editor document, if the old editor held any text.
      if (legacyEditor && JSON.stringify(legacyEditor).includes('"text"')) {
        migratedDocs.push({
          id: createId(),
          name: "Geïmporteerd tekstdocument",
          type: "editor",
          createdAt: now,
          updatedAt: now,
          editorContent: legacyEditor,
          segments: [],
          speakers: [],
        })
      }

      // A segments document, if the old segment list had content.
      if (legacySegments.length > 0) {
        migratedDocs.push({
          id: createId(),
          name: "Geïmporteerd segmentdocument",
          type: "segments",
          createdAt: now,
          updatedAt: now,
          editorContent: null,
          segments: legacySegments,
          speakers: legacySpeakers,
        })
      }

      if (migratedDocs.length > 0) {
        setDocuments((prev) => (prev.length === 0 ? migratedDocs : prev))
      }
    } catch (e) {
      console.warn("Document migration failed:", e)
    } finally {
      setMigrated(true)
    }
  }, [migrated, setDocuments, setMigrated])

  const currentDocument = documents.find((d) => d.id === currentId) ?? null

  const createDocument = (type: DocumentType, name?: string): string => {
    const id = createId()
    const now = Date.now()
    const doc: TranscriptDocument = {
      id,
      name: name?.trim() || defaultName(type),
      type,
      createdAt: now,
      updatedAt: now,
      editorContent: null,
      segments: [],
      speakers: [],
    }
    setDocuments((prev) => [doc, ...prev])
    setCurrentId(id)
    return id
  }

  const updateDocument = (id: string, patch: Partial<TranscriptDocument>) => {
    setDocuments((prev) =>
      prev.map((d) => (d.id === id ? { ...d, ...patch, updatedAt: Date.now() } : d))
    )
  }

  const renameDocument = (id: string, name: string) => {
    const trimmed = name.trim()
    if (!trimmed) return
    setDocuments((prev) => prev.map((d) => (d.id === id ? { ...d, name: trimmed } : d)))
  }

  const deleteDocument = (id: string) => {
    setDocuments((prev) => prev.filter((d) => d.id !== id))
    setCurrentId((cur) => (cur === id ? null : cur))
  }

  const openDocument = (id: string) => setCurrentId(id)
  const closeDocument = () => setCurrentId(null)

  return {
    documents,
    currentDocument,
    createDocument,
    updateDocument,
    renameDocument,
    deleteDocument,
    openDocument,
    closeDocument,
  }
}
