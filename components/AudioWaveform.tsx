"use client"

import { useEffect, useRef } from "react"
import WaveSurfer from "wavesurfer.js"
import RecordPlugin from "wavesurfer.js/dist/plugins/record.js"

interface AudioWaveformProps {
  mediaStream: MediaStream | null
  isRecording: boolean
  height?: number
  barWidth?: number
  barGap?: number
}

export function AudioWaveform({
  mediaStream,
  isRecording,
  height = 64,
  barWidth = 10,
  barGap = 5,
}: AudioWaveformProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const wavesurferRef = useRef<WaveSurfer | null>(null)
  const recordPluginRef = useRef<RecordPlugin | null>(null)

  useEffect(() => {
    if (!containerRef.current) return

    // Resolve theme colors to concrete values — WaveSurfer renders to canvas,
    // so it can't use `var(--token)`, and the theme tokens are oklch (not hsl).
    const rootStyles = getComputedStyle(document.documentElement)
    const waveColor =
      rootStyles.getPropertyValue("--muted-foreground").trim() || "#9ca3af"
    const progressColor =
      rootStyles.getPropertyValue("--primary").trim() || "#3b82f6"

    // Create WaveSurfer instance
    const wavesurfer = WaveSurfer.create({
      container: containerRef.current,
      waveColor,
      progressColor,
      barWidth,
      barGap,
      barRadius: 10,
      normalize: false,
      barHeight: 1,
      height,
    })

    wavesurferRef.current = wavesurfer

    // Load empty audio to show baseline - simple approach
    const silentAudio = new Float32Array(16000) // 1 second at 16kHz, all zeros
    wavesurfer.load('', [silentAudio], 16000)

    // Create and register the record plugin
    const record = wavesurfer.registerPlugin(
      RecordPlugin.create({
        scrollingWaveform: true,
        renderRecordedAudio: false,
      })
    )
    recordPluginRef.current = record

    // Cleanup on unmount
    return () => {
      if (recordPluginRef.current) {
        recordPluginRef.current.destroy()
      }
      if (wavesurferRef.current) {
        wavesurferRef.current.destroy()
      }
    }
  }, [])

  useEffect(() => {
    const record = recordPluginRef.current
    if (!record) return

    if (isRecording) {
      if (mediaStream) {
        // Media stream is ready - start recording
        if (record.isPaused()) {
          record.resumeRecording()
        } else if (!record.isRecording()) {
          record.renderMicStream(mediaStream)
          record.startRecording()
        }
      }
      // If isRecording but no mediaStream yet, just wait for it
    } else if (!isRecording && record.isRecording()) {
      record.pauseRecording()
    }
  }, [mediaStream, isRecording])

  return (
    <div className="relative w-full overflow-hidden">
      <div ref={containerRef} className="w-full" />
    </div>
  )
}
