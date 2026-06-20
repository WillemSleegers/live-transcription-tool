"use client"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"

interface SettingsDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onAddDemoText: () => void
}

export function SettingsDialog({ open, onOpenChange, onAddDemoText }: SettingsDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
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
                onAddDemoText()
                onOpenChange(false)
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
  )
}
