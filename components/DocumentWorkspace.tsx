"use client"

import { useState, useRef, useEffect } from "react"
import {
  MoreVertical,
  Sparkles,
  Settings,
  ChevronLeft,
  Home,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Alert, AlertDescription } from "@/components/ui/alert"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Sidebar,
  SidebarContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarProvider,
  SidebarInset,
} from "@/components/ui/sidebar"
import { useAudioCapture } from "@/hooks/useAudioCapture"
import { useSummarize } from "@/hooks/useSummarize"
import {
  TranscriptEditor,
  TranscriptEditorHandle,
} from "@/components/TranscriptEditor"
import { SegmentList } from "@/components/SegmentList"
import { SpeakerManagement } from "@/components/SpeakerManagement"
import { ControlDock } from "@/components/ControlDock"
import { EditorToolbar } from "@/components/EditorToolbar"
import { EditorFormatting } from "@/components/EditorFormatting"
import { PromptDialog, SummaryDialog } from "@/components/SummaryDialog"
import { SettingsDialog } from "@/components/SettingsDialog"
import { getSpeakerColor } from "@/lib/constants"
import {
  exportToTxt,
  exportToDocx,
  exportToJson,
  downloadFile,
} from "@/lib/export"
import { getEditorWordCount } from "@/lib/utils"
import type {
  TranscriptDocument,
  TranscriptSegment,
  Speaker,
} from "@/lib/types"
import type { Editor, JSONContent } from "@tiptap/react"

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

const HALLUCINATION_PATTERNS = [
  /\[muziek\]/gi,
  /\[music\]/gi,
  /\[applaus\]/gi,
  /\[laughter\]/gi,
  /\[gelach\]/gi,
]

