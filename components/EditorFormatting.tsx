"use client"

import { useState, useEffect } from "react"
import { Bold, Italic, List, ListOrdered, LayoutList, ChevronRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarMenuSub,
} from "@/components/ui/sidebar"
import { EditorOutline } from "@/components/EditorOutline"
import type { TranscriptEditorHandle } from "@/components/TranscriptEditor"

interface EditorFormattingProps {
  editorRef: React.RefObject<TranscriptEditorHandle | null>
}

export function EditorFormatting({ editorRef }: EditorFormattingProps) {
  const [open, setOpen] = useState(true)
  const [showOutline, setShowOutline] = useState(false)
  const [active, setActive] = useState({
    bold: false,
    italic: false,
    bulletList: false,
    orderedList: false,
    heading1: false,
    heading2: false,
    heading3: false,
  })

  useEffect(() => {
    const editor = editorRef.current?.getEditor()
    if (!editor) return

    const update = () => {
      setActive({
        bold: editor.isActive("bold"),
        italic: editor.isActive("italic"),
        bulletList: editor.isActive("bulletList"),
        orderedList: editor.isActive("orderedList"),
        heading1: editor.isActive("heading", { level: 1 }),
        heading2: editor.isActive("heading", { level: 2 }),
        heading3: editor.isActive("heading", { level: 3 }),
      })
    }

    editor.on("transaction", update)
    return () => {
      editor.off("transaction", update)
    }
  }, [editorRef.current?.getEditor()])

  const editor = () => editorRef.current?.getEditor()

  const btn = (isActive: boolean) =>
    `h-7 w-full ${isActive ? "bg-sidebar-accent" : ""}`

  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <SidebarGroup>
        <SidebarMenu>
          <SidebarMenuItem>
            <CollapsibleTrigger asChild>
              <SidebarMenuButton>
                <ChevronRight
                  className={`transition-transform duration-150 ${open ? "rotate-90" : ""}`}
                />
                Opmaak
              </SidebarMenuButton>
            </CollapsibleTrigger>
          </SidebarMenuItem>
        </SidebarMenu>

        <CollapsibleContent>
          <SidebarGroupContent className="px-2 pt-1 space-y-1">
            <div className="grid grid-cols-3 gap-1">
              {([1, 2, 3] as const).map((level) => (
                <Button
                  key={level}
                  variant="ghost"
                  size="sm"
                  className={`${btn(active[`heading${level}` as "heading1" | "heading2" | "heading3"])} font-bold text-xs`}
                  onClick={() => editor()?.chain().focus().toggleHeading({ level }).run()}
                  title={`Kop ${level}`}
                >
                  H{level}
                </Button>
              ))}
              <Button
                variant="ghost"
                size="sm"
                className={btn(active.bold)}
                onClick={() => editor()?.chain().focus().toggleBold().run()}
                title="Vet"
              >
                <Bold className="h-3.5 w-3.5" />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className={btn(active.italic)}
                onClick={() => editor()?.chain().focus().toggleItalic().run()}
                title="Cursief"
              >
                <Italic className="h-3.5 w-3.5" />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className={btn(active.bulletList)}
                onClick={() => editor()?.chain().focus().toggleBulletList().run()}
                title="Opsommingstekens"
              >
                <List className="h-3.5 w-3.5" />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className={btn(active.orderedList)}
                onClick={() => editor()?.chain().focus().toggleOrderedList().run()}
                title="Genummerde lijst"
              >
                <ListOrdered className="h-3.5 w-3.5" />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className={btn(showOutline)}
                onClick={() => setShowOutline((v) => !v)}
                title="Overzicht"
              >
                <LayoutList className="h-3.5 w-3.5" />
              </Button>
            </div>

            {showOutline && (
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuSub>
                    <EditorOutline editorRef={editorRef} />
                  </SidebarMenuSub>
                </SidebarMenuItem>
              </SidebarMenu>
            )}
          </SidebarGroupContent>
        </CollapsibleContent>
      </SidebarGroup>
    </Collapsible>
  )
}
