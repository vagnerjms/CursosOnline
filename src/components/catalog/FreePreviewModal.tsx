"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { PlayCircle, X, Clock, ArrowRight } from "lucide-react";

interface FreePreviewButtonProps {
  lessonTitle: string;
  moduleTitle: string;
  summary: string | null;
  contentMarkdown: string | null;
  durationMinutes: number;
  checkoutHref: string;
  isEnrolled: boolean;
  courseSlug: string;
}

export function FreePreviewButton({
  lessonTitle,
  moduleTitle,
  summary,
  contentMarkdown,
  durationMinutes,
  checkoutHref,
  isEnrolled,
  courseSlug,
}: FreePreviewButtonProps) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1 rounded-full border border-[#E3CFA9] bg-gold-soft px-2.5 py-0.5 text-[11px] font-semibold text-[#7A5B22] hover:border-oxford hover:text-oxford transition-colors"
      >
        <PlayCircle className="h-3 w-3" />
        Prévia gratuita
      </button>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Prévia gratuita: ${lessonTitle}`}
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-oxford/75 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="academic-card w-full max-w-2xl overflow-hidden rounded-2xl bg-paper shadow-2xl"
          >
            <div className="flex items-start justify-between gap-4 border-b border-border-warm bg-oxford px-6 py-5 text-white">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#D8B878]">
                  Aula Demonstrativa · {moduleTitle}
                </p>
                <h3 className="mt-1 font-serif text-xl font-semibold text-white">
                  {lessonTitle}
                </h3>
                <p className="mt-1 inline-flex items-center gap-1 text-xs text-[#CBD5E1]">
                  <Clock className="h-3.5 w-3.5 text-[#D8B878]" />
                  Duração estimada: {durationMinutes} min
                </p>
              </div>
              <button
                type="button"
                aria-label="Fechar prévia"
                onClick={() => setOpen(false)}
                className="rounded-md p-1.5 text-[#CBD5E1] hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="max-h-[60vh] overflow-y-auto p-6 space-y-4">
              {summary && (
                <div className="rounded-lg border border-border-warm bg-ivory p-4 text-sm text-oxford">
                  <p className="text-xs font-semibold uppercase tracking-wider text-gold-dark">
                    Objetivos desta aula
                  </p>
                  <p className="mt-1 leading-relaxed">{summary}</p>
                </div>
              )}

              <div className="space-y-2 text-sm leading-relaxed text-[#2D3748] whitespace-pre-line">
                {contentMarkdown ||
                  "Esta aula inaugural apresenta o percurso acadêmico, a metodologia aplicada e os critérios de avaliação para obtenção do certificado digital."}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-warm bg-ivory px-6 py-4">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="text-xs font-medium text-[#5A6577] hover:text-oxford"
              >
                Fechar prévia
              </button>
              <Link
                href={isEnrolled ? `/aluno/cursos/${courseSlug}` : checkoutHref}
                onClick={() => setOpen(false)}
                className="inline-flex items-center gap-1.5 rounded-md bg-oxford px-4 py-2 text-xs font-semibold text-white hover:bg-navy"
              >
                {isEnrolled ? "Acessar Sala de Aula" : "Garantir matrícula completa"}
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
