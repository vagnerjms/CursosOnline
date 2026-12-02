import { BRAND } from "@/config/brand";

export interface SplitPolicyInput {
  directPlatformBps?: number | null;
  directInstructorBps?: number | null;
  affiliatePlatformBps?: number | null;
  affiliateInstructorBps?: number | null;
  affiliateShareBps?: number | null;
}

export interface GlobalSplitDefaults {
  directPlatformBps: number;
  directInstructorBps: number;
  affiliatePlatformBps: number;
  affiliateInstructorBps: number;
  affiliateShareBps: number;
}

export interface SplitResult {
  netAmountCents: number;
  gatewayFeeCents: number;
  distributableAmountCents: number;
  hasAffiliate: boolean;
  platformBps: number;
  instructorBps: number;
  affiliateBps: number;
  platformAmountCents: number;
  instructorAmountCents: number;
  affiliateAmountCents: number;
}

export const DEFAULT_GLOBAL_SPLIT: GlobalSplitDefaults = {
  directPlatformBps: BRAND.defaultSplits.directPlatformBps,
  directInstructorBps: BRAND.defaultSplits.directInstructorBps,
  affiliatePlatformBps: BRAND.defaultSplits.affiliatePlatformBps,
  affiliateInstructorBps: BRAND.defaultSplits.affiliateInstructorBps,
  affiliateShareBps: BRAND.defaultSplits.affiliateShareBps,
};

/**
 * Resolve e calcula o split exato em centavos garantindo que a soma das partes
 * seja sempre idêntica ao valor distribuível (netAmountCents - gatewayFeeCents).
 */
export function calculateSplit(params: {
  netAmountCents: number;
  gatewayFeeCents?: number;
  hasAffiliate: boolean;
  courseOverride?: SplitPolicyInput | null;
  affiliateCustomShareBps?: number | null;
  globalDefaults?: GlobalSplitDefaults | null;
}): SplitResult {
  const { netAmountCents, hasAffiliate, courseOverride, affiliateCustomShareBps } =
    params;
  const gatewayFeeCents = params.gatewayFeeCents ?? 0;

  if (!Number.isInteger(netAmountCents) || netAmountCents < 0) {
    throw new Error("O valor líquido para split deve ser um inteiro não-negativo em centavos.");
  }
  if (!Number.isInteger(gatewayFeeCents) || gatewayFeeCents < 0 || gatewayFeeCents > netAmountCents) {
    throw new Error("A taxa do gateway deve ser um inteiro entre 0 e o valor líquido da venda.");
  }

  const distributableAmountCents = netAmountCents - gatewayFeeCents;
  const globals = params.globalDefaults ?? DEFAULT_GLOBAL_SPLIT;

  if (!hasAffiliate) {
    const platformBps =
      courseOverride?.directPlatformBps ?? globals.directPlatformBps;
    const instructorBps =
      courseOverride?.directInstructorBps ?? 10000 - platformBps;

    if (
      platformBps < 0 ||
      instructorBps < 0 ||
      platformBps + instructorBps !== 10000
    ) {
      throw new Error(
        `Percentuais de split direto inválidos: soma deve ser 100% (recebido ${(platformBps + instructorBps) / 100}%).`
      );
    }

    const platformAmountCents = Math.floor(
      (distributableAmountCents * platformBps) / 10000
    );
    const instructorAmountCents =
      distributableAmountCents - platformAmountCents;

    return {
      netAmountCents,
      gatewayFeeCents,
      distributableAmountCents,
      hasAffiliate: false,
      platformBps,
      instructorBps,
      affiliateBps: 0,
      platformAmountCents,
      instructorAmountCents,
      affiliateAmountCents: 0,
    };
  }

  const platformBps =
    courseOverride?.affiliatePlatformBps ?? globals.affiliatePlatformBps;
  const affiliateBps =
    affiliateCustomShareBps ??
    courseOverride?.affiliateShareBps ??
    globals.affiliateShareBps;
  let instructorBps =
    courseOverride?.affiliateInstructorBps ?? 10000 - platformBps - affiliateBps;

  // Caso exista customShareBps específico para o afiliado, ajusta a parcela do produtor preservando 100%
  if (affiliateCustomShareBps != null) {
    instructorBps = 10000 - platformBps - affiliateBps;
  }

  if (
    platformBps < 0 ||
    instructorBps < 0 ||
    affiliateBps < 0 ||
    platformBps + instructorBps + affiliateBps !== 10000
  ) {
    throw new Error(
      `Percentuais de split com afiliado inválidos: soma deve ser 100% (recebido ${(platformBps + instructorBps + affiliateBps) / 100}%).`
    );
  }

  const platformAmountCents = Math.floor(
    (distributableAmountCents * platformBps) / 10000
  );
  const affiliateAmountCents = Math.floor(
    (distributableAmountCents * affiliateBps) / 10000
  );
  // O centavo residual vai para o produtor para fechamento exato
  const instructorAmountCents =
    distributableAmountCents - platformAmountCents - affiliateAmountCents;

  return {
    netAmountCents,
    gatewayFeeCents,
    distributableAmountCents,
    hasAffiliate: true,
    platformBps,
    instructorBps,
    affiliateBps,
    platformAmountCents,
    instructorAmountCents,
    affiliateAmountCents,
  };
}

