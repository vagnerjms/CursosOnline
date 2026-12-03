"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Copy,
  Check,
  Share2,
  MousePointerClick,
  ShoppingBag,
  Wallet,
  Send,
} from "lucide-react";
import {
  AFFILIATION_STATUS_META,
  formatBps,
  formatBRL,
  formatDateBR,
  type AffiliationStatus,
} from "@/lib/domain/constants";
import { Badge } from "@/components/ui/Badge";

interface AffiliateDashboardProps {
  affiliate: { name: string; code: string; pixKey: string };
  stats: {
    approvedCount: number;
    totalClicks: number;
    totalSales: number;
    availableCents: number;
    pendingCents: number;
    totalEarnedCents: number;
  };
  affiliations: Array<{
    id: string;
    status: string;
    trackingCode: string;
    reviewNote: string | null;
    courseTitle: string;
    courseSlug: string;
    coursePriceCents: number;
    instructorLabel: string;
    commissionBps: number;
    clicksCount: number;
    salesCount: number;
  }>;
  openCourses: Array<{
    id: string;
    title: string;
    area: string;
    priceCents: number;
    instructorLabel: string;
    commissionBps: number;
  }>;
  ledger: Array<{
    id: string;
    description: string;
    entryType: string;
    shareBps: number;
    amountCents: number;
    status: string;
    availableAt: string;
    createdAt: string;
    orderNumber: string;
    courseTitle: string;
  }>;
  payouts: Array<{
    id: string;
    referenceCode: string;
    amountCents: number;
    pixKeyUsed: string | null;
    createdAt: string;
  }>;
}

