import crypto from "crypto";
import { prisma } from "@/lib/db";
import { getPaymentProvider } from "@/lib/providers/payment";
import { sendPlatformEmail } from "@/lib/providers/email";
import {
  calculateInstallmentOptions,
  calculateSplit,
  evaluateCoupon,
  resolveLedgerAvailability,
  DEFAULT_GLOBAL_SPLIT,
} from "@/lib/services/split";
import {
  formatBRL,
  isEnrollmentAccessible,
  type PaymentMethod,
} from "@/lib/domain/constants";

export async function getPlatformSettings() {
  let settings = await prisma.platformSettings.findUnique({
    where: { id: "default" },
  });
  if (!settings) {
    settings = await prisma.platformSettings.create({
      data: {
        id: "default",
        ...DEFAULT_GLOBAL_SPLIT,
        refundWindowDays: 7,
        payoutHoldDays: 14,
        affiliateAttributionModel: "LAST_CLICK",
        affiliateCookieDays: 30,
      },
    });
  }
  return settings;
}

/**
 * Promove lançamentos PENDING cujo prazo de retenção (availableAt) já venceu para AVAILABLE.
 */
export async function releaseMaturedLedgerEntries(userId?: string) {
  const now = new Date();
  return prisma.splitLedgerEntry.updateMany({
    where: {
      status: "PENDING",
      availableAt: { lte: now },
      ...(userId ? { recipientUserId: userId } : {}),
    },
    data: { status: "AVAILABLE" },
  });
}

