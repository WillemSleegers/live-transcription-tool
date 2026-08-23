"use client"

import { createContext, useContext, useEffect, useSyncExternalStore } from "react"
import { useWhisperTranscription } from "@/hooks/useWhisperTranscription"
import { useDocuments } from "@/hooks/useDocuments"
import { ASR_ENGINE, TRANSCRIPTION_LANGUAGE, WHISPER_MODEL_NAME, VOXTRAL_MODEL_NAME } from "@/lib/constants"
import type { TranscriptDocument, DocumentType } from "@/lib/types"

const ACTIVE_MODEL_NAME = ASR_ENGINE === "voxtral" ? VOXTRAL_MODEL_NAME : WHISPER_MODEL_NAME

const subscribeNever = () => () => {}

function useWebGPUSupported(): boolean {
  return useSyncExternalStore(
    subscribeNever,
    () => "gpu" in navigator,
    () => true
  )
}

async function isModelCached(): Promise<boolean> {
  try {
    if (typeof caches === "undefined") return false
    const modelKey = ACTIVE_MODEL_NAME.split("/").pop() ?? ACTIVE_MODEL_NAME
    const cacheNames = await caches.keys()
    for (const name of cacheNames) {
      const cache = await caches.open(name)
      const keys = await cache.keys()
      if (keys.some((req) => req.url.includes(modelKey))) return true
    }
  } catch {
    // Cache Storage unavailable — treat as not cached.
  }
  return false
}

interface AppContextValue {
  isModelLoaded: boolean
  isModelLoading: boolean
  loadingProgress: number
  whisperError: string | null
  isWebGPUSupported: boolean
  loadModel: () => void
  transcribe: (audioData: Float32Array) => Promise<string>
  documents: TranscriptDocument[]
  createDocument: (type: DocumentType, name?: string) => string
  updateDocument: (id: string, patch: Partial<TranscriptDocument>) => void
  renameDocument: (id: string, name: string) => void
  deleteDocument: (id: string) => void
}

const AppContext = createContext<AppContextValue | null>(null)

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error("useApp must be used within Providers")
  return ctx
}

export function Providers({ children }: { children: React.ReactNode }) {
  const isWebGPUSupported = useWebGPUSupported()

  const {
    isModelLoading,
    isModelLoaded,
    loadingProgress,
    error: whisperError,
    loadModel,
    transcribe,
  } = useWhisperTranscription(undefined, TRANSCRIPTION_LANGUAGE)

  const { documents, createDocument, updateDocument, renameDocument, deleteDocument } = useDocuments()

  useEffect(() => {
    let cancelled = false
    isModelCached().then((cached) => {
      if (cached && !cancelled) loadModel()
    })
    return () => { cancelled = true }
  }, [loadModel])

  return (
    <AppContext.Provider value={{
      isModelLoaded,
      isModelLoading,
      loadingProgress,
      whisperError,
      isWebGPUSupported,
      loadModel,
      transcribe,
      documents,
      createDocument,
      updateDocument,
      renameDocument,
      deleteDocument,
    }}>
      {children}
    </AppContext.Provider>
  )
}
