"use client"

import { Download } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { Alert, AlertDescription } from "@/components/ui/alert"

interface ModelStatusProps {
  isModelLoading: boolean
  loadingProgress: number
  isWebGPUSupported: boolean
  onDownload: () => void
  /** Compact variant for the library header; block variant for the record area. */
  compact?: boolean
}

/**
 * Non-blocking model download / loading control. Rendered only while the model
 * is not yet loaded — the app stays usable for browsing documents meanwhile.
 */
export function ModelStatus({
  isModelLoading,
  loadingProgress,
  isWebGPUSupported,
  onDownload,
  compact = false,
}: ModelStatusProps) {
  if (isModelLoading) {
    if (compact) {
      return (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Download className="h-4 w-4 animate-pulse shrink-0" />
          <span className="tabular-nums">Model laden… {loadingProgress}%</span>
        </div>
      )
    }
    return (
      <div className="space-y-1">
        <Progress value={loadingProgress} />
        <p className="text-xs text-muted-foreground text-center tabular-nums">
          AI-model laden… {loadingProgress}%
        </p>
      </div>
    )
  }

  if (compact) {
    return (
      <Button onClick={onDownload} disabled={!isWebGPUSupported} size="sm" variant="outline">
        <Download className="h-4 w-4 mr-2" />
        Download AI-model
      </Button>
    )
  }

  return (
    <div className="space-y-2">
      <Button onClick={onDownload} disabled={!isWebGPUSupported} size="lg" className="w-full">
        <Download className="mr-2 h-5 w-5" />
        Download AI-model (~1,5 GB)
      </Button>
      <p className="text-xs text-muted-foreground text-center">
        Nodig om op te nemen. Je kunt ondertussen je documenten bekijken.
      </p>
      {!isWebGPUSupported && (
        <Alert variant="destructive">
          <AlertDescription>
            Deze applicatie vereist een browser met WebGPU-ondersteuning (zoals Chrome of Edge).
          </AlertDescription>
        </Alert>
      )}
    </div>
  )
}
