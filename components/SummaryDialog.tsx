"use client"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Progress } from "@/components/ui/progress"
import { Textarea } from "@/components/ui/textarea"
import type { SummarizationMethod } from "@/lib/summarization"

interface PromptDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  customPrompt: string
  onChangePrompt: (value: string) => void
  onSubmit: () => void
}

export function PromptDialog({ open, onOpenChange, customPrompt, onChangePrompt, onSubmit }: PromptDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Custom Prompt</DialogTitle>
          <DialogDescription>
            Geef instructies voor hoe de samenvatting gegenereerd moet worden
          </DialogDescription>
        </DialogHeader>
        <Textarea
          value={customPrompt}
          onChange={(e) => onChangePrompt(e.target.value)}
          placeholder="Bijv: Vat deze transcriptie samen in 3 korte paragrafen..."
          rows={6}
        />
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Annuleren
          </Button>
          <Button onClick={onSubmit}>Samenvatten</Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

interface SummaryDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  isSummarizing: boolean
  summarizationProgress: number
  summarizationStatus: string
  summarizationMethod: SummarizationMethod | null
  summary: string
}

export function SummaryDialog({
  open,
  onOpenChange,
  isSummarizing,
  summarizationProgress,
  summarizationStatus,
  summarizationMethod,
  summary,
}: SummaryDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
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
              <Button variant="default" onClick={() => onOpenChange(false)}>
                Sluiten
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
