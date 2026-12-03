"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  QrCode,
  CreditCard,
  Barcode,
  Tag,
  CheckCircle2,
  ShieldCheck,
  ArrowRight,
  Copy,
} from "lucide-react";
import { formatBRL, type PaymentMethod } from "@/lib/domain/constants";
import { maskCardExpiry, maskCardNumber } from "@/lib/ui/masks";

interface InstallmentOption {
  installments: number;
  installmentCents: number;
  totalCents: number;
  interestFree: boolean;
}

interface CheckoutProps {
  course: {
    id: string;
    slug: string;
    title: string;
    area: string;
    workloadHours: number;
    priceCents: number;
    maxInstallments: number;
    coverImageUrl: string | null;
    instructorLabel: string;
  };
  student: { name: string; email: string };
  initialInstallments: InstallmentOption[];
  validAffiliate: { code: string; affiliateName: string } | null;
  refundWindowDays: number;
}

interface CompletedOrder {
  id: string;
  orderNumber: string;
  status: string;
  netAmountCents: number;
  installmentInterestCents?: number;
  totalChargedCents?: number;
  paymentMethod: string;
  installments: number;
  paymentPayloadJson: string | null;
  ledgerEntries?: Array<{
    recipientRole: string;
    shareBps: number;
    amountCents: number;
  }>;
}

const IS_DEMO_MODE =
  process.env.NEXT_PUBLIC_DEMO_MODE === "true" ||
  process.env.NODE_ENV !== "production";

