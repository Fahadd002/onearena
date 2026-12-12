"use client";

import { useEffect } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import TextAlign from "@tiptap/extension-text-align";
import Highlight from "@tiptap/extension-highlight";
import { TextStyle } from "@tiptap/extension-text-style";
import Color from "@tiptap/extension-color";
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Code,
  Heading1,
  Heading2,
  Heading3,
  Highlighter,
  Italic,
  Link2,
  List,
  ListOrdered,
  Minus,
  Pilcrow,
  Quote,
  Redo2,
  RemoveFormatting,
  SquareCode,
  Strikethrough,
  Underline,
  Undo2,
  type LucideIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";

const editorClass = [
  "min-h-[180px] w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm leading-relaxed",
  "[&_.tiptap]:min-h-[160px] [&_.tiptap]:outline-none",
  "[&_.tiptap_p]:my-2 [&_.tiptap_h1]:mb-2 [&_.tiptap_h1]:text-xl [&_.tiptap_h1]:font-bold",
  "[&_.tiptap_h2]:mb-2 [&_.tiptap_h2]:text-lg [&_.tiptap_h2]:font-semibold",
  "[&_.tiptap_h3]:mb-1 [&_.tiptap_h3]:text-base [&_.tiptap_h3]:font-semibold",
  "[&_.tiptap_hr]:my-3 [&_.tiptap_hr]:border-border",
  "[&_.tiptap_ul]:my-2 [&_.tiptap_ul]:list-disc [&_.tiptap_ul]:pl-5",
  "[&_.tiptap_ol]:my-2 [&_.tiptap_ol]:list-decimal [&_.tiptap_ol]:pl-5",
  "[&_.tiptap_blockquote]:border-l-2 [&_.tiptap_blockquote]:border-border [&_.tiptap_blockquote]:pl-4 [&_.tiptap_blockquote]:text-muted-foreground",
  "[&_.tiptap_pre]:my-2 [&_.tiptap_pre]:overflow-x-auto [&_.tiptap_pre]:rounded-md [&_.tiptap_pre]:bg-muted [&_.tiptap_pre]:p-3 [&_.tiptap_pre]:font-mono [&_.tiptap_pre]:text-xs",
  "[&_.tiptap_code]:rounded [&_.tiptap_code]:bg-muted [&_.tiptap_code]:px-1 [&_.tiptap_code]:py-0.5 [&_.tiptap_code]:font-mono [&_.tiptap_code]:text-xs",
  "[&_.tiptap_mark]:rounded [&_.tiptap_mark]:px-0.5",
  "[&_.tiptap_a]:text-primary [&_.tiptap_a]:underline",
].join(" ");

function ToolbarButton({
  icon: Icon,
  label,
  onClick,
  isActive,
  disabled,
}: {
  icon: LucideIcon;
  label: string;
  onClick: () => void;
  isActive?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "grid size-7 place-items-center rounded text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-40",
        isActive && "bg-primary/10 text-primary",
      )}
    >
      <Icon className="size-3.5" />
    </button>
  );
}

function Divider() {
  return <span className="mx-0.5 h-4 w-px bg-border" />;
}

