"use client"

import {
  Mic,
  Square,
  Download,
  Loader2,
  AlertTriangle,
  CheckCircle2,
} from "lucide-react"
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
}

/**
 * The app's persistent control surface: a dock pinned bottom-center on every
 * view, holding the model status and the record toggle. Fixed-width slots keep
 * the dock from changing size; the status slot shows the live waveform while
 * recording (when the model status would otherwise be redundant) and the model
 * status otherwise — only ever one at a time.
 */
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
}: ControlDockProps) {
  const recordEnabled = isModelLoaded && isWebGPUSupported && canRecord
  const recordHint = !isWebGPUSupported
    ? "WebGPU wordt niet ondersteund in deze browser"
    : !isModelLoaded
      ? "Download eerst het AI-model om op te nemen"
      : !canRecord
        ? recordDisabledHint
        : undefined

  return (
    <div className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 px-4">
      <div className="flex gap-3 rounded-full border bg-card/95 px-3 py-2 shadow-lg backdrop-blur">
        {/* Shared slot: live waveform while recording, model status otherwise */}
        <div className="flex h-9 w-[210px] items-center justify-center">
          {isRecording ? (
            <div className="w-full">
              <AudioWaveform
                mediaStream={mediaStream}
                isRecording={isRecording}
                height={36}
                barWidth={4}
                barGap={2}
              />
              {isRecording && (
                <span className="w-10 text-right font-mono text-sm tabular-nums text-muted-foreground">
                  {formatDuration(recordingElapsedMs)}
                </span>
              )}
            </div>
          ) : !isWebGPUSupported ? (
            <span
              className="flex items-center gap-2 px-2 text-sm text-destructive"
              title="Deze applicatie vereist een browser met WebGPU-ondersteuning (zoals Chrome of Edge)."
            >
              <AlertTriangle className="h-4 w-4 shrink-0" />
              WebGPU vereist
            </span>
          ) : isModelLoaded ? (
            <span className="flex items-center gap-2 px-2 text-sm text-muted-foreground">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-green-600" />
              Model gereed
            </span>
          ) : isModelLoading ? (
            <span className="flex items-center gap-2 px-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
              <span className="tabular-nums">
                Model laden… {loadingProgress}%
              </span>
            </span>
          ) : (
            <Button
              onClick={onDownloadModel}
              variant="secondary"
              size="sm"
              className="rounded-full"
              title="Eenmalige download (~1,5 GB). Daarna lokaal opgeslagen en offline beschikbaar."
            >
              <Download className="h-4 w-4 mr-2" />
              Download AI-model
            </Button>
          )}
        </div>

        <div className="h-8 w-px bg-border" />

        {/* Record toggle — fixed-width slot (timer + button) */}
        <div className="flex w-[200px] items-center justify-center gap-2">
          <Button
            onClick={onToggleRecord}
            size="lg"
            variant={isRecording ? "destructive" : "default"}
            className="min-w-[150px] rounded-full"
            disabled={!isRecording && !recordEnabled}
            title={!isRecording ? recordHint : undefined}
          >
            {isRecording ? (
              <>
                <Square className="h-5 w-5 mr-2" />
                Stop opname
              </>
            ) : (
              <>
                <Mic className="h-5 w-5 mr-2" />
                Start opname
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
  )
}