export function CheckoutClient({
  course,
  student,
  initialInstallments,
  validAffiliate,
  refundWindowDays,
}: CheckoutProps) {
  const router = useRouter();
  const [method, setMethod] = useState<PaymentMethod>("PIX");
  const [installments, setInstallments] = useState(1);
  const [cardNumber, setCardNumber] = useState("4532 •••• •••• 4242");
  const [cardHolder, setCardHolder] = useState(student.name);
  const [cardExpiry, setCardExpiry] = useState("08/29");
  const [cardCvv, setCardCvv] = useState("842");

  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<string | null>(null);
  const [couponMessage, setCouponMessage] = useState<string | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);

  const [discountCents, setDiscountCents] = useState(0);
  const [netAmountCents, setNetAmountCents] = useState(course.priceCents);
  const [installmentOptions, setInstallmentOptions] =
    useState<InstallmentOption[]>(initialInstallments);

  const [submitting, setSubmitting] = useState(false);
  const [confirmingBoleto, setConfirmingBoleto] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [completedOrder, setCompletedOrder] = useState<CompletedOrder | null>(
    null
  );
  const [copiedText, setCopiedText] = useState(false);

  async function applyCoupon() {
    setCouponError(null);
    setCouponMessage(null);
    const code = couponInput.trim().toUpperCase();
    if (!code) return;

    const res = await fetch("/api/checkout/preview", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ courseId: course.id, couponCode: code }),
    });
    const data = await res.json();
    if (!res.ok) {
      setCouponError(data.error || "Cupom inválido.");
      return;
    }

    setAppliedCoupon(code);
    setDiscountCents(data.discountCents);
    setNetAmountCents(data.netAmountCents);
    setInstallmentOptions(data.installments);
    setCouponMessage(data.couponMessage);
  }

  function removeCoupon() {
    setAppliedCoupon(null);
    setCouponInput("");
    setCouponMessage(null);
    setCouponError(null);
    setDiscountCents(0);
    setNetAmountCents(course.priceCents);
    setInstallmentOptions(initialInstallments);
  }

  async function handleCheckout(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const digits = cardNumber.replace(/\D/g, "");
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          courseId: course.id,
          paymentMethod: method,
          installments: method === "CREDIT_CARD" ? installments : 1,
          couponCode: appliedCoupon,
          affiliateTrackingCode: validAffiliate?.code ?? null,
          cardLast4: digits.slice(-4) || "4242",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Falha ao processar o pagamento.");
        setSubmitting(false);
        return;
      }
      setCompletedOrder(data.order);
      router.refresh();
    } catch {
      setError("Erro de conexão ao processar checkout.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSimulateBoletoPayment() {
    if (!completedOrder) return;
    setConfirmingBoleto(true);
    try {
      const res = await fetch(`/api/orders/${completedOrder.id}/confirm`, {
        method: "POST",
      });
      const data = await res.json();
      if (res.ok && data.order) {
        setCompletedOrder((prev) =>
          prev
            ? {
                ...prev,
                status: "PAID",
                ledgerEntries: data.order.ledgerEntries,
              }
            : null
        );
        router.refresh();
      }
    } finally {
      setConfirmingBoleto(false);
    }
  }

  function copyValue(val: string) {
    navigator.clipboard.writeText(val);
    setCopiedText(true);
    setTimeout(() => setCopiedText(false), 2000);
  }

  const activeInstallmentOpt =
    method === "CREDIT_CARD"
      ? installmentOptions.find((o) => o.installments === installments) ??
        installmentOptions[0]
      : null;
  const totalToPayCents = activeInstallmentOpt
    ? activeInstallmentOpt.totalCents
    : netAmountCents;
  const installmentInterestCents = Math.max(
    totalToPayCents - netAmountCents,
    0
  );

  if (completedOrder) {
    const payload = completedOrder.paymentPayloadJson
      ? JSON.parse(completedOrder.paymentPayloadJson)
      : null;
    const paidAmountCents =
      completedOrder.totalChargedCents && completedOrder.totalChargedCents > 0
        ? completedOrder.totalChargedCents
        : completedOrder.netAmountCents;

    return (
      <div className="academic-card mx-auto max-w-3xl rounded-2xl p-8">
        <div className="flex items-start gap-4 border-b border-border-warm pb-6">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#ECF7F0] text-[#166534]">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-gold-dark">
              Pedido {completedOrder.orderNumber}
            </p>
            <h2 className="mt-1 text-2xl font-semibold">
              {completedOrder.status === "PAID"
                ? "Matrícula confirmada e acesso liberado!"
                : "Boleto bancário gerado — aguardando compensação"}
            </h2>
            <p className="mt-1 text-sm text-[#5A6577]">
              Valor processado:{" "}
              <strong className="text-oxford">
                {formatBRL(paidAmountCents)}
              </strong>{" "}
              ({completedOrder.paymentMethod === "CREDIT_CARD"
                ? `Cartão em ${completedOrder.installments}x`
                : completedOrder.paymentMethod}
              )
            </p>
          </div>
        </div>

        {/* Detalhes Pix */}
        {payload?.pixQrDataUrl && (
          <div className="mt-6 flex flex-col items-center gap-4 rounded-xl border border-border-warm bg-ivory p-5 sm:flex-row">
            <img
              src={payload.pixQrDataUrl}
              alt="QR Code Pix"
              className="h-36 w-36 rounded-lg border border-border-warm bg-white p-2"
            />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold uppercase tracking-wider text-oxford">
                Comprovante Pix (Sandbox liquidado automaticamente)
              </p>
              <p className="mt-1.5 break-all rounded bg-white p-2.5 font-mono text-[11px] text-[#475569] border border-border-warm">
                {payload.pixCopyPaste}
              </p>
              <button
                type="button"
                onClick={() => copyValue(payload.pixCopyPaste)}
                className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-oxford hover:text-gold-dark"
              >
                <Copy className="h-3.5 w-3.5" />
                {copiedText ? "Código copiado!" : "Copiar código Pix"}
              </button>
            </div>
          </div>
        )}

        {/* Detalhes Boleto */}
        {payload?.boletoDigitableLine && (
          <div className="mt-6 rounded-xl border border-border-warm bg-ivory p-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-oxford">
              Linha Digitável do Boleto
            </p>
            <p className="mt-2 rounded bg-white p-3 font-mono text-sm text-oxford border border-border-warm">
              {payload.boletoDigitableLine}
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => copyValue(payload.boletoDigitableLine)}
                className="inline-flex items-center gap-1.5 rounded-md border border-border-warm bg-white px-3.5 py-2 text-xs font-semibold text-oxford"
              >
                <Copy className="h-3.5 w-3.5" />
                {copiedText ? "Linha copiada!" : "Copiar linha digitável"}
              </button>
              {completedOrder.status === "PENDING" && (
                <button
                  type="button"
                  disabled={confirmingBoleto}
                  onClick={handleSimulateBoletoPayment}
                  className="inline-flex items-center gap-1.5 rounded-md bg-oxford px-4 py-2 text-xs font-semibold text-white hover:bg-navy disabled:opacity-60"
                >
                  {confirmingBoleto
                    ? "Confirmando..."
                    : "Simular compensação bancária (Sandbox)"}
                </button>
              )}
            </div>
          </div>
        )}

        {/* Demonstrativo do Split (visível apenas em modo sandbox/demonstração) */}
        {IS_DEMO_MODE &&
          completedOrder.ledgerEntries &&
          completedOrder.ledgerEntries.length > 0 && (
          <div className="mt-6 rounded-xl border border-border-warm bg-paper p-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-gold-dark">
              Divisão Automática (Split) Registrada no Livro-Razão
            </p>
            <div className="mt-3 divide-y divide-border-warm text-sm">
              {completedOrder.ledgerEntries.map((entry, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between py-2"
                >
                  <span className="text-[#475569]">
                    {entry.recipientRole === "PLATFORM"
                      ? "Plataforma"
                      : entry.recipientRole === "INSTRUCTOR"
                      ? "Professor Produtor"
                      : "Revendedor (Afiliado)"}{" "}
                    ({(entry.shareBps / 100).toFixed(0)}%)
                  </span>
                  <span className="font-semibold text-oxford">
                    {formatBRL(entry.amountCents)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="mt-7 flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/aluno"
            className="text-sm font-medium text-[#5A6577] hover:text-oxford"
          >
            Ir para Área do Aluno
          </Link>
          {completedOrder.status === "PAID" && (
            <Link
              href={`/aluno/cursos/${course.slug}`}
              className="inline-flex items-center gap-2 rounded-md bg-[#166534] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#14532D]"
            >
              Começar aulas agora
              <ArrowRight className="h-4 w-4" />
            </Link>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-8 lg:grid-cols-12">
      {/* Formulário de Pagamento */}
      <form
        onSubmit={handleCheckout}
        className="academic-card space-y-6 rounded-xl p-7 lg:col-span-7"
      >
        <div>
          <h2 className="text-xl font-semibold">1. Forma de Pagamento</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {[
              { id: "PIX" as PaymentMethod, label: "Pix", sub: "Liberação imediata", icon: QrCode },
              {
                id: "CREDIT_CARD" as PaymentMethod,
                label: "Cartão",
                sub: `Até ${course.maxInstallments}x`,
                icon: CreditCard,
              },
              {
                id: "BOLETO" as PaymentMethod,
                label: "Boleto",
                sub: "Vencimento 3 dias",
                icon: Barcode,
              },
            ].map((item) => {
              const Icon = item.icon;
              const active = method === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setMethod(item.id)}
                  className={`rounded-lg border p-4 text-left transition-all ${
                    active
                      ? "border-oxford bg-ivory ring-1 ring-oxford"
                      : "border-border-warm bg-paper hover:border-[#CFC7B8]"
                  }`}
                >
                  <Icon
                    className={`h-5 w-5 ${
                      active ? "text-oxford" : "text-gold-dark"
                    }`}
                  />
                  <p className="mt-2 text-sm font-semibold text-oxford">
                    {item.label}
                  </p>
                  <p className="text-[11px] text-[#5A6577]">{item.sub}</p>
                </button>
              );
            })}
          </div>
        </div>

        {method === "PIX" && (
          <div className="rounded-lg border border-border-warm bg-ivory p-4 text-sm text-[#475569]">
            Ao confirmar, geraremos o QR Code e código Copia e Cola. No ambiente
            sandbox, a liquidação e a divisão do split ocorrem automaticamente.
          </div>
        )}

        {method === "BOLETO" && (
          <div className="rounded-lg border border-border-warm bg-ivory p-4 text-sm text-[#475569]">
            Geraremos o boleto com linha digitável e vencimento em 3 dias úteis.
            Você poderá simular a compensação bancária na tela seguinte.
          </div>
        )}

        {method === "CREDIT_CARD" && (
          <div className="space-y-4 rounded-lg border border-border-warm bg-ivory/70 p-5">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-oxford">
                Número do cartão (teste sandbox)
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={cardNumber}
                onChange={(e) => setCardNumber(maskCardNumber(e.target.value))}
                required
                className="mt-1.5 w-full rounded-md border border-border-warm bg-white px-3.5 py-2.5 text-sm text-oxford"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-oxford">
                Nome impresso no cartão
              </label>
              <input
                type="text"
                value={cardHolder}
                onChange={(e) => setCardHolder(e.target.value)}
                required
                className="mt-1.5 w-full rounded-md border border-border-warm bg-white px-3.5 py-2.5 text-sm text-oxford"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-oxford">
                  Validade
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="MM/AA"
                  value={cardExpiry}
                  onChange={(e) => setCardExpiry(maskCardExpiry(e.target.value))}
                  required
                  className="mt-1.5 w-full rounded-md border border-border-warm bg-white px-3.5 py-2.5 text-sm text-oxford"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-oxford">
                  CVV
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={4}
                  value={cardCvv}
                  onChange={(e) =>
                    setCardCvv(e.target.value.replace(/\D/g, "").slice(0, 4))
                  }
                  required
                  className="mt-1.5 w-full rounded-md border border-border-warm bg-white px-3.5 py-2.5 text-sm text-oxford"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-oxford">
                Parcelamento
              </label>
              <select
                value={installments}
                onChange={(e) => setInstallments(Number(e.target.value))}
                className="mt-1.5 w-full rounded-md border border-border-warm bg-white px-3.5 py-2.5 text-sm text-oxford"
              >
                {installmentOptions.map((opt) => (
                  <option key={opt.installments} value={opt.installments}>
                    {opt.installments}x de {formatBRL(opt.installmentCents)}{" "}
                    {opt.interestFree
                      ? "sem juros"
                      : `(total ${formatBRL(opt.totalCents)})`}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {/* Cupom de desconto */}
        <div className="border-t border-border-warm pt-6">
          <h2 className="text-lg font-semibold">2. Cupom Promocional</h2>
          <div className="mt-3 flex gap-2">
            <div className="relative flex-1">
              <Tag className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#64748B]" />
              <input
                type="text"
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                placeholder={
                  IS_DEMO_MODE
                    ? "Ex.: VERITAS15 ou ACADEMIA100"
                    : "Digite seu código promocional"
                }
                disabled={Boolean(appliedCoupon)}
                className="w-full rounded-md border border-border-warm bg-ivory/60 py-2.5 pl-9 pr-3 text-sm uppercase text-oxford outline-none focus:border-oxford focus:bg-white disabled:opacity-60"
              />
            </div>
            {appliedCoupon ? (
              <button
                type="button"
                onClick={removeCoupon}
                className="rounded-md border border-border-warm px-4 py-2 text-xs font-semibold text-[#991B1B] hover:bg-[#FDF2F2]"
              >
                Remover
              </button>
            ) : (
              <button
                type="button"
                onClick={applyCoupon}
                className="rounded-md border border-oxford px-4 py-2 text-xs font-semibold text-oxford hover:bg-oxford hover:text-white transition-colors"
              >
                Aplicar
              </button>
            )}
          </div>
          {couponMessage && (
            <p className="mt-2 text-xs font-medium text-[#166534]">
              ✓ {couponMessage}
            </p>
          )}
          {couponError && (
            <p className="mt-2 text-xs font-medium text-[#991B1B]">
              {couponError}
            </p>
          )}
        </div>

        {error && (
          <div className="rounded-md border border-[#F3C6C6] bg-[#FDF2F2] px-4 py-3 text-sm text-[#991B1B]">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="flex w-full items-center justify-center gap-2 rounded-md bg-oxford px-6 py-3.5 text-sm font-semibold text-white hover:bg-navy disabled:opacity-60 transition-colors"
        >
          {submitting
            ? "Processando pagamento..."
            : `Confirmar matrícula · ${formatBRL(totalToPayCents)}`}
          <ArrowRight className="h-4 w-4" />
        </button>

        <p className="flex items-center justify-center gap-1.5 text-xs text-[#5A6577]">
          <ShieldCheck className="h-4 w-4 text-gold-dark" />
          Garantia incondicional de {refundWindowDays} dias · Ambiente
          em conformidade com a LGPD
        </p>
      </form>

      {/* Resumo do Pedido */}
      <aside className="lg:col-span-5">
        <div className="academic-card rounded-xl p-6">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-gold-dark">
            Resumo da Matrícula
          </p>
          <div className="mt-4 flex gap-4">
            {course.coverImageUrl && (
              <img
                src={course.coverImageUrl}
                alt={course.title}
                className="h-20 w-24 shrink-0 rounded-lg object-cover border border-border-warm"
              />
            )}
            <div>
              <h3 className="font-serif text-lg font-semibold leading-snug text-oxford">
                {course.title}
              </h3>
              <p className="mt-1 text-xs text-[#5A6577]">
                {course.instructorLabel} · {course.workloadHours}h
              </p>
            </div>
          </div>

          <div className="mt-5 space-y-2.5 border-t border-border-warm pt-4 text-sm">
            <div className="flex justify-between text-[#5A6577]">
              <span>Valor do programa</span>
              <span>{formatBRL(course.priceCents)}</span>
            </div>
            {discountCents > 0 && (
              <div className="flex justify-between text-[#166534] font-medium">
                <span>Desconto ({appliedCoupon})</span>
                <span>- {formatBRL(discountCents)}</span>
              </div>
            )}
            {installmentInterestCents > 0 && (
              <div className="flex justify-between text-[#5A6577]">
                <span>Acréscimo de parcelamento ({installments}x)</span>
                <span>+ {formatBRL(installmentInterestCents)}</span>
              </div>
            )}
            <div className="flex justify-between border-t border-border-warm pt-3 text-base font-semibold text-oxford">
              <span>Total a pagar</span>
              <span>{formatBRL(totalToPayCents)}</span>
            </div>
          </div>

          {validAffiliate && (
            <div className="mt-5 rounded-lg border border-[#E3CFA9] bg-gold-soft p-3.5 text-xs text-[#7A5B22]">
              Indicação oficial de <strong>{validAffiliate.affiliateName}</strong>{" "}
              (<code className="font-mono">{validAffiliate.code}</code>).
            </div>
          )}

          <div className="mt-5 rounded-lg border border-border-warm bg-ivory p-4 text-xs text-[#5A6577]">
            <p className="font-semibold text-oxford">Aluno titular:</p>
            <p className="mt-0.5">{student.name}</p>
            <p>{student.email}</p>
          </div>
        </div>
      </aside>
    </div>
  );
}
              