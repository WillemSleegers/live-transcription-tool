"use client"

import { useState, useRef, useEffect } from "react"
import {
  Mic,
  Square,
  Bold,
  Italic,
  List,
  ListOrdered,
  Clock,
  Download,
  Sparkles,
  Settings,
  ChevronLeft,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Alert, AlertDescription } from "@/components/ui/alert"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Progress } from "@/components/ui/progress"
import { Textarea } from "@/components/ui/textarea"
import { Separator } from "@/components/ui/separator"
import { Label } from "@/components/ui/label"
import { useAudioCapture } from "@/hooks/useAudioCapture"
import { AudioWaveform } from "@/components/AudioWaveform"
import { TranscriptEditor, TranscriptEditorHandle } from "@/components/TranscriptEditor"
import { SegmentList } from "@/components/SegmentList"
import { SpeakerManagement } from "@/components/SpeakerManagement"
import { ModelStatus } from "@/components/ModelStatus"
import { getSpeakerColor } from "@/lib/constants"
import { exportToTxt, exportToDocx, exportToJson, downloadFile } from "@/lib/export"
import { summarizeText, type SummarizationMethod } from "@/lib/summarization"
import { getEditorWordCount, formatDuration } from "@/lib/utils"
import type { TranscriptDocument, TranscriptSegment, Speaker } from "@/lib/types"
import type { JSONContent } from "@tiptap/react"

type Updater<T> = T | ((prev: T) => T)

interface DocumentWorkspaceProps {
  document: TranscriptDocument
  onUpdateDocument: (patch: Partial<TranscriptDocument>) => void
  onClose: () => void
  transcribe: (audioData: Float32Array) => Promise<string>
  isModelLoaded: boolean
  isModelLoading: boolean
  loadingProgress: number
  isWebGPUSupported: boolean
  onDownloadModel: () => void
}

const DOCX_MIME =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document"