export function TermsEditor({
  value,
  onChange,
  className,
}: {
  value: string;
  onChange: (html: string) => void;
  className?: string;
}) {
  const editor = useEditor({
    extensions: [
      StarterKit,
      TextStyle,
      Color,
      Highlight.configure({ multicolor: true }),
      TextAlign.configure({ types: ["heading", "paragraph"] }),
    ],
    content: value,
    immediatelyRender: false,
    editorProps: {
      attributes: {
        class: "tiptap focus:outline-none",
      },
    },
    onUpdate: ({ editor: instance }) => {
      onChange(instance.getHTML());
    },
  });

  useEffect(() => {
    if (editor && value !== editor.getHTML()) {
      editor.commands.setContent(value, { emitUpdate: false });
    }
  }, [editor, value]);

  const setLink = () => {
    if (!editor) return;
    const previous = editor.getAttributes("link").href as string | undefined;
    const url = window.prompt("Enter URL", previous ?? "https://");
    if (url === null) return;
    if (url === "") {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
      return;
    }
    editor.chain().focus().extendMarkRange("link").setLink({ href: url }).run();
  };

  const groups: {
    key: string;
    items: {
      icon: LucideIcon;
      label: string;
      onClick: () => void;
      isActive?: boolean;
      disabled?: boolean;
    }[];
  }[] = [
    {
      key: "blocks",
      items: [
        { icon: Pilcrow, label: "Paragraph", onClick: () => editor?.chain().focus().setParagraph().run(), isActive: editor?.isActive("paragraph") },
        { icon: Heading1, label: "Heading 1", onClick: () => editor?.chain().focus().toggleHeading({ level: 1 }).run(), isActive: editor?.isActive("heading", { level: 1 }) },
        { icon: Heading2, label: "Heading 2", onClick: () => editor?.chain().focus().toggleHeading({ level: 2 }).run(), isActive: editor?.isActive("heading", { level: 2 }) },
        { icon: Heading3, label: "Heading 3", onClick: () => editor?.chain().focus().toggleHeading({ level: 3 }).run(), isActive: editor?.isActive("heading", { level: 3 }) },
      ],
    },
    {
      key: "marks",
      items: [
        { icon: Bold, label: "Bold", onClick: () => editor?.chain().focus().toggleBold().run(), isActive: editor?.isActive("bold") },
        { icon: Italic, label: "Italic", onClick: () => editor?.chain().focus().toggleItalic().run(), isActive: editor?.isActive("italic") },
        { icon: Underline, label: "Underline", onClick: () => editor?.chain().focus().toggleUnderline().run(), isActive: editor?.isActive("underline") },
        { icon: Strikethrough, label: "Strikethrough", onClick: () => editor?.chain().focus().toggleStrike().run(), isActive: editor?.isActive("strike") },
        { icon: Code, label: "Inline code", onClick: () => editor?.chain().focus().toggleCode().run(), isActive: editor?.isActive("code") },
        { icon: Highlighter, label: "Highlight", onClick: () => editor?.chain().focus().toggleHighlight().run(), isActive: editor?.isActive("highlight") },
      ],
    },
    {
      key: "align",
      items: [
        { icon: AlignLeft, label: "Align left", onClick: () => editor?.chain().focus().setTextAlign("left").run(), isActive: editor?.isActive({ textAlign: "left" }) },
        { icon: AlignCenter, label: "Align center", onClick: () => editor?.chain().focus().setTextAlign("center").run(), isActive: editor?.isActive({ textAlign: "center" }) },
        { icon: AlignRight, label: "Align right", onClick: () => editor?.chain().focus().setTextAlign("right").run(), isActive: editor?.isActive({ textAlign: "right" }) },
        { icon: AlignJustify, label: "Align justify", onClick: () => editor?.chain().focus().setTextAlign("justify").run(), isActive: editor?.isActive({ textAlign: "justify" }) },
      ],
    },
    {
      key: "lists",
      items: [
        { icon: List, label: "Bullet list", onClick: () => editor?.chain().focus().toggleBulletList().run(), isActive: editor?.isActive("bulletList") },
        { icon: ListOrdered, label: "Ordered list", onClick: () => editor?.chain().focus().toggleOrderedList().run(), isActive: editor?.isActive("orderedList") },
      ],
    },
    {
      key: "blocks2",
      items: [
        { icon: Quote, label: "Blockquote", onClick: () => editor?.chain().focus().toggleBlockquote().run(), isActive: editor?.isActive("blockquote") },
        { icon: SquareCode, label: "Code block", onClick: () => editor?.chain().focus().toggleCodeBlock().run(), isActive: editor?.isActive("codeBlock") },
        { icon: Minus, label: "Horizontal rule", onClick: () => editor?.chain().focus().setHorizontalRule().run() },
        { icon: Link2, label: "Link", onClick: setLink, isActive: editor?.isActive("link") },
        { icon: RemoveFormatting, label: "Clear formatting", onClick: () => editor?.chain().focus().unsetAllMarks().clearNodes().run() },
      ],
    },
    {
      key: "history",
      items: [
        { icon: Undo2, label: "Undo", onClick: () => editor?.chain().focus().undo().run(), disabled: !editor?.can().undo() },
        { icon: Redo2, label: "Redo", onClick: () => editor?.chain().focus().redo().run(), disabled: !editor?.can().redo() },
      ],
    },
  ];

  return (
    <div className={cn("rounded-md border border-input", className)}>
      <div className="flex flex-wrap items-center gap-0.5 border-b border-input px-1.5 py-1">
        {groups.map((group, groupIndex) => (
          <span key={group.key} className="flex items-center gap-0.5">
            {groupIndex > 0 && <Divider />}
            {group.items.map((item) => (
              <ToolbarButton key={item.label} {...item} />
            ))}
          </span>
        ))}

        <span className="flex items-center gap-1">
          <Divider />
          <label className="flex items-center gap-1 text-2xs text-muted-foreground" title="Text color">
            <input
              type="color"
              defaultValue="#e11d48"
              onMouseDown={(event) => event.preventDefault()}
              onChange={(event) => editor?.chain().focus().setColor(event.target.value).run()}
              className="size-6 cursor-pointer rounded border border-border bg-transparent p-0.5"
            />
          </label>
        </span>
      </div>

      <EditorContent editor={editor} className={editorClass} />
    </div>
  );
}