/**
 * Calcula o status inicial e data de liberação do saldo (retenção D+N para cobertura de garantia/chargeback).
 */
export function resolveLedgerAvailability(
  paidAt: Date,
  payoutHoldDays: number
): { status: "PENDING" | "AVAILABLE"; availableAt: Date } {
  const safeDays = Math.max(0, Math.floor(payoutHoldDays));
  if (safeDays === 0) {
    return { status: "AVAILABLE", availableAt: new Date(paidAt.getTime()) };
  }
  const availableAt = new Date(
    paidAt.getTime() + safeDays * 24 * 60 * 60 * 1000
  );
  return { status: "PENDING", availableAt };
}

/**
 * Resolve o código de afiliado vencedor segundo o modelo de atribuição da plataforma.
 */
export function resolveAffiliateAttribution(params: {
  existingCode?: string | null;
  incomingCode: string;
  model: "FIRST_CLICK" | "LAST_CLICK";
}): string {
  const existing = params.existingCode?.trim() || null;
  const incoming = params.incomingCode.trim();
  if (params.model === "FIRST_CLICK" && existing) {
    return existing;
  }
  return incoming;
}

export interface CouponInput {
  code: string;
  discountType: string; // PERCENTAGE | FIXED_CENTS
  discountValue: number;
  courseId?: string | null;
  maxRedemptions?: number | null;
  usedCount: number;
  startsAt?: Date | null;
  expiresAt?: Date | null;
  active: boolean;
}

export function evaluateCoupon(params: {
  coupon: CouponInput;
  courseId: string;
  grossAmountCents: number;
  now?: Date;
}): { valid: true; discountCents: number; netAmountCents: number } | { valid: false; reason: string } {
  const { coupon, courseId, grossAmountCents } = params;
  const now = params.now ?? new Date();

  if (!coupon.active) {
    return { valid: false, reason: "Cupom inativo." };
  }
  if (coupon.courseId && coupon.courseId !== courseId) {
    return { valid: false, reason: "Este cupom não se aplica ao curso selecionado." };
  }
  if (coupon.startsAt && now < coupon.startsAt) {
    return { valid: false, reason: "Esta promoção ainda não foi iniciada." };
  }
  if (coupon.expiresAt && now > coupon.expiresAt) {
    return { valid: false, reason: "Este cupom está expirado." };
  }
  if (
    coupon.maxRedemptions != null &&
    coupon.usedCount >= coupon.maxRedemptions
  ) {
    return { valid: false, reason: "Limite de utilizações deste cupom atingido." };
  }

  let discountCents = 0;
  if (coupon.discountType === "PERCENTAGE") {
    const pct = Math.min(Math.max(coupon.discountValue, 0), 95);
    discountCents = Math.floor((grossAmountCents * pct) / 100);
  } else {
    discountCents = Math.min(Math.max(coupon.discountValue, 0), grossAmountCents);
  }

  const netAmountCents = Math.max(grossAmountCents - discountCents, 0);
  return { valid: true, discountCents, netAmountCents };
}

export function calculateInstallmentOptions(
  netAmountCents: number,
  maxInstallments: number
): Array<{ installments: number; installmentCents: number; totalCents: number; interestFree: boolean }> {
  const limit = Math.min(Math.max(maxInstallments, 1), 12);
  const options = [];
  for (let n = 1; n <= limit; n++) {
    // Até 6x sem juros; 7x a 12x com taxa acadêmica simbólica de 1,49% a.m.
    const interestFree = n <= 6;
    const totalCents = interestFree
      ? netAmountCents
      : Math.round(netAmountCents * Math.pow(1.0149, n - 6));
    const installmentCents = Math.round(totalCents / n);
    options.push({
      installments: n,
      installmentCents,
      totalCents,
      interestFree,
    });
  }
  return options;
}