export function DocumentWorkspace({
  document: doc,
  onUpdateDocument,
  onClose,
  transcribe,
  isModelLoaded,
  isModelLoading,
  loadingProgress,
  isWebGPUSupported,
  onDownloadModel,
}: DocumentWorkspaceProps) {
  const isEditor = doc.type === "editor"
  const segments = doc.segments
  const speakers = doc.speakers
  const editorContent = doc.editorContent

  // Adapters: present the document's content with a setState-like API so the
  // editing handlers below stay simple.
  const setSegments = (u: Updater<TranscriptSegment[]>) =>
    onUpdateDocument({
      segments:
        typeof u === "function"
          ? (u as (p: TranscriptSegment[]) => TranscriptSegment[])(doc.segments)
          : u,
    })
  const setSpeakers = (u: Updater<Speaker[]>) =>
    onUpdateDocument({
      speakers:
        typeof u === "function"
          ? (u as (p: Speaker[]) => Speaker[])(doc.speakers)
          : u,
    })
  const setEditorContent = (content: JSONContent) =>
    onUpdateDocument({ editorContent: content })

  const [recordingElapsedMs, setRecordingElapsedMs] = useState(0)
  const [editorActiveStates, setEditorActiveStates] = useState({
    bold: false,
    italic: false,
    bulletList: false,
    orderedList: false,
  })
  const editorRef = useRef<TranscriptEditorHandle>(null)
  const recordingStartTimeRef = useRef<number>(0)

  const [showSettingsDialog, setShowSettingsDialog] = useState(false)
  const [showSummaryDialog, setShowSummaryDialog] = useState(false)
  const [showPromptDialog, setShowPromptDialog] = useState(false)
  const [summary, setSummary] = useState<string>("")
  const [isSummarizing, setIsSummarizing] = useState(false)
  const [summarizationProgress, setSummarizationProgress] = useState(0)
  const [summarizationStatus, setSummarizationStatus] = useState("")
  const [summarizationMethod, setSummarizationMethod] = useState<SummarizationMethod | null>(null)
  const [customPrompt, setCustomPrompt] = useState<string>("")

  const { isRecording, error: audioError, mediaStream, hasSpeech, startRecording, stopRecording } =
    useAudioCapture()

  // Tick the recording timer once per second while recording
  useEffect(() => {
    if (!isRecording) return
    const start = recordingStartTimeRef.current || Date.now()
    setRecordingElapsedMs(Date.now() - start)
    const id = setInterval(() => setRecordingElapsedMs(Date.now() - start), 1000)
    return () => clearInterval(id)
  }, [isRecording])

  // Keep the editor toolbar's active states in sync
  useEffect(() => {
    const editor = editorRef.current?.getEditor()
    if (!editor) return

    const updateActiveStates = () => {
      setEditorActiveStates({
        bold: editor.isActive("bold"),
        italic: editor.isActive("italic"),
        bulletList: editor.isActive("bulletList"),
        orderedList: editor.isActive("orderedList"),
      })
    }

    editor.on("transaction", updateActiveStates)
    return () => {
      editor.off("transaction", updateActiveStates)
    }
  }, [editorRef.current?.getEditor()])

  // Segment handlers
  const handleUpdateSegment = (id: string, text: string) => {
    setSegments((prev) =>
      prev.map((seg) => (seg.id === id ? { ...seg, text, isEdited: true } : seg))
    )
  }

  const handleDeleteSegment = (id: string) => {
    setSegments((prev) => prev.filter((seg) => seg.id !== id))
  }

  const handleMergeSegment = (id: string) => {
    setSegments((prev) => {
      const index = prev.findIndex((seg) => seg.id === id)
      if (index === -1 || index === prev.length - 1) return prev

      const current = prev[index]
      const next = prev[index + 1]
      const merged: TranscriptSegment = {
        ...current,
        text: `${current.text} ${next.text}`,
        isEdited: true,
      }

      return [...prev.slice(0, index), merged, ...prev.slice(index + 2)]
    })
  }

  const handleSplitSegment = (id: string, cursorPosition: number) => {
    setSegments((prev) => {
      const index = prev.findIndex((seg) => seg.id === id)
      if (index === -1) return prev

      const segment = prev[index]
      const textBefore = segment.text.slice(0, cursorPosition).trim()
      const textAfter = segment.text.slice(cursorPosition).trim()
      if (!textBefore || !textAfter) return prev

      const now = Date.now()
      const firstSegment: TranscriptSegment = { ...segment, text: textBefore, isEdited: true }
      const secondSegment: TranscriptSegment = {
        id: `segment-${now}-${Math.random()}`,
        text: textAfter,
        speaker: segment.speaker,
        timestamp: segment.timestamp,
        isEdited: false,
        createdAt: now,
      }

      return [...prev.slice(0, index), firstSegment, secondSegment, ...prev.slice(index + 1)]
    })
  }

  const handleSpeakerChange = (id: string, speaker: number | null) => {
    setSegments((prev) => prev.map((seg) => (seg.id === id ? { ...seg, speaker } : seg)))
  }

  // Speaker management handlers
  const handleAddSpeaker = (name: string) => {
    const newId = speakers.length > 0 ? Math.max(...speakers.map((s) => s.id)) + 1 : 1
    const newSpeaker: Speaker = {
      id: newId,
      name: name || `Speaker ${newId}`,
      color: getSpeakerColor(newId - 1),
    }
    setSpeakers((prev) => [...prev, newSpeaker])
  }

  const handleRemoveSpeaker = (id: number) => {
    setSpeakers((prev) => prev.filter((s) => s.id !== id))
    setSegments((prev) => prev.map((seg) => (seg.speaker === id ? { ...seg, speaker: null } : seg)))
  }

  const handleRenameSpeaker = (id: number, name: string) => {
    setSpeakers((prev) => prev.map((s) => (s.id === id ? { ...s, name } : s)))
  }

  // Export handlers
  const handleExportTxt = () => {
    const content = isEditor
      ? editorRef.current?.getEditor()?.getText() || "Geen tekst beschikbaar"
      : exportToTxt(segments, speakers)
    downloadFile(content, exportFilename("txt"), "text/plain")
  }

  const handleExportDocx = async () => {
    if (isEditor) {
      const text = editorRef.current?.getEditor()?.getText() || "Geen tekst beschikbaar"
      const blob = await exportToDocx(
        [
          {
            id: "editor-content",
            text,
            speaker: null,
            timestamp: Date.now(),
            isEdited: false,
            createdAt: Date.now(),
          },
        ],
        speakers
      )
      downloadFile(blob, exportFilename("docx"), DOCX_MIME)
    } else {
      const blob = await exportToDocx(segments, speakers)
      downloadFile(blob, exportFilename("docx"), DOCX_MIME)
    }
  }

  const handleExportJson = () => {
    downloadFile(exportToJson(segments, speakers), exportFilename("json"), "application/json")
  }

  function exportFilename(ext: string): string {
    const safe = doc.name.replace(/[^\p{L}\p{N}_-]+/gu, "-").replace(/^-+|-+$/g, "") || "transcriptie"
    return `${safe}.${ext}`
  }

  // Summary handlers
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

  const handleAudioChunk = async (audioData: Float32Array) => {
    if (!isModelLoaded) return

    try {
      const text = await transcribe(audioData)
      if (text && text.trim()) {
        const filtered = text
          .trim()
          .replace(/\[muziek\]/gi, "")
          .replace(/\[music\]/gi, "")
          .replace(/\[applaus\]/gi, "")
          .replace(/\[laughter\]/gi, "")
          .replace(/\[gelach\]/gi, "")
          .trim()

        if (filtered) {
          const now = Date.now()
          const elapsedMs = now - recordingStartTimeRef.current

          if (isEditor) {
            editorRef.current?.appendText(filtered, elapsedMs)
          } else {
            const newSegment: TranscriptSegment = {
              id: `segment-${now}-${Math.random()}`,
              text: filtered,
              speaker: null,
              timestamp: now,
              isEdited: false,
              createdAt: now,
            }
            setSegments((prev) => [...prev, newSegment])
          }
        }
      }
    } catch (err) {
      console.error("Transcription error:", err)
    }
  }

  const handleStartRecording = () => {
    recordingStartTimeRef.current = Date.now()
    startRecording(handleAudioChunk).catch((err) => {
      console.error("Failed to start recording:", err)
    })
  }

  const handleStopRecording = () => {
    stopRecording()
  }

  const handleAddDemoText = () => {
    const demoTexts = [
      "Welkom bij de vergadering van vandaag. We gaan het hebben over de voortgang van het project.",
      "Ik denk dat we goed op schema liggen met de planning. Het team heeft hard gewerkt.",
      "Er zijn wel enkele uitdagingen waar we tegenaan lopen met de nieuwe functionaliteit.",
      "Misschien moeten we een extra sprint inplannen om alles af te krijgen voor de deadline.",
      "Wat denken jullie? Zijn er nog andere punten die we moeten bespreken?",
    ]

    if (isEditor) {
      editorRef.current?.appendText(demoTexts.join(" "), 0)
    } else {
      const now = Date.now()
      const newSegments: TranscriptSegment[] = demoTexts.map((text, index) => ({
        id: `demo-${now}-${index}`,
        text,
        speaker: null,
        timestamp: now + index * 1000,
        isEdited: false,
        createdAt: now + index * 1000,
      }))
      setSegments((prev) => [...prev, ...newSegments])
    }
  }

  const countLabel = isEditor
    ? (() => {
        const w = getEditorWordCount(editorContent)
        return `${w} ${w === 1 ? "woord" : "woorden"}`
      })()
    : `${segments.length} ${segments.length === 1 ? "segment" : "segmenten"}`

  return (
    <div className="flex min-h-screen bg-background">
      {audioError && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 w-full max-w-md px-4">
          <Alert variant="destructive">
            <AlertDescription>{audioError}</AlertDescription>
          </Alert>
        </div>
      )}

      <div className="flex flex-col lg:flex-row w-full">
        {/* Left Column - Controls & Waveform */}
        <aside className="w-full lg:w-80 shrink-0 border-b lg:border-r lg:border-b-0 bg-card p-6 flex flex-col gap-6">
          {/* Header with back + document name */}
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 space-y-1">
              <Button
                variant="ghost"
                size="sm"
                className="-ml-2 h-7 px-2 text-muted-foreground"
                onClick={onClose}
              >
                <ChevronLeft className="h-4 w-4 mr-1" />
                Documenten
              </Button>
              <h1 className="text-lg font-semibold truncate" title={doc.name}>
                {doc.name}
              </h1>
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setShowSettingsDialog(true)}
              title="Instellingen"
            >
              <Settings className="h-5 w-5" />
            </Button>
          </div>

          {/* Recording control — replaced by the model download/progress until ready */}
          <div className="flex flex-col gap-2">
            {!isModelLoaded ? (
              <ModelStatus
                isModelLoading={isModelLoading}
                loadingProgress={loadingProgress}
                isWebGPUSupported={isWebGPUSupported}
                onDownload={onDownloadModel}
              />
            ) : !isRecording ? (
              <Button onClick={handleStartRecording} size="lg" className="w-full">
                <Mic className="mr-2 h-5 w-5" />
                Start Opname
              </Button>
            ) : (
              <Button onClick={handleStopRecording} size="lg" variant="destructive" className="w-full">
                <Square className="mr-2 h-5 w-5" />
                Stop Opname
              </Button>
            )}
            {isRecording && (
              <div className="text-center text-sm font-mono tabular-nums text-muted-foreground">
                {formatDuration(recordingElapsedMs)}
              </div>
            )}
          </div>

          {/* Waveform */}
          <div className="shrink-0 w-full">
            <AudioWaveform mediaStream={mediaStream} isRecording={isRecording} />
            {isRecording && (
              <div className="mt-2 flex items-center gap-2 text-sm">
                <div
                  className={`w-2 h-2 rounded-full transition-colors ${
                    hasSpeech ? "bg-green-500" : "bg-muted-foreground/30"
                  }`}
                />
                <span className="text-muted-foreground">
                  {hasSpeech ? "Spraak gedetecteerd" : "Aan het luisteren..."}
                </span>
              </div>
            )}
          </div>

          {/* Summary and Export */}
          <div className="mt-auto pt-4 border-t space-y-2">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="default"
                  size="sm"
                  className="w-full"
                  disabled={isSummarizing || (!isEditor && segments.length === 0)}
                >
                  <Sparkles className="h-4 w-4 mr-2" />
                  {isSummarizing ? "Samenvatten..." : "Samenvatten"}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-56">
                <DropdownMenuItem onClick={() => handleSummarize(false)}>
                  Standaard samenvatting
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setShowPromptDialog(true)}>
                  Custom prompt
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="w-full">
                  <Download className="h-4 w-4 mr-2" />
                  Exporteer
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-56">
                <DropdownMenuItem onClick={handleExportTxt}>Exporteer als TXT</DropdownMenuItem>
                <DropdownMenuItem onClick={handleExportDocx}>Exporteer als DOCX</DropdownMenuItem>
                <DropdownMenuItem onClick={handleExportJson}>Exporteer als JSON</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </aside>

        {/* Middle Column - Transcription */}
        <main className="flex-1 min-w-0 p-6 lg:overflow-y-auto">
          <div className="max-w-4xl mx-auto space-y-4">
            <div className="flex items-baseline justify-between">
              <h2 className="text-xl font-semibold">Transcriptie</h2>
              <span className="text-sm text-muted-foreground tabular-nums">{countLabel}</span>
            </div>

            {isEditor ? (
              <TranscriptEditor
                ref={editorRef}
                initialContent={editorContent ?? ""}
                onUpdate={setEditorContent}
              />
            ) : (
              <SegmentList
                segments={segments}
                speakers={speakers}
                onUpdateSegment={handleUpdateSegment}
                onDeleteSegment={handleDeleteSegment}
                onMergeSegment={handleMergeSegment}
                onSplitSegment={handleSplitSegment}
                onSpeakerChange={handleSpeakerChange}
              />
            )}
          </div>
        </main>

        {/* Right Column - Toolbar (editor) or Speaker Management (segments) */}
        {isEditor ? (
          <aside className="hidden lg:flex w-20 border-l bg-card p-4 flex-col gap-3">
            <Button
              variant="outline"
              size="icon"
              onClick={() => editorRef.current?.getEditor()?.chain().focus().toggleBold().run()}
              className={editorActiveStates.bold ? "bg-accent" : ""}
              title="Vet"
            >
              <Bold className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              size="icon"
              onClick={() => editorRef.current?.getEditor()?.chain().focus().toggleItalic().run()}
              className={editorActiveStates.italic ? "bg-accent" : ""}
              title="Cursief"
            >
              <Italic className="h-4 w-4" />
            </Button>
            <div className="h-2" />
            <Button
              variant="outline"
              size="icon"
              onClick={() => editorRef.current?.getEditor()?.chain().focus().toggleBulletList().run()}
              className={editorActiveStates.bulletList ? "bg-accent" : ""}
              title="Opsommingstekens"
            >
              <List className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              size="icon"
              onClick={() => editorRef.current?.getEditor()?.chain().focus().toggleOrderedList().run()}
              className={editorActiveStates.orderedList ? "bg-accent" : ""}
              title="Genummerde lijst"
            >
              <ListOrdered className="h-4 w-4" />
            </Button>
            <div className="h-2" />
            <Button
              variant="outline"
              size="icon"
              onClick={() => {
                const editor = editorRef.current?.getEditor()
                if (!editor) return
                const { from } = editor.state.selection
                let timestampMs: number | null = null
                editor.state.doc.nodesBetween(from, from, (node) => {
                  const uneditedMark = node.marks.find((mark) => mark.type.name === "unedited")
                  if (uneditedMark && uneditedMark.attrs.time !== null && uneditedMark.attrs.time !== undefined) {
                    timestampMs = uneditedMark.attrs.time
                  }
                })
                if (timestampMs !== null && timestampMs >= 0) {
                  editor.chain().focus().insertTimestamp(timestampMs).run()
                }
              }}
              title="Voeg tijdstempel in"
            >
              <Clock className="h-4 w-4" />
            </Button>
          </aside>
        ) : (
          <aside className="w-full lg:w-64 shrink-0 border-t lg:border-l lg:border-t-0 bg-card p-6">
            <SpeakerManagement
              speakers={speakers}
              onAddSpeaker={handleAddSpeaker}
              onRemoveSpeaker={handleRemoveSpeaker}
              onRenameSpeaker={handleRenameSpeaker}
            />
          </aside>
        )}
      </div>

      {/* Prompt Dialog */}
      <Dialog open={showPromptDialog} onOpenChange={setShowPromptDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Custom Prompt</DialogTitle>
            <DialogDescription>
              Geef instructies voor hoe de samenvatting gegenereerd moet worden
            </DialogDescription>
          </DialogHeader>
          <Textarea
            value={customPrompt}
            onChange={(e) => setCustomPrompt(e.target.value)}
            placeholder="Bijv: Vat deze transcriptie samen in 3 korte paragrafen..."
            rows={6}
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setShowPromptDialog(false)}>
              Annuleren
            </Button>
            <Button onClick={() => handleSummarize(true)}>Samenvatten</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Summary Dialog */}
      <Dialog open={showSummaryDialog} onOpenChange={setShowSummaryDialog}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Samenvatting</DialogTitle>
            <DialogDescription>
              {summarizationMethod === "chrome-api" && "Gegenereerd met Chrome AI"}
              {summarizationMethod === "webllm" && "Gegenereerd met WebLLM"}
              {summarizationMethod === "unsupported" && "Samenvatting mislukt"}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            {isSummarizing && (
              <div className="space-y-2">
                <Progress value={summarizationProgress} />
                <p className="text-sm text-muted-foreground text-center">{summarizationStatus}</p>
              </div>
            )}

            {!isSummarizing && summary && (
              <div className="prose prose-sm max-w-none">
                <div className="whitespace-pre-wrap bg-muted p-4 rounded-lg">{summary}</div>
              </div>
            )}

            {!isSummarizing && summary && (
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => navigator.clipboard.writeText(summary)}>
                  Kopieer
                </Button>
                <Button variant="default" onClick={() => setShowSummaryDialog(false)}>
                  Sluiten
                </Button>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Settings Dialog */}
      <Dialog open={showSettingsDialog} onOpenChange={setShowSettingsDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Instellingen</DialogTitle>
            <DialogDescription>App-instellingen en debug-opties</DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-3">
              <div>
                <Label className="text-sm font-medium">Debug</Label>
                <p className="text-xs text-muted-foreground">Tools voor testen en ontwikkeling</p>
              </div>
              <Separator />
              <Button
                onClick={() => {
                  handleAddDemoText()
                  setShowSettingsDialog(false)
                }}
                variant="outline"
                className="w-full justify-start"
              >
                Demo tekst toevoegen
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
