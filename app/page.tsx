"use client"

import { useEffect, useSyncExternalStore } from "react"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { useWhisperTranscription } from "@/hooks/useWhisperTranscription"
import { useDocuments } from "@/hooks/useDocuments"
import { useLocalStorage } from "@/hooks/useLocalStorage"
import { DocumentLibrary } from "@/components/DocumentLibrary"
import { DocumentWorkspace } from "@/components/DocumentWorkspace"
import { ModelStatusPill } from "@/components/ModelStatusPill"
import { WHISPER_MODEL_SIZE, TRANSCRIPTION_LANGUAGE } from "@/lib/constants"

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

export default function Home() {
  const isWebGPUSupported = useWebGPUSupported()
  // Remember whether the model was downloaded before, so returning users skip the
  // download gate and load straight from the browser cache.
  const [modelEverLoaded, setModelEverLoaded] = useLocalStorage<boolean>("ltt-model-ready", false)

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

  // Auto-load the model only if it was already downloaded before (cached).
  // First-time users start the download themselves and can browse meanwhile.
  useEffect(() => {
    if (modelEverLoaded) {
      loadModel()
    }
  }, [loadModel, modelEverLoaded])

  // Once the model has loaded successfully, remember it for next time.
  useEffect(() => {
    if (isModelLoaded) {
      setModelEverLoaded(true)
    }
  }, [isModelLoaded, setModelEverLoaded])

  return (
    <>
      {/* Model status — one fixed pill, identical position on every view */}
      <ModelStatusPill
        isModelLoaded={isModelLoaded}
        isModelLoading={isModelLoading}
        loadingProgress={loadingProgress}
        isWebGPUSupported={isWebGPUSupported}
        onDownload={loadModel}
      />

      {/* Model errors (non-blocking) */}
      {whisperError && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 w-full max-w-md px-4">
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
          isModelLoaded={isModelLoaded}
        />
      ) : (
        <DocumentLibrary
          documents={documents}
          onOpen={openDocument}
          onCreate={createDocument}
          onRename={renameDocument}
          onDelete={deleteDocument}
        />
      )}
    </>
  )
}
