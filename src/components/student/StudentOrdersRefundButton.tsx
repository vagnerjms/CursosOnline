"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function StudentOrdersRefundButton({
  orderId,
  refundWindowDays = 7,
}: {
  orderId: string;
  refundWindowDays?: number;
}) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function requestRefund() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/orders/${orderId}/refund`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reason: `Direito de arrependimento (${refundWindowDays} dias)`,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setConfirming(false);
        router.refresh();
      } else {
        setError(data.error || "Não foi possível processar o reembolso.");
      }
    } catch {
      setError("Erro de conexão ao solicitar reembolso.");
    } finally {
      setBusy(false);
    }
  }

  if (confirming) {
    return (
      <div className="mt-1.5 flex flex-col items-end gap-1">
        <span className="text-[11px] text-[#7A5B22]">
          Confirmar reembolso e encerrar acesso?
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={requestRefund}
            className="rounded bg-[#991B1B] px-2 py-0.5 text-[11px] font-semibold text-white hover:bg-[#7F1D1D] disabled:opacity-50"
          >
            {busy ? "Processando..." : "Confirmar"}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setConfirming(false);
              setError(null);
            }}
            className="text-[11px] text-[#5A6577] hover:text-oxford"
          >
            Cancelar
          </button>
        </div>
        {error && <span className="text-[11px] text-[#991B1B]">{error}</span>}
      </div>
    );
  }

  return (
    <div className="flex flex-col items-end">
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className="mt-1 text-[11px] font-medium text-[#991B1B] hover:underline"
      >
        Solicitar reembolso
      </button>
      {error && <span className="text-[11px] text-[#991B1B]">{error}</span>}
    </div>
  );
}