export async function createOrderCheckout(params: {
  studentId: string;
  courseId: string;
  paymentMethod: PaymentMethod;
  installments?: number;
  couponCode?: string | null;
  affiliateTrackingCode?: string | null;
  cardLast4?: string;
}) {
  const [student, course, settings] = await Promise.all([
    prisma.user.findUnique({ where: { id: params.studentId } }),
    prisma.course.findUnique({
      where: { id: params.courseId },
      include: {
        instructor: { include: { user: true } },
      },
    }),
    getPlatformSettings(),
  ]);

  if (!student) throw new Error("Aluno não encontrado.");
  if (!course || course.status !== "PUBLISHED") {
    throw new Error("Curso indisponível para matrícula.");
  }

  const existingEnrollment = await prisma.enrollment.findUnique({
    where: {
      studentId_courseId: {
        studentId: student.id,
        courseId: course.id,
      },
    },
  });

  if (existingEnrollment && isEnrollmentAccessible(existingEnrollment.status)) {
    throw new Error("Você já possui matrícula ativa neste curso.");
  }

  const grossAmountCents = course.priceCents;
  let discountCents = 0;
  let netAmountCents = grossAmountCents;
  let couponId: string | null = null;
  let couponMaxRedemptions: number | null = null;

  if (params.couponCode && params.couponCode.trim().length > 0) {
    const normalizedCode = params.couponCode.trim().toUpperCase();
    const coupon = await prisma.coupon.findUnique({
      where: { code: normalizedCode },
    });
    if (!coupon) {
      throw new Error("Cupom não encontrado.");
    }
    const evaluation = evaluateCoupon({
      coupon,
      courseId: course.id,
      grossAmountCents,
    });
    if (!evaluation.valid) {
      throw new Error(evaluation.reason);
    }
    discountCents = evaluation.discountCents;
    netAmountCents = evaluation.netAmountCents;
    couponId = coupon.id;
    couponMaxRedemptions = coupon.maxRedemptions;
  }

  let affiliation: {
    id: string;
    customShareBps: number | null;
    affiliate: { userId: string; user: { name: string; email: string } };
  } | null = null;

  if (
    course.allowAffiliates &&
    params.affiliateTrackingCode &&
    params.affiliateTrackingCode.trim().length > 0
  ) {
    const foundAff = await prisma.affiliation.findUnique({
      where: { trackingCode: params.affiliateTrackingCode.trim() },
      include: {
        affiliate: {
          include: { user: { select: { name: true, email: true } } },
        },
      },
    });

    // Afiliação só vale se estiver APPROVED e vinculada ao curso (e não for auto-compra do afiliado)
    if (
      foundAff &&
      foundAff.status === "APPROVED" &&
      foundAff.courseId === course.id &&
      foundAff.affiliate.userId !== student.id
    ) {
      affiliation = foundAff;
    }
  }

  const installments =
    params.paymentMethod === "CREDIT_CARD"
      ? Math.min(Math.max(params.installments ?? 1, 1), course.maxInstallments)
      : 1;

  // Alinha o valor cobrado com a tabela de parcelas exibida no checkout (7x-12x com acréscimo)
  let totalChargedCents = netAmountCents;
  let installmentInterestCents = 0;
  if (params.paymentMethod === "CREDIT_CARD" && installments > 1) {
    const options = calculateInstallmentOptions(
      netAmountCents,
      course.maxInstallments
    );
    const chosen = options.find((o) => o.installments === installments);
    if (chosen) {
      totalChargedCents = chosen.totalCents;
      installmentInterestCents = Math.max(
        chosen.totalCents - netAmountCents,
        0
      );
    }
  }

  const split = calculateSplit({
    netAmountCents,
    gatewayFeeCents: 0,
    hasAffiliate: Boolean(affiliation),
    courseOverride: {
      directPlatformBps: course.directPlatformBps,
      directInstructorBps: course.directInstructorBps,
      affiliatePlatformBps: course.affiliatePlatformBps,
      affiliateInstructorBps: course.affiliateInstructorBps,
      affiliateShareBps: course.affiliateShareBps,
    },
    affiliateCustomShareBps: affiliation?.customShareBps ?? null,
    globalDefaults: settings,
  });

  const orderNumber = `VER-${new Date().getFullYear()}-${crypto
    .randomBytes(3)
    .toString("hex")
    .toUpperCase()}`;

  const provider = getPaymentProvider();
  const charge = await provider.createCharge({
    orderNumber,
    amountCents: totalChargedCents,
    method: params.paymentMethod,
    installments,
    customerName: student.name,
    customerEmail: student.email,
    courseTitle: course.title,
    split,
    cardLast4: params.cardLast4,
  });

  // Transação atômica para criar o pedido e consumir o cupom sem corrida de concorrência
  const order = await prisma.$transaction(async (tx) => {
    if (couponId) {
      const updated = await tx.coupon.updateMany({
        where: {
          id: couponId,
          active: true,
          ...(couponMaxRedemptions != null
            ? { usedCount: { lt: couponMaxRedemptions } }
            : {}),
        },
        data: { usedCount: { increment: 1 } },
      });
      if (updated.count === 0) {
        throw new Error(
          "Este cupom atingiu o limite de utilizações ou foi desativado."
        );
      }
    }

    return tx.order.create({
      data: {
        orderNumber,
        studentId: student.id,
        courseId: course.id,
        couponId,
        affiliationId: affiliation?.id ?? null,
        grossAmountCents,
        discountCents,
        netAmountCents,
        installmentInterestCents,
        totalChargedCents,
        gatewayFeeCents: 0,
        paymentMethod: params.paymentMethod,
        installments,
        status: charge.immediatePaid ? "PAID" : "PENDING",
        providerName: charge.providerName,
        providerRef: charge.providerRef,
        paymentPayloadJson: JSON.stringify(charge.payload),
        paidAt: charge.immediatePaid ? new Date() : null,
      },
    });
  });

  if (charge.immediatePaid) {
    await settlePaidOrder(order.id);
  }

  return prisma.order.findUnique({
    where: { id: order.id },
    include: {
      course: { select: { id: true, title: true, slug: true } },
      ledgerEntries: true,
      enrollment: true,
    },
  });
}

/**
 * Liquida um pedido pago de forma atômica e idempotente:
 * gera lançamentos imutáveis no SplitLedgerEntry respeitando a retenção (payoutHoldDays),
 * ativa a matrícula do aluno e envia as notificações por e-mail.
 */
