"use client"

import { useState } from "react"
import { Sparkles, Settings, ChevronRight } from "lucide-react"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
} from "@/components/ui/sidebar"
import { EditorOutline } from "@/components/EditorOutline"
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

export function EditorToolbar({
  editorRef,
  onSummarize,
  onSummarizeWithPrompt,
  isSummarizing,
  onSettings,
  onExportTxt,
  onExportDocx,
  onExportJson,
}: EditorToolbarProps) {
  const [sections, setSections] = useState({ navigation: true, export: false })
  const toggle = (key: keyof typeof sections) =>
    setSections((prev) => ({ ...prev, [key]: !prev[key] }))

  return (
    <>
      <Collapsible
        open={sections.navigation}
        onOpenChange={() => toggle("navigation")}
      >
        <SidebarGroup>
          <SidebarMenu>
            <SidebarMenuItem>
              <CollapsibleTrigger asChild>
                <SidebarMenuButton>
                  <ChevronRight
                    className={`transition-transform duration-150 ${sections.navigation ? "rotate-90" : ""}`}
                  />
                  Navigatie
                </SidebarMenuButton>
              </CollapsibleTrigger>
            </SidebarMenuItem>
          </SidebarMenu>

          <CollapsibleContent>
            <SidebarGroupContent>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuSub>
                    <EditorOutline editorRef={editorRef} />
                  </SidebarMenuSub>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroupContent>
          </CollapsibleContent>
        </SidebarGroup>
      </Collapsible>

      <Collapsible
        open={sections.export}
        onOpenChange={() => toggle("export")}
      >
        <SidebarGroup>
          <SidebarMenu>
            <SidebarMenuItem>
              <CollapsibleTrigger asChild>
                <SidebarMenuButton>
                  <ChevronRight
                    className={`transition-transform duration-150 ${sections.export ? "rotate-90" : ""}`}
                  />
                  Exporteren
                </SidebarMenuButton>
              </CollapsibleTrigger>
            </SidebarMenuItem>
          </SidebarMenu>

          <CollapsibleContent>
            <SidebarGroupContent>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuSub>
                    <SidebarMenuSubItem>
                      <SidebarMenuSubButton asChild>
                        <button onClick={onExportTxt}>Exporteer als TXT</button>
                      </SidebarMenuSubButton>
                    </SidebarMenuSubItem>
                    <SidebarMenuSubItem>
                      <SidebarMenuSubButton asChild>
                        <button onClick={onExportDocx}>Exporteer als DOCX</button>
                      </SidebarMenuSubButton>
                    </SidebarMenuSubItem>
                    <SidebarMenuSubItem>
                      <SidebarMenuSubButton asChild>
                        <button onClick={onExportJson}>Exporteer als JSON</button>
                      </SidebarMenuSubButton>
                    </SidebarMenuSubItem>
                    <SidebarMenuSubItem>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <SidebarMenuSubButton asChild>
                            <button disabled={isSummarizing}>
                              <Sparkles className="h-3.5 w-3.5" />
                              {isSummarizing ? "Samenvatten..." : "Samenvatten"}
                            </button>
                          </SidebarMenuSubButton>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent side="right" className="w-48">
                          <DropdownMenuItem onClick={onSummarize}>
                            Standaard samenvatting
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={onSummarizeWithPrompt}>
                            Custom prompt
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </SidebarMenuSubItem>
                    <SidebarMenuSubItem>
                      <SidebarMenuSubButton asChild>
                        <button onClick={onSettings}>
                          <Settings className="h-3.5 w-3.5" />
                          Instellingen
                        </button>
                      </SidebarMenuSubButton>
                    </SidebarMenuSubItem>
                  </SidebarMenuSub>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroupContent>
          </CollapsibleContent>
        </SidebarGroup>
      </Collapsible>
    </>
  )
}
