"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function StudentOrdersRefundButton({ orderId }: { orderId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function requestRefund() {
    if (
      !confirm(
        "Deseja solicitar reembolso integral dentro do prazo de garantia? Seu acesso ao curso será encerrado."
      )
    ) {
      return;
    }
    setBusy(true);
    const res = await fetch(`/api/orders/${orderId}/refund`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason: "Direito de arrependimento (7 dias)" }),
    });
    setBusy(false);
    if (res.ok) {
      router.refresh();
    } else {
      const data = await res.json().catch(() => ({}));
      alert(data.error || "Não foi possível processar o reembolso.");
    }
  }

  return (
    <button
      type="button"
      disabled={busy}
      onClick={requestRefund}
      className="mt-1 text-[11px] font-medium text-[#991B1B] hover:underline disabled:opacity-50"
    >
      {busy ? "Processando..." : "Solicitar reembolso"}
    </button>
  );
}
