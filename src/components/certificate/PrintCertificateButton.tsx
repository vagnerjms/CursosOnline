"use client";

import { Printer } from "lucide-react";

export function PrintCertificateButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="no-print inline-flex items-center gap-2 rounded-md bg-oxford px-4 py-2 text-xs font-semibold text-white hover:bg-navy transition-colors"
    >
      <Printer className="h-4 w-4" />
      Imprimir / Salvar em PDF
    </button>
  );
}