export async function settlePaidOrder(orderId: string) {
  const settings = await getPlatformSettings();

  const settled = await prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: orderId },
      include: {
        student: true,
        course: {
          include: {
            instructor: { include: { user: true } },
          },
        },
        affiliation: {
          include: {
            affiliate: { include: { user: true } },
          },
        },
        ledgerEntries: true,
      },
    });

    if (!order) throw new Error("Pedido não encontrado.");
    if (order.status === "REFUNDED" || order.status === "CHARGEBACK" || order.status === "CANCELED") {
      throw new Error("Não é possível liquidar um pedido cancelado ou estornado.");
    }

    const paidAt = order.paidAt ?? new Date();
    if (order.status !== "PAID") {
      await tx.order.update({
        where: { id: order.id },
        data: { status: "PAID", paidAt },
      });
    }

    let createdSplit: ReturnType<typeof calculateSplit> | null = null;

    // Idempotência dentro da transação: evita duplicar lançamentos de split
    if (order.ledgerEntries.length === 0) {
      const split = calculateSplit({
        netAmountCents: order.netAmountCents,
        gatewayFeeCents: order.gatewayFeeCents,
        hasAffiliate: Boolean(order.affiliation),
        courseOverride: {
          directPlatformBps: order.course.directPlatformBps,
          directInstructorBps: order.course.directInstructorBps,
          affiliatePlatformBps: order.course.affiliatePlatformBps,
          affiliateInstructorBps: order.course.affiliateInstructorBps,
          affiliateShareBps: order.course.affiliateShareBps,
        },
        affiliateCustomShareBps: order.affiliation?.customShareBps ?? null,
        globalDefaults: settings,
      });

      const partnerHold = resolveLedgerAvailability(
        paidAt,
        settings.payoutHoldDays
      );

      const entries = [
        {
          orderId: order.id,
          recipientUserId: null,
          recipientRole: "PLATFORM",
          entryType: "CREDIT",
          shareBps: split.platformBps,
          amountCents: split.platformAmountCents,
          status: "AVAILABLE",
          availableAt: paidAt,
          description: `Taxa da plataforma — Pedido ${order.orderNumber} (${order.course.title})`,
        },
        {
          orderId: order.id,
          recipientUserId: order.course.instructor.userId,
          recipientRole: "INSTRUCTOR",
          entryType: "CREDIT",
          shareBps: split.instructorBps,
          amountCents: split.instructorAmountCents,
          status: partnerHold.status,
          availableAt: partnerHold.availableAt,
          description: `Repasse docente — Pedido ${order.orderNumber} (${order.course.title})`,
        },
      ];

      if (order.affiliation && split.affiliateAmountCents > 0) {
        entries.push({
          orderId: order.id,
          recipientUserId: order.affiliation.affiliate.userId,
          recipientRole: "AFFILIATE",
          entryType: "CREDIT",
          shareBps: split.affiliateBps,
          amountCents: split.affiliateAmountCents,
          status: partnerHold.status,
          availableAt: partnerHold.availableAt,
          description: `Comissão de afiliado (${order.affiliation.trackingCode}) — Pedido ${order.orderNumber}`,
        });
      }

      await tx.splitLedgerEntry.createMany({ data: entries });
      createdSplit = split;
    }

    // Cria ou reativa matrícula
    const existing = await tx.enrollment.findUnique({
      where: {
        studentId_courseId: {
          studentId: order.studentId,
          courseId: order.courseId,
        },
      },
    });

    if (!existing) {
      await tx.enrollment.create({
        data: {
          studentId: order.studentId,
          courseId: order.courseId,
          orderId: order.id,
          status: "ACTIVE",
          progressPercent: 0,
        },
      });
    } else if (!isEnrollmentAccessible(existing.status)) {
      await tx.enrollment.update({
        where: { id: existing.id },
        data: {
          status: "ACTIVE",
          orderId: order.id,
        },
      });
    }

    return { order, createdSplit };
  });

  // Notificações por e-mail fora da transação de banco
  if (settled.createdSplit) {
    const { order, createdSplit } = settled;
    await sendPlatformEmail({
      userId: order.studentId,
      toEmail: order.student.email,
      eventType: "ORDER_PAID",
      subject: `Matrícula confirmada: ${order.course.title}`,
      bodyText: `Olá, ${order.student.name}! Seu pagamento de ${formatBRL(
        order.totalChargedCents || order.netAmountCents
      )} (pedido ${order.orderNumber}) foi confirmado. Seu acesso ao curso "${
        order.course.title
      }" já está liberado na Área do Aluno.`,
    });

    if (order.affiliation && createdSplit.affiliateAmountCents > 0) {
      await sendPlatformEmail({
        userId: order.affiliation.affiliate.userId,
        toEmail: order.affiliation.affiliate.user.email,
        eventType: "ORDER_PAID",
        subject: `Nova comissão registrada (${formatBRL(createdSplit.affiliateAmountCents)})`,
        bodyText: `Você realizou uma venda como revendedor do curso "${order.course.title}" (pedido ${order.orderNumber}). Sua comissão de ${formatBRL(
          createdSplit.affiliateAmountCents
        )} foi registrada no livro-razão (prazo de retenção: D+${settings.payoutHoldDays}).`,
      });
    }
  }
}

