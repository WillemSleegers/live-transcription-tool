"use client"

import { useEffect, useSyncExternalStore } from "react"
import { Loader2, Download } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { useWhisperTranscription } from "@/hooks/useWhisperTranscription"
import { useDocuments } from "@/hooks/useDocuments"
import { useLocalStorage } from "@/hooks/useLocalStorage"
import { DocumentLibrary } from "@/components/DocumentLibrary"
import { DocumentWorkspace } from "@/components/DocumentWorkspace"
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
  // First-time users get a consent gate instead of a surprise ~1.5GB download.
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
      {/* Model errors */}
      {whisperError && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 w-full max-w-md px-4">
          <Alert variant="destructive">
            <AlertDescription>{whisperError}</AlertDescription>
          </Alert>
        </div>
      )}

      {/* Model Loading / Download Gate Overlay */}
      {!isModelLoaded && (
        <div className="fixed inset-0 bg-background/95 backdrop-blur-sm z-40 flex items-center justify-center p-4">
          <div className="text-center space-y-4 max-w-md">
            {isModelLoading ? (
              <>
                <Loader2 className="h-12 w-12 animate-spin mx-auto text-primary" />
                <div className="space-y-1">
                  <p className="text-lg font-medium">Model wordt geladen...</p>
                  <p className="text-sm text-muted-foreground">{loadingProgress}%</p>
                </div>
              </>
            ) : (
              <>
                <Download className="h-12 w-12 mx-auto text-primary" />
                <div className="space-y-1">
                  <p className="text-lg font-medium">AI-model downloaden</p>
                  <p className="text-sm text-muted-foreground">
                    Eenmalige download (~1,5 GB). Daarna wordt het model lokaal in je
                    browser opgeslagen en werkt de app offline. Er worden geen gegevens
                    verzonden.
                  </p>
                </div>
                <Button size="lg" onClick={() => loadModel()} disabled={!isWebGPUSupported}>
                  <Download className="mr-2 h-5 w-5" />
                  Download model
                </Button>
              </>
            )}
            {!isWebGPUSupported && (
              <Alert variant="destructive" className="max-w-md mx-auto">
                <AlertDescription>
                  Deze applicatie vereist een browser met WebGPU-ondersteuning (zoals Chrome of Edge).
                </AlertDescription>
              </Alert>
            )}
          </div>
        </div>
      )}

      {/* Library vs. open document */}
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
