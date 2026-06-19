"use client"

import { Download, Loader2, AlertTriangle } from "lucide-react"

interface ModelStatusPillProps {
  isModelLoaded: boolean
  isModelLoading: boolean
  loadingProgress: number
  isWebGPUSupported: boolean
  onDownload: () => void
}

const PILL_BASE =
  "fixed top-4 right-4 z-50 flex items-center gap-2 rounded-full border bg-card px-3 py-1.5 text-sm shadow-md"

/**
 * Single, app-level model status indicator. Lives in the same fixed corner on
 * every view so its position never changes. Hides once the model is ready.
 */
export function ModelStatusPill({
  isModelLoaded,
  isModelLoading,
  loadingProgress,
  isWebGPUSupported,
  onDownload,
}: ModelStatusPillProps) {
  if (isModelLoaded) return null

  if (!isWebGPUSupported) {
    return (
      <div
        className={`${PILL_BASE} border-destructive/50 text-destructive`}
        title="Deze applicatie vereist een browser met WebGPU-ondersteuning (zoals Chrome of Edge)."
      >
        <AlertTriangle className="h-4 w-4 shrink-0" />
        <span>WebGPU vereist</span>
      </div>
    )
  }

  if (isModelLoading) {
    return (
      <div className={`${PILL_BASE} text-muted-foreground`}>
        <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
        <span className="tabular-nums">Model laden… {loadingProgress}%</span>
      </div>
    )
  }

  return (
    <button
      onClick={onDownload}
      className={`${PILL_BASE} font-medium transition-colors hover:bg-accent`}
      title="Eenmalige download (~1,5 GB). Daarna lokaal opgeslagen en offline beschikbaar."
    >
      <Download className="h-4 w-4 shrink-0" />
      <span>Download AI-model</span>
    </button>
  )
}
