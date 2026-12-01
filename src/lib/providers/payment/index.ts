import crypto from "crypto";
import QRCode from "qrcode";
import type { PaymentMethod } from "@/lib/domain/constants";
import type { SplitResult } from "@/lib/services/split";

export interface CreateChargeInput {
  orderNumber: string;
  amountCents: number;
  method: PaymentMethod;
  installments: number;
  customerName: string;
  customerEmail: string;
  courseTitle: string;
  split: SplitResult;
  cardLast4?: string;
}

export interface ChargeResult {
  providerName: string;
  providerRef: string;
  immediatePaid: boolean;
  payload: {
    method: PaymentMethod;
    installments: number;
    pixCopyPaste?: string;
    pixQrDataUrl?: string;
    boletoDigitableLine?: string;
    boletoDueDate?: string;
    cardLast4?: string;
    cardBrand?: string;
    splitSummary: SplitResult;
  };
}

export interface PaymentProvider {
  readonly name: string;
  createCharge(input: CreateChargeInput): Promise<ChargeResult>;
  refundCharge(providerRef: string, amountCents: number): Promise<{ refunded: boolean; refundRef: string }>;
}

/**
 * Implementação Sandbox completa (Pix, Cartão parcelado, Boleto e Split).
 * Mantém o contrato pronto para acoplar Asaas ou Pagar.me via variável PAYMENT_PROVIDER.
 */
class SandboxPaymentProvider implements PaymentProvider {
  readonly name = "sandbox";

  async createCharge(input: CreateChargeInput): Promise<ChargeResult> {
    const providerRef = `SBX-${crypto.randomBytes(5).toString("hex").toUpperCase()}`;

    if (input.method === "PIX") {
      const pixCopyPaste = `00020126580014BR.GOV.BCB.PIX0136veritas-pay-${input.orderNumber.toLowerCase()}5204000053039865406${(
        input.amountCents / 100
      ).toFixed(2)}5802BR5917INSTITUTO VERITAS6009SAO PAULO62070503***6304A1B2`;
      const pixQrDataUrl = await QRCode.toDataURL(pixCopyPaste, {
        width: 220,
        margin: 1,
        color: { dark: "#0F1E36", light: "#FFFFFF" },
      });

      return {
        providerName: this.name,
        providerRef,
        immediatePaid: true,
        payload: {
          method: "PIX",
          installments: 1,
          pixCopyPaste,
          pixQrDataUrl,
          splitSummary: input.split,
        },
      };
    }

    if (input.method === "BOLETO") {
      const dueDate = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
      const digitable = `34191.79001 01043.510047 91020.150008 4 98120000${String(
        input.amountCents
      ).padStart(6, "0")}`;

      return {
        providerName: this.name,
        providerRef,
        immediatePaid: false,
        payload: {
          method: "BOLETO",
          installments: 1,
          boletoDigitableLine: digitable,
          boletoDueDate: dueDate.toISOString(),
          splitSummary: input.split,
        },
      };
    }

    return {
      providerName: this.name,
      providerRef,
      immediatePaid: true,
      payload: {
        method: "CREDIT_CARD",
        installments: input.installments,
        cardLast4: input.cardLast4 || "4242",
        cardBrand: "Visa",
        splitSummary: input.split,
      },
    };
  }

  async refundCharge(providerRef: string) {
    return {
      refunded: true,
      refundRef: `REF-${providerRef}-${Date.now().toString().slice(-4)}`,
    };
  }
}

export function getPaymentProvider(): PaymentProvider {
  const configured = (process.env.PAYMENT_PROVIDER || "sandbox").toLowerCase();
  // Ponto único de extensão: adicione AsaasPaymentProvider ou PagarmePaymentProvider aqui.
  switch (configured) {
    case "sandbox":
    default:
      return new SandboxPaymentProvider();
  }
}