export function AffiliateDashboardClient({
  affiliate,
  stats,
  affiliations,
  openCourses,
  ledger,
  payouts,
}: AffiliateDashboardProps) {
  const router = useRouter();
  const [tab, setTab] = useState<"LINKS" | "CATALOG" | "FINANCE">("LINKS");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [pixKey, setPixKey] = useState(affiliate.pixKey);

  function copyLink(affId: string, courseSlug: string, trackingCode: string) {
    const origin =
      typeof window !== "undefined" ? window.location.origin : "";
    const url = `${origin}/cursos/${courseSlug}?ref=${trackingCode}`;
    navigator.clipboard.writeText(url);
    setCopiedId(affId);
    setTimeout(() => setCopiedId(null), 2200);
  }

  async function requestAffiliation(courseId: string) {
    setBusyId(courseId);
    setBanner(null);
    const res = await fetch("/api/affiliations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        courseId,
        requestNote:
          "Solicito autorização para divulgar este curso com meu link rastreável.",
      }),
    });
    const data = await res.json();
    setBusyId(null);
    if (!res.ok) {
      setBanner(data.error || "Não foi possível enviar a solicitação.");
      return;
    }
    setBanner(
      "Solicitação enviada! Seu link de comissão será ativado assim que autorizado pelo professor ou pela administração."
    );
    setTab("LINKS");
    router.refresh();
  }

  async function requestPayout() {
    setBusyId("payout");
    setBanner(null);
    const res = await fetch("/api/payouts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ recipientRole: "AFFILIATE", pixKey }),
    });
    const data = await res.json();
    setBusyId(null);
    if (!res.ok) {
      setBanner(data.error || "Falha ao solicitar repasse.");
      return;
    }
    setBanner(
      `Repasse ${data.payout.referenceCode} (${formatBRL(
        data.payout.amountCents
      )}) liquidado com sucesso!`
    );
    router.refresh();
  }

  return (
    <div>
      <div className="border-b border-border-warm pb-6">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gold-dark">
          Programa de Revendedores (Afiliados) · Código {affiliate.code}
        </p>
        <h1 className="mt-1 text-3xl font-semibold">{affiliate.name}</h1>
        <p className="mt-1 text-sm text-[#5A6577]">
          Solicite afiliação aos cursos, compartilhe seu link rastreável após
          autorização e acompanhe suas vendas e comissões em tempo real.
        </p>
      </div>

      {/* KPIs */}
      <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="academic-card rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-[#5A6577]">
            <span>Afiliações autorizadas</span>
            <Share2 className="h-4 w-4 text-gold-dark" />
          </div>
          <p className="mt-2 font-serif text-3xl font-semibold text-oxford">
            {stats.approvedCount}
          </p>
        </div>
        <div className="academic-card rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-[#5A6577]">
            <span>Cliques rastreados</span>
            <MousePointerClick className="h-4 w-4 text-gold-dark" />
          </div>
          <p className="mt-2 font-serif text-3xl font-semibold text-oxford">
            {stats.totalClicks}
          </p>
        </div>
        <div className="academic-card rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-[#5A6577]">
            <span>Vendas convertidas</span>
            <ShoppingBag className="h-4 w-4 text-gold-dark" />
          </div>
          <p className="mt-2 font-serif text-3xl font-semibold text-oxford">
            {stats.totalSales}
          </p>
        </div>
        <div className="academic-card rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-[#5A6577]">
            <span>Saldo em comissões</span>
            <Wallet className="h-4 w-4 text-[#166534]" />
          </div>
          <p className="mt-2 font-serif text-3xl font-semibold text-[#166534]">
            {formatBRL(stats.availableCents)}
          </p>
          {stats.pendingCents > 0 && (
            <p className="mt-1 text-xs font-medium text-[#92540B]">
              Em retenção (a liberar): {formatBRL(stats.pendingCents)}
            </p>
          )}
        </div>
      </div>

      {banner && (
        <div className="mt-6 rounded-lg border border-[#E3CFA9] bg-gold-soft px-4 py-3 text-sm text-[#7A5B22]">
          {banner}
        </div>
      )}

      {/* Abas */}
      <div className="mt-8 flex flex-wrap gap-2 border-b border-border-warm">
        {[
          { id: "LINKS" as const, label: `Minhas Afiliações (${affiliations.length})` },
          {
            id: "CATALOG" as const,
            label: `Solicitar Afiliação (${openCourses.length})`,
          },
          { id: "FINANCE" as const, label: "Extrato & Repasses" },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`border-b-2 px-4 py-2.5 text-sm font-semibold ${
              tab === t.id
                ? "border-oxford text-oxford"
                : "border-transparent text-[#5A6577] hover:text-oxford"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* ABA 1: MINHAS AFILIAÇÕES */}
      {tab === "LINKS" && (
        <div className="mt-6 space-y-4">
          {affiliations.length === 0 ? (
            <div className="academic-card rounded-xl p-10 text-center text-sm text-[#5A6577]">
              Você ainda não solicitou afiliação a nenhum curso. Acesse a aba
              &ldquo;Solicitar Afiliação&rdquo;.
            </div>
          ) : (
            affiliations.map((aff) => {
              const meta =
                AFFILIATION_STATUS_META[aff.status as AffiliationStatus] ?? {
                  label: aff.status,
                  tone: "neutral" as const,
                };
              const estimatedCommission = Math.floor(
                (aff.coursePriceCents * aff.commissionBps) / 10000
              );

              return (
                <div key={aff.id} className="academic-card rounded-xl p-6">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone={meta.tone}>{meta.label}</Badge>
                        <span className="text-xs font-medium text-gold-dark">
                          Comissão: {formatBps(aff.commissionBps)} (
                          {formatBRL(estimatedCommission)} / venda)
                        </span>
                      </div>
                      <h3 className="mt-2 font-serif text-xl font-semibold text-oxford">
                        {aff.courseTitle}
                      </h3>
                      <p className="text-xs text-[#5A6577]">
                        {aff.instructorLabel} · {aff.clicksCount} cliques ·{" "}
                        {aff.salesCount} vendas
                      </p>
                    </div>

                    {aff.status === "APPROVED" ? (
                      <button
                        type="button"
                        onClick={() =>
                          copyLink(aff.id, aff.courseSlug, aff.trackingCode)
                        }
                        className="inline-flex items-center gap-1.5 rounded-md bg-oxford px-4 py-2 text-xs font-semibold text-white hover:bg-navy"
                      >
                        {copiedId === aff.id ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-[#D8B878]" />
                            Link copiado!
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            Copiar link rastreável
                          </>
                        )}
                      </button>
                    ) : (
                      <span className="text-xs italic text-[#5A6577]">
                        Link ativo somente após autorização
                      </span>
                    )}
                  </div>

                  {aff.status === "APPROVED" && (
                    <div className="mt-4 rounded-md border border-border-warm bg-ivory px-3.5 py-2 font-mono text-xs text-oxford">
                      /cursos/{aff.courseSlug}?ref={aff.trackingCode}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* ABA 2: SOLICITAR AFILIAÇÃO */}
      {tab === "CATALOG" && (
        <div className="mt-6 grid gap-5 md:grid-cols-2">
          {openCourses.length === 0 ? (
            <div className="academic-card col-span-2 rounded-xl p-10 text-center text-sm text-[#5A6577]">
              Você já solicitou afiliação para todos os cursos abertos no
              momento.
            </div>
          ) : (
            openCourses.map((course) => {
              const est = Math.floor(
                (course.priceCents * course.commissionBps) / 10000
              );
              return (
                <div
                  key={course.id}
                  className="academic-card flex flex-col justify-between rounded-xl p-6"
                >
                  <div>
                    <span className="text-xs font-semibold uppercase tracking-wider text-gold-dark">
                      {course.area}
                    </span>
                    <h3 className="mt-1 font-serif text-xl font-semibold text-oxford">
                      {course.title}
                    </h3>
                    <p className="mt-1 text-xs text-[#5A6577]">
                      {course.instructorLabel}
                    </p>
                    <p className="mt-4 text-sm text-[#2D3748]">
                      Preço: <strong>{formatBRL(course.priceCents)}</strong> ·
                      Sua comissão:{" "}
                      <strong className="text-[#166534]">
                        {formatBps(course.commissionBps)} ({formatBRL(est)})
                      </strong>
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busyId === course.id}
                    onClick={() => requestAffiliation(course.id)}
                    className="mt-5 inline-flex items-center justify-center gap-1.5 rounded-md bg-oxford px-4 py-2.5 text-xs font-semibold text-white hover:bg-navy disabled:opacity-60"
                  >
                    <Send className="h-3.5 w-3.5" />
                    {busyId === course.id
                      ? "Enviando..."
                      : "Solicitar afiliação"}
                  </button>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* ABA 3: FINANCEIRO */}
      {tab === "FINANCE" && (
        <div className="mt-6 space-y-6">
          <div className="academic-card flex flex-col justify-between gap-4 rounded-xl p-6 sm:flex-row sm:items-end">
            <div className="flex-1">
              <p className="text-xs font-semibold uppercase tracking-wider text-gold-dark">
                Saldo Disponível para Repasse
              </p>
              <p className="mt-1 font-serif text-3xl font-semibold text-[#166534]">
                {formatBRL(stats.availableCents)}
              </p>
              <div className="mt-3 max-w-md">
                <label className="block text-xs font-semibold text-oxford">
                  Chave Pix para repasse de comissões
                </label>
                <input
                  type="text"
                  value={pixKey}
                  onChange={(e) => setPixKey(e.target.value)}
                  className="mt-1 w-full rounded-md border border-border-warm bg-ivory/60 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <button
              type="button"
              disabled={stats.availableCents <= 0 || busyId === "payout"}
              onClick={requestPayout}
              className="rounded-md bg-oxford px-5 py-2.5 text-sm font-semibold text-white hover:bg-navy disabled:opacity-50"
            >
              {busyId === "payout" ? "Processando..." : "Solicitar repasse"}
            </button>
          </div>

          <div className="academic-card overflow-hidden rounded-xl">
            <div className="border-b border-border-warm px-6 py-4">
              <h2 className="text-lg font-semibold">
                Relatório de Vendas e Comissões
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-ivory text-xs uppercase tracking-wider text-[#5A6577]">
                  <tr>
                    <th className="px-5 py-3">Data</th>
                    <th className="px-5 py-3">Pedido</th>
                    <th className="px-5 py-3">Curso</th>
                    <th className="px-5 py-3">Comissão</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Valor</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-warm">
                  {ledger.map((row) => (
                    <tr key={row.id}>
                      <td className="px-5 py-3 text-xs text-[#5A6577]">
                        {formatDateBR(row.createdAt)}
                      </td>
                      <td className="px-5 py-3 font-mono text-xs font-semibold text-oxford">
                        {row.orderNumber}
                      </td>
                      <td className="px-5 py-3 text-xs text-[#2D3748]">
                        {row.courseTitle}
                      </td>
                      <td className="px-5 py-3 text-xs font-medium text-oxford">
                        {formatBps(row.shareBps)}
                      </td>
                      <td className="px-5 py-3">
                        <Badge
                          tone={
                            row.status === "PAID_OUT"
                              ? "emerald"
                              : row.status === "PENDING"
                              ? "amber"
                              : row.status === "CANCELED" ||
                                row.entryType === "REVERSAL"
                              ? "rose"
                              : "gold"
                          }
                        >
                          {row.status === "PAID_OUT"
                            ? "Repassado"
                            : row.status === "PENDING"
                            ? "Em retenção"
                            : row.status === "CANCELED"
                            ? "Cancelado"
                            : row.entryType === "REVERSAL"
                            ? "Estornado"
                            : "Disponível"}
                        </Badge>
                        {row.status === "PENDING" && (
                          <p className="mt-1 text-[11px] text-[#5A6577]">
                            Libera em {formatDateBR(row.availableAt)}
                          </p>
                        )}
                      </td>
                      <td
                        className={`px-5 py-3 text-right font-semibold ${
                          row.amountCents < 0
                            ? "text-[#991B1B]"
                            : "text-[#166534]"
                        }`}
                      >
                        {formatBRL(row.amountCents)}
                      </td>
                    </tr>
                  ))}
                  {ledger.length === 0 && (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-5 py-8 text-center text-sm text-[#5A6577]"
                      >
                        Nenhuma comissão registrada ainda.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {payouts.length > 0 && (
            <div className="academic-card overflow-hidden rounded-xl">
              <div className="border-b border-border-warm px-6 py-4">
                <h2 className="text-lg font-semibold">Histórico de Repasses</h2>
              </div>
              <div className="divide-y divide-border-warm">
                {payouts.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between px-6 py-3.5 text-sm"
                  >
                    <div>
                      <p className="font-mono text-xs font-semibold text-oxford">
                        {p.referenceCode}
                      </p>
                      <p className="text-xs text-[#5A6577]">
                        Pix: {p.pixKeyUsed} · {formatDateBR(p.createdAt)}
                      </p>
                    </div>
                    <span className="font-semibold text-oxford">
                      {formatBRL(p.amountCents)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
