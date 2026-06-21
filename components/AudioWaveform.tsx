"use client"

import { useEffect, useRef } from "react"
import WaveSurfer from "wavesurfer.js"

interface AudioWaveformProps {
  mediaStream: MediaStream | null
  isRecording: boolean
  height?: number
  barWidth?: number
  barGap?: number
  waveColor?: string
  progressColor?: string
}

export function AudioWaveform({
  mediaStream,
  isRecording,
  height = 64,
  barWidth = 10,
  barGap = 5,
  waveColor,
  progressColor,
}: AudioWaveformProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const wavesurferRef = useRef<WaveSurfer | null>(null)

  useEffect(() => {
    if (!containerRef.current) return

    // Resolve theme colors to concrete values — WaveSurfer renders to canvas,
    // so it can't use `var(--token)`, and the theme tokens are oklch (not hsl).
    const rootStyles = getComputedStyle(document.documentElement)
    const resolvedWaveColor =
      waveColor ??
      (rootStyles.getPropertyValue("--muted-foreground").trim() || "#9ca3af")
    const resolvedProgressColor =
      progressColor ??
      (rootStyles.getPropertyValue("--primary").trim() || "#3b82f6")

    const wavesurfer = WaveSurfer.create({
      container: containerRef.current,
      waveColor: resolvedWaveColor,
      progressColor: resolvedProgressColor,
      barWidth,
      barGap,
      barRadius: 10,
      normalize: true,
      barHeight: 2,
      height,
      interact: false,
      cursorWidth: 0,
    })

    wavesurferRef.current = wavesurfer

    return () => {
      wavesurfer.destroy()
      wavesurferRef.current = null
    }
  }, [])

  // Drive the scrolling waveform with a raw AnalyserNode — no RecordPlugin needed.
  // RecordPlugin has a bug where it closes its AudioContext twice on destroy, causing
  // an InvalidStateError. Managing the AudioContext ourselves avoids that entirely.
  useEffect(() => {
    const wavesurfer = wavesurferRef.current
    if (!wavesurfer || !mediaStream || !isRecording) return

    const SCROLLING_WINDOW_SECS = 5
    const SAMPLES_PER_SEC = 100
    const windowSize = SCROLLING_WINDOW_SECS * SAMPLES_PER_SEC

    const audioCtx = new AudioContext()
    const source = audioCtx.createMediaStreamSource(mediaStream)
    const analyser = audioCtx.createAnalyser()
    analyser.fftSize = 32
    source.connect(analyser)

    const frameBuffer = new Float32Array(analyser.frequencyBinCount)
    let dataWindow = new Float32Array(windowSize)

    const intervalId = setInterval(() => {
      analyser.getFloatTimeDomainData(frameBuffer)
      let peak = 0
      for (let i = 0; i < frameBuffer.length; i++) {
        const abs = Math.abs(frameBuffer[i])
        if (abs > peak) peak = abs
      }
      const next = new Float32Array(windowSize)
      next.set(dataWindow.slice(-(windowSize - 1)), 0)
      next[windowSize - 1] = peak
      dataWindow = next
      wavesurfer
        .load("", [dataWindow], SCROLLING_WINDOW_SECS)
        .catch(() => {})
    }, 10)

    return () => {
      clearInterval(intervalId)
      source.disconnect()
      audioCtx.close()
    }
  }, [mediaStream, isRecording])

  return (
    <div className="relative w-full">
      <div ref={containerRef} className="w-full" />
    </div>
  )
}
