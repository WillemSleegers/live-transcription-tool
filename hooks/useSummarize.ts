import { useState } from "react"
import { summarizeText, type SummarizationMethod } from "@/lib/summarization"
import { exportToTxt } from "@/lib/export"
import type { TranscriptSegment, Speaker } from "@/lib/types"
import type { TranscriptEditorHandle } from "@/components/TranscriptEditor"

interface UseSummarizeOptions {
  isEditor: boolean
  editorRef: React.RefObject<TranscriptEditorHandle | null>
  segments: TranscriptSegment[]
  speakers: Speaker[]
}

export function useSummarize({ isEditor, editorRef, segments, speakers }: UseSummarizeOptions) {
  const [showSummaryDialog, setShowSummaryDialog] = useState(false)
  const [showPromptDialog, setShowPromptDialog] = useState(false)
  const [summary, setSummary] = useState("")
  const [isSummarizing, setIsSummarizing] = useState(false)
  const [summarizationProgress, setSummarizationProgress] = useState(0)
  const [summarizationStatus, setSummarizationStatus] = useState("")
  const [summarizationMethod, setSummarizationMethod] = useState<SummarizationMethod | null>(null)
  const [customPrompt, setCustomPrompt] = useState("")

  const handleSummarize = async (useCustomPrompt = false) => {
    const textToSummarize = isEditor
      ? editorRef.current?.getEditor()?.getText() || ""
      : exportToTxt(segments, speakers)

    if (!textToSummarize.trim()) {
      alert("Geen tekst om samen te vatten")
      return
    }

    setShowPromptDialog(false)
    setIsSummarizing(true)
    setSummarizationProgress(0)
    setSummarizationStatus("Voorbereiden...")
    setShowSummaryDialog(true)

    try {
      const result = await summarizeText(
        textToSummarize,
        "key-points",
        (progress, status) => {
          setSummarizationProgress(progress)
          if (status) setSummarizationStatus(status)
        },
        useCustomPrompt && customPrompt ? customPrompt : undefined
      )
      setSummary(result.summary)
      setSummarizationMethod(result.method)
    } catch (error) {
      console.error("Summarization error:", error)
      setSummary(`Fout bij samenvatten: ${error instanceof Error ? error.message : "Onbekende fout"}`)
      setSummarizationMethod("unsupported")
    } finally {
      setIsSummarizing(false)
      setSummarizationProgress(100)
      setSummarizationStatus("Klaar!")
    }
  }

  return {
    showSummaryDialog,
    setShowSummaryDialog,
    showPromptDialog,
    setShowPromptDialog,
    summary,
    isSummarizing,
    summarizationProgress,
    summarizationStatus,
    summarizationMethod,
    customPrompt,
    setCustomPrompt,
    handleSummarize,
  }
}
