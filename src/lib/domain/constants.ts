export const ROLES = {
  STUDENT: "STUDENT",
  INSTRUCTOR: "INSTRUCTOR",
  AFFILIATE: "AFFILIATE",
  ADMIN: "ADMIN",
} as const;

export type Role = (typeof ROLES)[keyof typeof ROLES];

export const ROLE_LABELS: Record<Role, string> = {
  STUDENT: "Aluno",
  INSTRUCTOR: "Professor",
  AFFILIATE: "Revendedor",
  ADMIN: "Administração",
};

export const COURSE_STATUS = {
  DRAFT: "DRAFT",
  IN_REVIEW: "IN_REVIEW",
  CHANGES_REQUESTED: "CHANGES_REQUESTED",
  REJECTED: "REJECTED",
  PUBLISHED: "PUBLISHED",
  ARCHIVED: "ARCHIVED",
} as const;

export type CourseStatus = (typeof COURSE_STATUS)[keyof typeof COURSE_STATUS];

export const COURSE_STATUS_META: Record<
  CourseStatus,
  { label: string; tone: "neutral" | "amber" | "emerald" | "rose" | "oxford" }
> = {
  DRAFT: { label: "Rascunho", tone: "neutral" },
  IN_REVIEW: { label: "Em curadoria", tone: "amber" },
  CHANGES_REQUESTED: { label: "Ajustes solicitados", tone: "amber" },
  REJECTED: { label: "Reprovado", tone: "rose" },
  PUBLISHED: { label: "Publicado", tone: "emerald" },
  ARCHIVED: { label: "Arquivado", tone: "neutral" },
};

export const AFFILIATION_STATUS = {
  PENDING: "PENDING",
  APPROVED: "APPROVED",
  REJECTED: "REJECTED",
  REVOKED: "REVOKED",
} as const;

export type AffiliationStatus =
  (typeof AFFILIATION_STATUS)[keyof typeof AFFILIATION_STATUS];

export const AFFILIATION_STATUS_META: Record<
  AffiliationStatus,
  { label: string; tone: "neutral" | "amber" | "emerald" | "rose" }
> = {
  PENDING: { label: "Aguardando aprovação", tone: "amber" },
  APPROVED: { label: "Afiliação ativa", tone: "emerald" },
  REJECTED: { label: "Recusada", tone: "rose" },
  REVOKED: { label: "Revogada", tone: "neutral" },
};

export const PAYMENT_METHODS = {
  PIX: "PIX",
  CREDIT_CARD: "CREDIT_CARD",
  BOLETO: "BOLETO",
} as const;

export type PaymentMethod =
  (typeof PAYMENT_METHODS)[keyof typeof PAYMENT_METHODS];

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  PIX: "Pix (aprovação imediata)",
  CREDIT_CARD: "Cartão de Crédito",
  BOLETO: "Boleto Bancário",
};

export const ORDER_STATUS = {
  PENDING: "PENDING",
  PAID: "PAID",
  REFUNDED: "REFUNDED",
  CHARGEBACK: "CHARGEBACK",
  CANCELED: "CANCELED",
} as const;

export type OrderStatus = (typeof ORDER_STATUS)[keyof typeof ORDER_STATUS];

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  PENDING: "Aguardando pagamento",
  PAID: "Pago",
  REFUNDED: "Reembolsado",
  CHARGEBACK: "Estornado (Chargeback)",
  CANCELED: "Cancelado",
};

export const AFFILIATE_ATTRIBUTION_MODELS = {
  FIRST_CLICK: "FIRST_CLICK",
  LAST_CLICK: "LAST_CLICK",
} as const;

export type AffiliateAttributionModel =
  (typeof AFFILIATE_ATTRIBUTION_MODELS)[keyof typeof AFFILIATE_ATTRIBUTION_MODELS];

export const LEDGER_STATUS_LABELS: Record<string, string> = {
  PENDING: "Em retenção",
  AVAILABLE: "Disponível",
  PAID_OUT: "Repassado",
  CANCELED: "Cancelado",
};

export function isEnrollmentAccessible(status: string | null | undefined): boolean {
  return status === "ACTIVE" || status === "COMPLETED";
}

export function formatBRL(cents: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(cents / 100);
}

export function formatBps(bps: number): string {
  const pct = bps / 100;
  return `${pct % 1 === 0 ? pct.toFixed(0) : pct.toFixed(2).replace(".", ",")}%`;
}

export function formatDateBR(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(d);
}

export function formatDateLongBR(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat("pt-BR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(d);
}

export function slugify(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)+/g, "");
}
