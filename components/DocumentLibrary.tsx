"use client"

import { useState } from "react"
import { FileText, ListTree, Plus, MoreVertical, Pencil, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { ControlDock } from "@/components/ControlDock"
import type { DocumentType, TranscriptDocument } from "@/lib/types"
import { getEditorWordCount } from "@/lib/utils"

interface DocumentLibraryProps {
  documents: TranscriptDocument[]
  onOpen: (id: string) => void
  onCreate: (type: DocumentType) => void
  onRename: (id: string, name: string) => void
  onDelete: (id: string) => void
  isModelLoaded: boolean
  isModelLoading: boolean
  loadingProgress: number
  isWebGPUSupported: boolean
  onDownloadModel: () => void
}

function documentSummary(doc: TranscriptDocument): string {
  if (doc.type === "editor") {
    const words = getEditorWordCount(doc.editorContent)
    return `${words} ${words === 1 ? "woord" : "woorden"}`
  }
  const count = doc.segments.length
  return `${count} ${count === 1 ? "segment" : "segmenten"}`
}

function formatUpdated(ts: number): string {
  return new Date(ts).toLocaleString("nl-NL", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  })
}

export function DocumentLibrary({
  documents,
  onOpen,
  onCreate,
  onRename,
  onDelete,
  isModelLoaded,
  isModelLoading,
  loadingProgress,
  isWebGPUSupported,
  onDownloadModel,
}: DocumentLibraryProps) {
  const [renameTarget, setRenameTarget] = useState<TranscriptDocument | null>(null)
  const [renameValue, setRenameValue] = useState("")
  const [deleteTarget, setDeleteTarget] = useState<TranscriptDocument | null>(null)

  const sorted = [...documents].sort((a, b) => b.updatedAt - a.updatedAt)

  const startRename = (doc: TranscriptDocument) => {
    setRenameTarget(doc)
    setRenameValue(doc.name)
  }

  const confirmRename = () => {
    if (renameTarget) onRename(renameTarget.id, renameValue)
    setRenameTarget(null)
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-3xl mx-auto px-6 pt-12 pb-28 space-y-8">
        {/* Header */}
        <div className="space-y-1">
          <h1 className="text-3xl font-bold">LTT</h1>
          <p className="text-muted-foreground">
            Live Transcription Tool — kies een document of maak een nieuw aan.
          </p>
        </div>

        {/* Create */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            onClick={() => onCreate("editor")}
            className="flex items-start gap-3 rounded-lg border bg-card p-4 text-left transition-colors hover:border-accent hover:bg-accent/30"
          >
            <FileText className="h-5 w-5 mt-0.5 text-primary shrink-0" />
            <div>
              <div className="flex items-center gap-2 font-medium">
                Nieuw tekstdocument <Plus className="h-4 w-4 text-muted-foreground" />
              </div>
              <p className="text-sm text-muted-foreground">
                Eén doorlopend, bewerkbaar transcript.
              </p>
            </div>
          </button>
          <button
            onClick={() => onCreate("segments")}
            className="flex items-start gap-3 rounded-lg border bg-card p-4 text-left transition-colors hover:border-accent hover:bg-accent/30"
          >
            <ListTree className="h-5 w-5 mt-0.5 text-primary shrink-0" />
            <div>
              <div className="flex items-center gap-2 font-medium">
                Nieuw segmentdocument <Plus className="h-4 w-4 text-muted-foreground" />
              </div>
              <p className="text-sm text-muted-foreground">
                Losse segmenten met sprekers en tijdstempels.
              </p>
            </div>
          </button>
        </div>

        {/* Document list */}
        <div className="space-y-2">
          <h2 className="text-sm font-medium text-muted-foreground">
            Documenten ({documents.length})
          </h2>

          {sorted.length === 0 ? (
            <div className="rounded-lg border border-dashed p-8 text-center text-muted-foreground">
              Nog geen documenten. Maak er hierboven een aan.
            </div>
          ) : (
            <ul className="space-y-2">
              {sorted.map((doc) => {
                const Icon = doc.type === "editor" ? FileText : ListTree
                return (
                  <li
                    key={doc.id}
                    className="flex items-center gap-3 rounded-lg border bg-card p-3 transition-colors hover:border-accent"
                  >
                    <button
                      onClick={() => onOpen(doc.id)}
                      className="flex flex-1 items-center gap-3 text-left min-w-0"
                    >
                      <Icon className="h-5 w-5 shrink-0 text-muted-foreground" />
                      <div className="min-w-0">
                        <div className="truncate font-medium">{doc.name}</div>
                        <div className="text-xs text-muted-foreground">
                          {documentSummary(doc)} · bijgewerkt {formatUpdated(doc.updatedAt)}
                        </div>
                      </div>
                    </button>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0">
                          <MoreVertical className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => startRename(doc)}>
                          <Pencil className="h-4 w-4 mr-2" />
                          Hernoemen
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => setDeleteTarget(doc)}
                          className="text-destructive focus:text-destructive"
                        >
                          <Trash2 className="h-4 w-4 mr-2" />
                          Verwijderen
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      </div>

      {/* Rename dialog */}
      <Dialog open={renameTarget !== null} onOpenChange={(open) => !open && setRenameTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Document hernoemen</DialogTitle>
            <DialogDescription>Geef dit document een nieuwe naam.</DialogDescription>
          </DialogHeader>
          <Input
            value={renameValue}
            onChange={(e) => setRenameValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") confirmRename()
            }}
            autoFocus
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setRenameTarget(null)}>
              Annuleren
            </Button>
            <Button onClick={confirmRename}>Opslaan</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete confirmation */}
      <AlertDialog open={deleteTarget !== null} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Document verwijderen</AlertDialogTitle>
            <AlertDialogDescription>
              Weet je zeker dat je &quot;{deleteTarget?.name}&quot; wilt verwijderen? Deze
              actie kan niet ongedaan worden gemaakt.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuleren</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (deleteTarget) onDelete(deleteTarget.id)
                setDeleteTarget(null)
              }}
            >
              Verwijderen
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Persistent control dock — record is disabled until a document is open */}
      <ControlDock
        isModelLoaded={isModelLoaded}
        isModelLoading={isModelLoading}
        loadingProgress={loadingProgress}
        isWebGPUSupported={isWebGPUSupported}
        onDownloadModel={onDownloadModel}
        isRecording={false}
        recordingElapsedMs={0}
        mediaStream={null}
        onToggleRecord={() => {}}
        canRecord={false}
        recordDisabledHint="Open een document om op te nemen"
      />
    </div>
  )
}
