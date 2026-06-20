"use client"

import { useRouter } from "next/navigation"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { useApp } from "./providers"
import { DocumentLibrary } from "@/components/DocumentLibrary"

export default function Home() {
  const router = useRouter()
  const {
    documents,
    createDocument,
    renameDocument,
    deleteDocument,
    isModelLoaded,
    isModelLoading,
    loadingProgress,
    isWebGPUSupported,
    loadModel,
    whisperError,
  } = useApp()

  return (
    <>
      {whisperError && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 w-full max-w-md px-4">
          <Alert variant="destructive">
            <AlertDescription>{whisperError}</AlertDescription>
          </Alert>
        </div>
      )}
      <DocumentLibrary
        documents={documents}
        onOpen={(id) => router.push(`/doc/${id}`)}
        onCreate={(type) => {
          const id = createDocument(type)
          router.push(`/doc/${id}`)
        }}
        onRename={renameDocument}
        onDelete={deleteDocument}
        isModelLoaded={isModelLoaded}
        isModelLoading={isModelLoading}
        loadingProgress={loadingProgress}
        isWebGPUSupported={isWebGPUSupported}
        onDownloadModel={loadModel}
      />
    </>
  )
}
