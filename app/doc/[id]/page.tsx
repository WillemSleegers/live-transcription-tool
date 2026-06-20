"use client"

import { use } from "react"
import { useRouter } from "next/navigation"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { useApp } from "@/app/providers"
import { DocumentWorkspace } from "@/components/DocumentWorkspace"

export default function DocPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const router = useRouter()
  const {
    documents,
    updateDocument,
    transcribe,
    isModelLoaded,
    isModelLoading,
    loadingProgress,
    isWebGPUSupported,
    loadModel,
    whisperError,
  } = useApp()

  const document = documents.find((d) => d.id === id) ?? null

  // Documents load from localStorage after mount; render nothing until available.
  if (!document) return null

  return (
    <>
      {whisperError && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 w-full max-w-md px-4">
          <Alert variant="destructive">
            <AlertDescription>{whisperError}</AlertDescription>
          </Alert>
        </div>
      )}
      <DocumentWorkspace
        key={id}
        document={document}
        onUpdateDocument={(patch) => updateDocument(id, patch)}
        onClose={() => router.push("/")}
        transcribe={transcribe}
        isModelLoaded={isModelLoaded}
        isModelLoading={isModelLoading}
        loadingProgress={loadingProgress}
        isWebGPUSupported={isWebGPUSupported}
        onDownloadModel={loadModel}
      />
    </>
  )
}
