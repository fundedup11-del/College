"use client";

/**
 * Transcript panel with search and (when timestamps are present) click-to-seek.
 *
 * Transcript format: plain paragraphs, optionally prefixed with `[mm:ss]` or
 * `[hh:mm:ss]` timestamps, e.g. "[01:23] Welcome to the lesson". Lines without a
 * timestamp render as plain, non-seekable segments.
 *
 * Requirements: 2.4
 */
import { useMemo, useState } from "react";
import { Search } from "lucide-react";

interface Segment {
  time: number | null;
  text: string;
}

function parseTimestamp(token: string): number | null {
  const parts = token.split(":").map((p) => parseInt(p, 10));
  if (parts.some((n) => Number.isNaN(n))) return null;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return null;
}

function parseTranscript(transcript: string): Segment[] {
  return transcript
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const match = line.match(/^\[(\d{1,2}:\d{2}(?::\d{2})?)\]\s*(.*)$/);
      if (match) {
        return { time: parseTimestamp(match[1]), text: match[2] };
      }
      return { time: null, text: line };
    });
}

function fmt(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export default function TranscriptPanel({
  transcript,
  onSeek,
}: {
  transcript: string;
  onSeek?: (seconds: number) => void;
}) {
  const [query, setQuery] = useState("");
  const segments = useMemo(() => parseTranscript(transcript), [transcript]);

  const q = query.trim().toLowerCase();
  const visible = q
    ? segments.filter((seg) => seg.text.toLowerCase().includes(q))
    : segments;

  const highlight = (text: string) => {
    if (!q) return text;
    const idx = text.toLowerCase().indexOf(q);
    if (idx === -1) return text;
    return (
      <>
        {text.slice(0, idx)}
        <mark style={{ background: "var(--accent-gold-dim, #fde68a)", color: "inherit" }}>
          {text.slice(idx, idx + q.length)}
        </mark>
        {text.slice(idx + q.length)}
      </>
    );
  };

  return (
    <div style={{ background: "var(--primary-card)", border: "1px solid var(--primary-border)", borderRadius: "12px", padding: "1rem", display: "flex", flexDirection: "column", gap: "0.75rem", maxHeight: "480px" }}>
      <div style={{ position: "relative" }}>
        <Search size={15} style={{ position: "absolute", left: "0.7rem", top: "50%", transform: "translateY(-50%)", color: "var(--text-muted)" }} />
        <input
          type="search"
          placeholder="Search transcript..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          style={{ width: "100%", padding: "0.5rem 0.75rem 0.5rem 2.1rem", background: "var(--primary-dark)", border: "1px solid var(--primary-border)", borderRadius: "8px", color: "var(--text-main)", outline: "none", boxSizing: "border-box", fontSize: "0.85rem" }}
        />
      </div>
      <div style={{ overflowY: "auto", display: "flex", flexDirection: "column", gap: "0.4rem" }}>
        {visible.length === 0 ? (
          <p style={{ color: "var(--text-muted)", fontSize: "0.85rem", padding: "0.5rem" }}>No matching lines.</p>
        ) : (
          visible.map((seg, i) => (
            <div key={i} style={{ display: "flex", gap: "0.6rem", fontSize: "0.88rem", lineHeight: 1.5 }}>
              {seg.time !== null && onSeek ? (
                <button
                  onClick={() => onSeek(seg.time as number)}
                  style={{ flexShrink: 0, background: "none", border: "none", color: "var(--accent-electric)", cursor: "pointer", fontWeight: 700, fontFamily: "monospace", padding: 0 }}
                  title="Jump to this point"
                >
                  {fmt(seg.time)}
                </button>
              ) : seg.time !== null ? (
                <span style={{ flexShrink: 0, color: "var(--text-muted)", fontFamily: "monospace" }}>{fmt(seg.time)}</span>
              ) : null}
              <span style={{ color: "var(--text-secondary)" }}>{highlight(seg.text)}</span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
