import React from "react";
import * as LucideIcons from "lucide-react";

interface DynamicIconProps {
  name: string;
  size?: number;
  className?: string;
  style?: React.CSSProperties;
}

export function DynamicIcon({ name, size = 20, className = "", style }: DynamicIconProps) {
  const IconComponent = name ? (LucideIcons as any)[name] : null;
  if (IconComponent) {
    return <IconComponent size={size} className={className} style={style} />;
  }
  // If the value is an emoji or short label, render it as text rather than a generic icon.
  if (name && !/^[A-Za-z]+$/.test(name)) {
    return <span className={className} style={{ fontSize: size, lineHeight: 1, ...style }}>{name}</span>;
  }
  // Sensible default instead of a question-mark icon.
  const Fallback = (LucideIcons as any)["BookOpen"];
  return <Fallback size={size} className={className} style={style} />;
}
