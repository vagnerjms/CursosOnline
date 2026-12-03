"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, Home, RotateCcw } from "lucide-react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Unhandled application error:", error);
  }, [error]);

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-2xl items-center justify-center px-4 py-16">
      <div className="academic-card w-full rounded-xl p-8 text-center sm:p-12">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#FDF2F2] text-[#991B1B]">
          <AlertTriangle className="h-6 w-6" />
        </div>
        <p className="mt-5 text-xs font-semibold uppercase tracking-[0.18em] text-[#991B1B]">
          Instabilidade temporária
        </p>
        <h1 className="mt-2 font-serif text-3xl font-semibold text-oxford">
          Não foi possível concluir esta solicitação
        </h1>
        <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-[#5A6577]">
          Ocorreu um erro inesperado ao carregar a página. Você pode tentar
          novamente agora ou retornar à página inicial do Instituto Veritas.
        </p>
        {error.digest && (
          <p className="mt-4 font-mono text-[11px] text-[#64748B]">
            Código de referência: {error.digest}
          </p>
        )}
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => reset()}
            className="inline-flex items-center gap-2 rounded-md bg-oxford px-5 py-2.5 text-sm font-medium text-white hover:bg-navy transition-colors"
          >
            <RotateCcw className="h-4 w-4" />
            Tentar novamente
          </button>
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-md border border-border-warm bg-ivory px-5 py-2.5 text-sm font-medium text-oxford hover:border-oxford transition-colors"
          >
            <Home className="h-4 w-4" />
            Página inicial
          </Link>
        </div>
      </div>
    </div>
  );
}
