"use client"

import { useEditorState, type Editor } from "@tiptap/react"
import {
  SidebarMenuSubItem,
  SidebarMenuSubButton,
} from "@/components/ui/sidebar"

interface Heading {
  level: number
  text: string
  pos: number
}

function extractHeadings(editor: Editor): Heading[] {
  const headings: Heading[] = []
  editor.state.doc.descendants((node, pos) => {
    if (node.type.name === "heading") {
      headings.push({
        level: node.attrs.level as number,
        text: node.textContent,
        pos,
      })
    }
  })
  return headings
}

interface EditorOutlineProps {
  editor: Editor | null
}

export function EditorOutline({ editor }: EditorOutlineProps) {
  // Re-renders on editor transactions, but only when the headings actually change.
  const headings =
    useEditorState({
      editor,
      selector: ({ editor }) => (editor ? extractHeadings(editor) : []),
    }) ?? []

  if (headings.length === 0) {
    return (
      <SidebarMenuSubItem>
        <span className="px-2 text-xs text-muted-foreground">
          Geen koppen gevonden
        </span>
      </SidebarMenuSubItem>
    )
  }

  return (
    <>
      {headings.map((heading, i) => (
        <SidebarMenuSubItem key={i}>
          <SidebarMenuSubButton
            asChild
            size={heading.level === 1 ? "md" : "sm"}
          >
            <button
              style={{ paddingLeft: `${(heading.level - 1) * 8}px` }}
              onClick={() => {
                editor
                  ?.chain()
                  .focus()
                  .setTextSelection(heading.pos + 1)
                  .scrollIntoView()
                  .run()
              }}
            >
              <span className="truncate">
                {heading.text || <em className="text-muted-foreground">Lege kop</em>}
              </span>
            </button>
          </SidebarMenuSubButton>
        </SidebarMenuSubItem>
      ))}
    </>
  )
}