function filterHallucinations(text: string): string {
  return HALLUCINATION_PATTERNS.reduce((t, p) => t.replace(p, ""), text).trim()
}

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
  const [showSettingsDialog, setShowSettingsDialog] = useState(false)
  const editorRef = useRef<TranscriptEditorHandle>(null)
  // The live TipTap instance, as state so the sidebar re-renders when it is created.
  const [editor, setEditor] = useState<Editor | null>(null)
  const recordingStartTimeRef = useRef<number>(0)

  const summarize = useSummarize({ isEditor, editorRef, segments, speakers })
  const {
    isRecording,
    error: audioError,
    mediaStream,
    startRecording,
    stopRecording,
  } = useAudioCapture()

  // Tick the recording timer once per second while recording
  useEffect(() => {
    if (!isRecording) return
    const start = recordingStartTimeRef.current || Date.now()
    setRecordingElapsedMs(Date.now() - start)
    const id = setInterval(
      () => setRecordingElapsedMs(Date.now() - start),
      1000,
    )
    return () => clearInterval(id)
  }, [isRecording])

  // Segment handlers
  const handleUpdateSegment = (id: string, text: string) => {
    setSegments((prev) =>
      prev.map((seg) =>
        seg.id === id ? { ...seg, text, isEdited: true } : seg,
      ),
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
      const firstSegment: TranscriptSegment = {
        ...segment,
        text: textBefore,
        isEdited: true,
      }
      const secondSegment: TranscriptSegment = {
        id: `segment-${now}-${Math.random()}`,
        text: textAfter,
        speaker: segment.speaker,
        timestamp: segment.timestamp,
        isEdited: false,
        createdAt: now,
      }
      return [
        ...prev.slice(0, index),
        firstSegment,
        secondSegment,
        ...prev.slice(index + 1),
      ]
    })
  }

  const handleSpeakerChange = (id: string, speaker: number | null) => {
    setSegments((prev) =>
      prev.map((seg) => (seg.id === id ? { ...seg, speaker } : seg)),
    )
  }

  // Speaker handlers
  const handleAddSpeaker = (name: string) => {
    const newId =
      speakers.length > 0 ? Math.max(...speakers.map((s) => s.id)) + 1 : 1
    const newSpeaker: Speaker = {
      id: newId,
      name: name || `Speaker ${newId}`,
      color: getSpeakerColor(newId - 1),
    }
    setSpeakers((prev) => [...prev, newSpeaker])
  }

  const handleRemoveSpeaker = (id: number) => {
    setSpeakers((prev) => prev.filter((s) => s.id !== id))
    setSegments((prev) =>
      prev.map((seg) => (seg.speaker === id ? { ...seg, speaker: null } : seg)),
    )
  }

  const handleRenameSpeaker = (id: number, name: string) => {
    setSpeakers((prev) => prev.map((s) => (s.id === id ? { ...s, name } : s)))
  }

  // Export handlers
  function exportFilename(ext: string): string {
    const safe =
      doc.name.replace(/[^\p{L}\p{N}_-]+/gu, "-").replace(/^-+|-+$/g, "") ||
      "transcriptie"
    return `${safe}.${ext}`
  }

  const handleExportTxt = () => {
    const content = isEditor
      ? editorRef.current?.getEditor()?.getText() || "Geen tekst beschikbaar"
      : exportToTxt(segments, speakers)
    downloadFile(content, exportFilename("txt"), "text/plain")
  }

  const handleExportDocx = async () => {
    const editorSegment: TranscriptSegment = {
      id: "editor-content",
      text:
        editorRef.current?.getEditor()?.getText() || "Geen tekst beschikbaar",
      speaker: null,
      timestamp: Date.now(),
      isEdited: false,
      createdAt: Date.now(),
    }
    const blob = await exportToDocx(
      isEditor ? [editorSegment] : segments,
      speakers,
    )
    downloadFile(blob, exportFilename("docx"), DOCX_MIME)
  }

  const handleExportJson = () => {
    downloadFile(
      exportToJson(segments, speakers),
      exportFilename("json"),
      "application/json",
    )
  }

  // Recording + transcription
  const handleAudioChunk = async (audioData: Float32Array) => {
    if (!isModelLoaded) return
    try {
      const text = await transcribe(audioData)
      if (!text?.trim()) return
      const filtered = filterHallucinations(text)
      if (!filtered) return
      const now = Date.now()
      const elapsedMs = now - recordingStartTimeRef.current
      if (isEditor) {
        editorRef.current?.appendText(filtered, elapsedMs)
      } else {
        setSegments((prev) => [
          ...prev,
          {
            id: `segment-${now}-${Math.random()}`,
            text: filtered,
            speaker: null,
            timestamp: now,
            isEdited: false,
            createdAt: now,
          },
        ])
      }
    } catch (err) {
      console.error("Transcription error:", err)
    }
  }

  const handleToggleRecord = () => {
    if (isRecording) {
      stopRecording()
    } else {
      recordingStartTimeRef.current = Date.now()
      startRecording(handleAudioChunk).catch((err) => {
        console.error("Failed to start recording:", err)
      })
    }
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
      setSegments((prev) => [
        ...prev,
        ...demoTexts.map((text, index) => ({
          id: `demo-${now}-${index}`,
          text,
          speaker: null,
          timestamp: now + index * 1000,
          isEdited: false,
          createdAt: now + index * 1000,
        })),
      ])
    }
  }

  const countLabel = isEditor
    ? (() => {
        const w = getEditorWordCount(editorContent)
        return `${w} ${w === 1 ? "woord" : "woorden"}`
      })()
    : `${segments.length} ${segments.length === 1 ? "segment" : "segmenten"}`

  const controlDockProps = {
    isModelLoaded,
    isModelLoading,
    loadingProgress,
    isWebGPUSupported,
    onDownloadModel,
    isRecording,
    recordingElapsedMs,
    mediaStream,
    onToggleRecord: handleToggleRecord,
    canRecord: true as const,
  }

  const modals = (
    <>
      <PromptDialog
        open={summarize.showPromptDialog}
        onOpenChange={summarize.setShowPromptDialog}
        customPrompt={summarize.customPrompt}
        onChangePrompt={summarize.setCustomPrompt}
        onSubmit={() => summarize.handleSummarize(true)}
      />
      <SummaryDialog
        open={summarize.showSummaryDialog}
        onOpenChange={summarize.setShowSummaryDialog}
        isSummarizing={summarize.isSummarizing}
        summarizationProgress={summarize.summarizationProgress}
        summarizationStatus={summarize.summarizationStatus}
        summarizationMethod={summarize.summarizationMethod}
        summary={summarize.summary}
      />
      <SettingsDialog
        open={showSettingsDialog}
        onOpenChange={setShowSettingsDialog}
        onAddDemoText={handleAddDemoText}
      />
    </>
  )

  if (isEditor) {
    return (
      <>
        {audioError && (
          <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 w-full max-w-md px-4">
            <Alert variant="destructive">
              <AlertDescription>{audioError}</AlertDescription>
            </Alert>
          </div>
        )}
        <SidebarProvider className="h-screen overflow-hidden">
          <Sidebar collapsible="none">
            <SidebarHeader>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    onClick={onClose}
                    title="Naar overzicht"
                    size="lg"
                  >
                    <Home />
                    <span className="truncate font-medium">{doc.name}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarHeader>
            <ControlDock {...controlDockProps} sidebar />
            <SidebarContent>
              <EditorFormatting editor={editor} />
              <EditorToolbar
                editor={editor}
                onSummarize={() => summarize.handleSummarize(false)}
                onSummarizeWithPrompt={() =>
                  summarize.setShowPromptDialog(true)
                }
                isSummarizing={summarize.isSummarizing}
                onSettings={() => setShowSettingsDialog(true)}
                onExportTxt={handleExportTxt}
                onExportDocx={handleExportDocx}
                onExportJson={handleExportJson}
              />
            </SidebarContent>
          </Sidebar>
          <SidebarInset className="overflow-y-auto bg-muted/40">
            <div className="min-h-full">
              <div className="h-full mx-auto bg-background shadow-md rounded-sm px-14 py-12">
                <TranscriptEditor
                  ref={editorRef}
                  initialContent={editorContent ?? ""}
                  onUpdate={setEditorContent}
                  onEditorChange={setEditor}
                />
              </div>
            </div>
          </SidebarInset>
        </SidebarProvider>
        {modals}
      </>
    )
  }

  return (
    <div className="flex h-screen bg-background">
      {audioError && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 w-full max-w-md px-4">
          <Alert variant="destructive">
            <AlertDescription>{audioError}</AlertDescription>
          </Alert>
        </div>
      )}

      {/* Narrow back navigation column — segments */}
      <div className="w-12 shrink-0 bg-card flex flex-col items-center pt-3">
        <Button
          variant="ghost"
          size="icon"
          onClick={onClose}
          title="Documenten"
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>
      </div>

      <div className="flex flex-1 min-w-0 overflow-hidden">
        <main className="flex-1 min-w-0 overflow-y-auto pb-24">
          <div className="max-w-4xl mx-auto px-6">
            <div className="py-3 flex items-center justify-between gap-4">
              <h1
                className="text-lg font-semibold truncate min-w-0"
                title={doc.name}
              >
                {doc.name}
              </h1>
              <span className="text-sm text-muted-foreground tabular-nums shrink-0">
                {countLabel}
              </span>
            </div>
            <div className="py-6 space-y-4">
              <SegmentList
                segments={segments}
                speakers={speakers}
                onUpdateSegment={handleUpdateSegment}
                onDeleteSegment={handleDeleteSegment}
                onMergeSegment={handleMergeSegment}
                onSplitSegment={handleSplitSegment}
                onSpeakerChange={handleSpeakerChange}
              />
            </div>
          </div>
        </main>

        <aside className="w-64 shrink-0 bg-card pt-3 px-6 pb-6 overflow-y-auto space-y-6">
          <div className="flex justify-end gap-3">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon">
                  <MoreVertical className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuItem onClick={handleExportTxt}>
                  Exporteer als TXT
                </DropdownMenuItem>
                <DropdownMenuItem onClick={handleExportDocx}>
                  Exporteer als DOCX
                </DropdownMenuItem>
                <DropdownMenuItem onClick={handleExportJson}>
                  Exporteer als JSON
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setShowSettingsDialog(true)}
              title="Instellingen"
            >
              <Settings className="h-4 w-4" />
            </Button>
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                className="w-full justify-start"
                disabled={summarize.isSummarizing || segments.length === 0}
              >
                <Sparkles className="h-4 w-4 mr-2" />
                {summarize.isSummarizing ? "Samenvatten..." : "Samenvatten"}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-48">
              <DropdownMenuItem
                onClick={() => summarize.handleSummarize(false)}
              >
                Standaard samenvatting
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => summarize.setShowPromptDialog(true)}
              >
                Custom prompt
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <SpeakerManagement
            speakers={speakers}
            onAddSpeaker={handleAddSpeaker}
            onRemoveSpeaker={handleRemoveSpeaker}
            onRenameSpeaker={handleRenameSpeaker}
          />
        </aside>
      </div>

      {modals}
      <ControlDock {...controlDockProps} />
    </div>
  )
}
