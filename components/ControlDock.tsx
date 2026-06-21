"use client"

import { Mic, Square, Download, Loader2, AlertTriangle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { AudioWaveform } from "@/components/AudioWaveform"
import { formatDuration } from "@/lib/utils"

interface ControlDockProps {
  // Model
  isModelLoaded: boolean
  isModelLoading: boolean
  loadingProgress: number
  isWebGPUSupported: boolean
  onDownloadModel: () => void
  // Recording
  isRecording: boolean
  recordingElapsedMs: number
  mediaStream: MediaStream | null
  onToggleRecord: () => void
  /** False on the library (no open document); disables the record toggle. */
  canRecord: boolean
  /** Tooltip shown when the record toggle is disabled. */
  recordDisabledHint?: string
  /** Render as a vertical sidebar footer instead of the floating pill. */
  sidebar?: boolean
}

export function ControlDock({
  isModelLoaded,
  isModelLoading,
  loadingProgress,
  isWebGPUSupported,
  onDownloadModel,
  isRecording,
  recordingElapsedMs,
  mediaStream,
  onToggleRecord,
  canRecord,
  recordDisabledHint,
  sidebar = false,
}: ControlDockProps) {
  const disabled =
    !isWebGPUSupported ||
    isModelLoading ||
    (isModelLoaded && !canRecord && !isRecording)

  const handleClick = () => {
    if (isRecording || isModelLoaded) {
      onToggleRecord()
    } else if (!isModelLoading) {
      onDownloadModel()
    }
  }

  const hint = !isWebGPUSupported
    ? "Deze applicatie vereist een browser met WebGPU-ondersteuning (zoals Chrome of Edge)."
    : isModelLoaded && !canRecord
      ? recordDisabledHint
      : !isModelLoaded && !isModelLoading
        ? "Eenmalige download (~1,5 GB). Daarna lokaal opgeslagen en offline beschikbaar."
        : undefined

  let content: React.ReactNode

  if (isRecording) {
    content = (
      <div className="flex items-center gap-2 w-full">
        <div className="flex-1 min-w-0">
          <AudioWaveform
            mediaStream={mediaStream}
            isRecording={isRecording}
            height={28}
            barWidth={3}
            barGap={2}
            waveColor="rgba(255,255,255,0.7)"
            progressColor="rgba(255,255,255,0.7)"
          />
        </div>
        <span className="font-mono text-sm tabular-nums shrink-0">
          {formatDuration(recordingElapsedMs)}
        </span>
        <Square className="h-4 w-4 shrink-0" />
      </div>
    )
  } else if (!isWebGPUSupported) {
    content = (
      <>
        <AlertTriangle className="h-4 w-4" />
        WebGPU vereist
      </>
    )
  } else if (isModelLoading) {
    content = (
      <>
        <Loader2 className="h-4 w-4 animate-spin" />
        <span className="tabular-nums">
          Model laden… {loadingProgress > 0 ? `${loadingProgress}%` : ""}
        </span>
      </>
    )
  } else if (isModelLoaded) {
    content = (
      <>
        <Mic className="h-5 w-5" />
        Start opname
      </>
    )
  } else {
    content = (
      <>
        <Download className="h-4 w-4" />
        Download AI-model
      </>
    )
  }

  const button = (
    <Button
      onClick={handleClick}
      size="lg"
      variant={isRecording || !isWebGPUSupported ? "destructive" : "default"}
      className={
        sidebar ? "w-full rounded-full" : "w-[320px] rounded-full shadow-lg"
      }
      disabled={disabled}
      title={hint}
    >
      {content}
    </Button>
  )

  if (sidebar) {
    return <div className="p-3">{button}</div>
  }

  return (
    <div className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 px-4">
      {button}
    </div>
  )
}
