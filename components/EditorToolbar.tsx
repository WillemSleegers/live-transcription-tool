"use client"

import { useState, useEffect } from "react"
import { Bold, Italic, List, ListOrdered, Clock, Sparkles, MoreVertical, Settings } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { getTimestampAtCursor } from "@/lib/utils"
import type { TranscriptEditorHandle } from "@/components/TranscriptEditor"

interface EditorToolbarProps {
  editorRef: React.RefObject<TranscriptEditorHandle | null>
  onSummarize: () => void
  onSummarizeWithPrompt: () => void
  isSummarizing: boolean
  onSettings: () => void
  onExportTxt: () => void
  onExportDocx: () => void
  onExportJson: () => void
}

export function EditorToolbar({ editorRef, onSummarize, onSummarizeWithPrompt, isSummarizing, onSettings, onExportTxt, onExportDocx, onExportJson }: EditorToolbarProps) {
  const [activeStates, setActiveStates] = useState({
    bold: false,
    italic: false,
    bulletList: false,
    orderedList: false,
  })

  useEffect(() => {
    const editor = editorRef.current?.getEditor()
    if (!editor) return

    const updateActiveStates = () => {
      setActiveStates({
        bold: editor.isActive("bold"),
        italic: editor.isActive("italic"),
        bulletList: editor.isActive("bulletList"),
        orderedList: editor.isActive("orderedList"),
      })
    }

    editor.on("transaction", updateActiveStates)
    return () => { editor.off("transaction", updateActiveStates) }
  }, [editorRef.current?.getEditor()])

  return (
    <aside className="hidden lg:flex w-20 bg-card pt-3 px-4 pb-4 flex-col gap-3">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon">
            <MoreVertical className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent side="left" className="w-48">
          <DropdownMenuItem onClick={onExportTxt}>Exporteer als TXT</DropdownMenuItem>
          <DropdownMenuItem onClick={onExportDocx}>Exporteer als DOCX</DropdownMenuItem>
          <DropdownMenuItem onClick={onExportJson}>Exporteer als JSON</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <Button variant="ghost" size="icon" onClick={onSettings} title="Instellingen">
        <Settings className="h-4 w-4" />
      </Button>
      <div className="h-2" />
      <Button
        variant="outline"
        size="icon"
        onClick={() => editorRef.current?.getEditor()?.chain().focus().toggleBold().run()}
        className={activeStates.bold ? "bg-accent" : ""}
        title="Vet"
      >
        <Bold className="h-4 w-4" />
      </Button>
      <Button
        variant="outline"
        size="icon"
        onClick={() => editorRef.current?.getEditor()?.chain().focus().toggleItalic().run()}
        className={activeStates.italic ? "bg-accent" : ""}
        title="Cursief"
      >
        <Italic className="h-4 w-4" />
      </Button>
      <div className="h-2" />
      <Button
        variant="outline"
        size="icon"
        onClick={() => editorRef.current?.getEditor()?.chain().focus().toggleBulletList().run()}
        className={activeStates.bulletList ? "bg-accent" : ""}
        title="Opsommingstekens"
      >
        <List className="h-4 w-4" />
      </Button>
      <Button
        variant="outline"
        size="icon"
        onClick={() => editorRef.current?.getEditor()?.chain().focus().toggleOrderedList().run()}
        className={activeStates.orderedList ? "bg-accent" : ""}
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
          const timestampMs = getTimestampAtCursor(editor)
          if (timestampMs !== null && timestampMs >= 0) {
            editor.chain().focus().insertTimestamp(timestampMs).run()
          }
        }}
        title="Voeg tijdstempel in"
      >
        <Clock className="h-4 w-4" />
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="outline"
            size="icon"
            disabled={isSummarizing}
            title="Samenvatten"
          >
            <Sparkles className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent side="left" className="w-48">
          <DropdownMenuItem onClick={onSummarize}>
            Standaard samenvatting
          </DropdownMenuItem>
          <DropdownMenuItem onClick={onSummarizeWithPrompt}>
            Custom prompt
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </aside>
  )
}
