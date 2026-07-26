"use client";

/**
 * Lightweight rich-text editor for lesson content.
 *
 * - contentEditable surface that preserves pasted formatting AND images
 *   (e.g. copy a section from a webpage/doc and paste it here).
 * - Pasted raw images (screenshots) are uploaded via onImageUpload and inserted.
 * - Toolbar: bold, italic, heading, list, and insert-image (file upload).
 * - Emits HTML via onChange; render it on the student side with
 *   dangerouslySetInnerHTML. Content is authored by trusted staff only.
 */
import { useRef, useEffect, useState, useCallback } from "react";
import { Bold, Italic, Heading, List, Image as ImageIcon, Loader2, Link as LinkIcon } from "lucide-react";

interface Props {
  value: string;
  onChange: (html: string) => void;
  onImageUpload?: (file: File) => Promise<string | null>;
  placeholder?: string;
}

export default function RichTextEditor({ value, onChange, onImageUpload, placeholder }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [uploading, setUploading] = useState(false);

  // Initialize / sync content from the outside without clobbering the caret while typing.
  useEffect(() => {
    const el = ref.current;
    if (el && document.activeElement !== el && el.innerHTML !== (value || "")) {
      el.innerHTML = value || "";
    }
  }, [value]);

  const emit = useCallback(() => {
    if (ref.current) onChange(ref.current.innerHTML);
  }, [onChange]);

  const exec = (cmd: string, arg?: string) => {
    ref.current?.focus();
    document.execCommand(cmd, false, arg);
    emit();
  };

  const insertImageFile = useCallback(
    async (file: File) => {
      if (!onImageUpload) return;
      setUploading(true);
      const url = await onImageUpload(file);
      setUploading(false);
      if (url) {
        ref.current?.focus();
        document.execCommand("insertImage", false, url);
        emit();
      }
    },
    [onImageUpload, emit]
  );

  const handlePaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    const items = e.clipboardData?.items;
    if (items) {
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        if (it.type.startsWith("image/")) {
          const file = it.getAsFile();
          if (file) {
            e.preventDefault();
            void insertImageFile(file);
            return;
          }
        }
      }
    }
    // Otherwise allow the default paste so rich text + <img> tags are preserved.
  };

  const btn: React.CSSProperties = {
    background: "var(--primary-card)", border: "1px solid var(--primary-border)", borderRadius: "6px",
    padding: "0.35rem 0.55rem", cursor: "pointer", color: "var(--text-main)", display: "inline-flex", alignItems: "center", gap: "0.25rem", fontSize: "0.8rem",
  };

  return (
    <div style={{ border: "1px solid var(--primary-border)", borderRadius: "10px", overflow: "hidden", background: "#fff" }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem", padding: "0.5rem", borderBottom: "1px solid var(--primary-border)", background: "var(--primary-dark)" }}>
        <button type="button" style={btn} title="Bold" onMouseDown={(e) => { e.preventDefault(); exec("bold"); }}><Bold size={14} /></button>
        <button type="button" style={btn} title="Italic" onMouseDown={(e) => { e.preventDefault(); exec("italic"); }}><Italic size={14} /></button>
        <button type="button" style={btn} title="Heading" onMouseDown={(e) => { e.preventDefault(); exec("formatBlock", "<h3>"); }}><Heading size={14} /> Heading</button>
        <button type="button" style={btn} title="Bullet list" onMouseDown={(e) => { e.preventDefault(); exec("insertUnorderedList"); }}><List size={14} /> List</button>
        <button type="button" style={btn} title="Insert link" onMouseDown={(e) => { e.preventDefault(); const url = prompt("Link URL"); if (url) exec("createLink", url); }}><LinkIcon size={14} /></button>
        <label style={{ ...btn }} title="Insert image">
          {uploading ? <Loader2 size={14} className="animate-spin" /> : <ImageIcon size={14} />} Image
          <input type="file" accept="image/*" style={{ display: "none" }} onChange={(e) => { const f = e.target.files?.[0]; if (f) void insertImageFile(f); e.currentTarget.value = ""; }} />
        </label>
        <span style={{ marginLeft: "auto", fontSize: "0.72rem", color: "var(--text-muted)", alignSelf: "center" }}>Tip: paste text & images directly</span>
      </div>
      <div
        ref={ref}
        contentEditable
        suppressContentEditableWarning
        onInput={emit}
        onBlur={emit}
        onPaste={handlePaste}
        data-placeholder={placeholder || "Write the lesson content here. Paste formatted text and images."}
        style={{ minHeight: "220px", maxHeight: "440px", overflowY: "auto", padding: "1rem", color: "var(--text-main)", lineHeight: 1.7, fontSize: "0.95rem", outline: "none" }}
      />
      <style>{`
        [contenteditable][data-placeholder]:empty:before { content: attr(data-placeholder); color: var(--text-muted); }
        [contenteditable] img { max-width: 100%; height: auto; border-radius: 8px; margin: 0.5rem 0; }
        [contenteditable] h3 { font-size: 1.15rem; font-weight: 800; margin: 0.75rem 0 0.35rem; }
        [contenteditable] ul { padding-left: 1.25rem; list-style: disc; }
        [contenteditable] a { color: var(--accent-electric); text-decoration: underline; }
      `}</style>
    </div>
  );
}