/**
 * Processa reembolso (REFUNDED) ou contestação bancária (CHARGEBACK) de forma atômica,
 * cancelando créditos ainda em retenção ou lançando estornos compensatórios para saldos já liberados/pagos.
 */
async function reversePaidOrderInternal(
  orderId: string,
  reason: string,
  mode: "REFUNDED" | "CHARGEBACK"
) {
  const preCheck = await prisma.order.findUnique({
    where: { id: orderId },
    select: {
      id: true,
      status: true,
      providerRef: true,
      orderNumber: true,
      netAmountCents: true,
      totalChargedCents: true,
    },
  });

  if (!preCheck) throw new Error("Pedido não encontrado.");
  if (preCheck.status !== "PAID") {
    throw new Error("Apenas pedidos pagos podem ser estornados.");
  }

  if (mode === "REFUNDED") {
    const provider = getPaymentProvider();
    await provider.refundCharge(
      preCheck.providerRef || preCheck.orderNumber,
      preCheck.totalChargedCents || preCheck.netAmountCents
    );
  }

  const result = await prisma.$transaction(async (tx) => {
    // Trava otimista: garante que apenas uma requisição converta PAID -> REFUNDED/CHARGEBACK
    const updatedOrder = await tx.order.updateMany({
      where: { id: orderId, status: "PAID" },
      data: {
        status: mode,
        refundedAt: new Date(),
        refundReason: reason,
      },
    });

    if (updatedOrder.count === 0) {
      throw new Error("Este pedido já foi estornado ou não está mais pago.");
    }

    const order = await tx.order.findUniqueOrThrow({
      where: { id: orderId },
      include: {
        student: true,
        course: true,
        ledgerEntries: true,
        enrollment: true,
      },
    });

    const creditEntries = order.ledgerEntries.filter(
      (e) => e.entryType === "CREDIT"
    );
    const pendingCreditIds = creditEntries
      .filter((e) => e.status === "PENDING")
      .map((e) => e.id);
    const releasedCredits = creditEntries.filter(
      (e) => e.status === "AVAILABLE" || e.status === "PAID_OUT"
    );

    // Créditos ainda em retenção (PENDING) são cancelados antes de liberarem para saque
    if (pendingCreditIds.length > 0) {
      await tx.splitLedgerEntry.updateMany({
        where: { id: { in: pendingCreditIds } },
        data: { status: "CANCELED" },
      });
    }

    // Créditos já liberados ou sacados geram estorno compensatório negativo
    if (releasedCredits.length > 0) {
      const label = mode === "CHARGEBACK" ? "Chargeback" : "Estorno por reembolso";
      await tx.splitLedgerEntry.createMany({
        data: releasedCredits.map((entry) => ({
          orderId: order.id,
          recipientUserId: entry.recipientUserId,
          recipientRole: entry.recipientRole,
          entryType: "REVERSAL",
          shareBps: entry.shareBps,
          amountCents: -Math.abs(entry.amountCents),
          status: "AVAILABLE",
          availableAt: new Date(),
          description: `${label} — Pedido ${order.orderNumber}`,
        })),
      });
    }

    if (order.enrollment) {
      await tx.enrollment.update({
        where: { id: order.enrollment.id },
        data: {
          status: mode === "CHARGEBACK" ? "SUSPENDED" : "REFUNDED",
        },
      });
    }

    return order;
  });

  await sendPlatformEmail({
    userId: result.studentId,
    toEmail: result.student.email,
    eventType: "REFUND",
    subject:
      mode === "CHARGEBACK"
        ? `Contestação (Chargeback) registrada — Pedido ${result.orderNumber}`
        : `Reembolso processado — Pedido ${result.orderNumber}`,
    bodyText:
      mode === "CHARGEBACK"
        ? `Registramos uma contestação bancária (chargeback) no pedido ${result.orderNumber} referente ao curso "${result.course.title}". O acesso à matrícula foi suspenso até a conclusão da análise. Motivo: ${reason}.`
        : `Confirmamos o reembolso integral de ${formatBRL(
            result.totalChargedCents || result.netAmountCents
          )} referente ao curso "${result.course.title}". Motivo registrado: ${reason}.`,
  });
}

export async function refundPaidOrder(orderId: string, reason: string) {
  return reversePaidOrderInternal(orderId, reason, "REFUNDED");
}

export async function processChargebackOrder(orderId: string, reason: string) {
  return reversePaidOrderInternal(orderId, reason, "CHARGEBACK");
}
