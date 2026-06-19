"use client"

import { useEffect, useSyncExternalStore } from "react"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { useWhisperTranscription } from "@/hooks/useWhisperTranscription"
import { useDocuments } from "@/hooks/useDocuments"
import { DocumentLibrary } from "@/components/DocumentLibrary"
import { DocumentWorkspace } from "@/components/DocumentWorkspace"
import { WHISPER_MODEL_SIZE, TRANSCRIPTION_LANGUAGE, WHISPER_MODEL_NAME } from "@/lib/constants"

// WebGPU is required for on-device Whisper (transformers.js `device: 'webgpu'`).
// Read it via useSyncExternalStore so it's true during SSR and the real value on
// the client — no effect / setState, no hydration mismatch. Gate on the actual
// capability rather than sniffing for a specific browser.
const subscribeNever = () => () => {}
function useWebGPUSupported(): boolean {
  return useSyncExternalStore(
    subscribeNever,
    () => "gpu" in navigator,
    () => true
  )
}

// Has the model already been downloaded into the browser's Cache Storage?
// Lets us auto-load a cached model without triggering a fresh ~1.5GB download.
async function isModelCached(): Promise<boolean> {
  try {
    if (typeof caches === "undefined") return false
    const modelKey = WHISPER_MODEL_NAME.split("/").pop() ?? WHISPER_MODEL_NAME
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

export default function Home() {
  const isWebGPUSupported = useWebGPUSupported()

  const {
    isModelLoading,
    isModelLoaded,
    loadingProgress,
    error: whisperError,
    loadModel,
    transcribe,
  } = useWhisperTranscription(WHISPER_MODEL_SIZE, TRANSCRIPTION_LANGUAGE)

  const {
    documents,
    currentDocument,
    createDocument,
    updateDocument,
    renameDocument,
    deleteDocument,
    openDocument,
    closeDocument,
  } = useDocuments()

  // Auto-load only if the model is already cached in this browser. First-time
  // users start the download themselves via the control dock.
  useEffect(() => {
    let cancelled = false
    isModelCached().then((cached) => {
      if (cached && !cancelled) loadModel()
    })
    return () => {
      cancelled = true
    }
  }, [loadModel])

  const modelStatus = {
    isModelLoaded,
    isModelLoading,
    loadingProgress,
    isWebGPUSupported,
    onDownloadModel: loadModel,
  }

  return (
    <>
      {/* Model errors (non-blocking) */}
      {whisperError && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 w-full max-w-md px-4">
          <Alert variant="destructive">
            <AlertDescription>{whisperError}</AlertDescription>
          </Alert>
        </div>
      )}

      {/* Library vs. open document — both usable while the model downloads */}
      {currentDocument ? (
        <DocumentWorkspace
          key={currentDocument.id}
          document={currentDocument}
          onUpdateDocument={(patch) => updateDocument(currentDocument.id, patch)}
          onClose={closeDocument}
          transcribe={transcribe}
          {...modelStatus}
        />
      ) : (
        <DocumentLibrary
          documents={documents}
          onOpen={openDocument}
          onCreate={createDocument}
          onRename={renameDocument}
          onDelete={deleteDocument}
          {...modelStatus}
        />
      )}
    </>
  )
}
