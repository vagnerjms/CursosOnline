import React from "react";

type BadgeTone = "neutral" | "amber" | "emerald" | "rose" | "oxford" | "gold";

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral: "bg-[#F1EEE7] text-[#475569] border-[#E4DFD4]",
  amber: "bg-[#FEF7E6] text-[#92540B] border-[#F0D7A7]",
  emerald: "bg-[#ECF7F0] text-[#166534] border-[#BBE0C8]",
  rose: "bg-[#FDF2F2] text-[#991B1B] border-[#F3C6C6]",
  oxford: "bg-[#0F1E36] text-[#F8F7F4] border-[#0F1E36]",
  gold: "bg-[#F5EFE2] text-[#7A5B22] border-[#E3CFA9]",
};

export function Badge({
  children,
  tone = "neutral",
  className = "",
}: {
  children: React.ReactNode;
  tone?: BadgeTone;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium tracking-wide ${TONE_CLASSES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}
