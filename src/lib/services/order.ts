import crypto from "crypto";
import { prisma } from "@/lib/db";
import { getPaymentProvider } from "@/lib/providers/payment";
import { sendPlatformEmail } from "@/lib/providers/email";
import {
  calculateSplit,
  evaluateCoupon,
  DEFAULT_GLOBAL_SPLIT,
} from "@/lib/services/split";
import { formatBRL, type PaymentMethod } from "@/lib/domain/constants";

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
      },
    });
  }
  return settings;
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

  if (existingEnrollment && existingEnrollment.status !== "REFUNDED") {
    throw new Error("Você já possui matrícula ativa neste curso.");
  }

  const grossAmountCents = course.priceCents;
  let discountCents = 0;
  let netAmountCents = grossAmountCents;
  let couponId: string | null = null;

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

  const split = calculateSplit({
    netAmountCents,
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

  const installments =
    params.paymentMethod === "CREDIT_CARD"
      ? Math.min(Math.max(params.installments ?? 1, 1), course.maxInstallments)
      : 1;

  const orderNumber = `VER-${new Date().getFullYear()}-${crypto
    .randomBytes(3)
    .toString("hex")
    .toUpperCase()}`;

  const provider = getPaymentProvider();
  const charge = await provider.createCharge({
    orderNumber,
    amountCents: netAmountCents,
    method: params.paymentMethod,
    installments,
    customerName: student.name,
    customerEmail: student.email,
    courseTitle: course.title,
    split,
    cardLast4: params.cardLast4,
  });

  const order = await prisma.order.create({
    data: {
      orderNumber,
      studentId: student.id,
      courseId: course.id,
      couponId,
      affiliationId: affiliation?.id ?? null,
      grossAmountCents,
      discountCents,
      netAmountCents,
      paymentMethod: params.paymentMethod,
      installments,
      status: charge.immediatePaid ? "PAID" : "PENDING",
      providerName: charge.providerName,
      providerRef: charge.providerRef,
      paymentPayloadJson: JSON.stringify(charge.payload),
      paidAt: charge.immediatePaid ? new Date() : null,
    },
  });

  if (couponId) {
    await prisma.coupon.update({
      where: { id: couponId },
      data: { usedCount: { increment: 1 } },
    });
  }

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
 * Liquida um pedido pago: gera lançamentos imutáveis no SplitLedgerEntry,
 * ativa a matrícula do aluno e envia as notificações por e-mail.
 */
export async function settlePaidOrder(orderId: string) {
  const order = await prisma.order.findUnique({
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

  if (order.status !== "PAID") {
    await prisma.order.update({
      where: { id: order.id },
      data: { status: "PAID", paidAt: new Date() },
    });
  }

  // Idempotência: evita duplicar lançamentos de split
  if (order.ledgerEntries.length === 0) {
    const settings = await getPlatformSettings();
    const split = calculateSplit({
      netAmountCents: order.netAmountCents,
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

    const entries = [
      {
        orderId: order.id,
        recipientUserId: null,
        recipientRole: "PLATFORM",
        entryType: "CREDIT",
        shareBps: split.platformBps,
        amountCents: split.platformAmountCents,
        status: "AVAILABLE",
        description: `Taxa da plataforma — Pedido ${order.orderNumber} (${order.course.title})`,
      },
      {
        orderId: order.id,
        recipientUserId: order.course.instructor.userId,
        recipientRole: "INSTRUCTOR",
        entryType: "CREDIT",
        shareBps: split.instructorBps,
        amountCents: split.instructorAmountCents,
        status: "AVAILABLE",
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
        status: "AVAILABLE",
        description: `Comissão de afiliado (${order.affiliation.trackingCode}) — Pedido ${order.orderNumber}`,
      });
    }

    await prisma.splitLedgerEntry.createMany({ data: entries });

    // Notificações por e-mail
    await sendPlatformEmail({
      userId: order.studentId,
      toEmail: order.student.email,
      eventType: "ORDER_PAID",
      subject: `Matrícula confirmada: ${order.course.title}`,
      bodyText: `Olá, ${order.student.name}! Seu pagamento de ${formatBRL(
        order.netAmountCents
      )} (pedido ${order.orderNumber}) foi confirmado. Seu acesso ao curso "${
        order.course.title
      }" já está liberado na Área do Aluno.`,
    });

    if (order.affiliation) {
      await sendPlatformEmail({
        userId: order.affiliation.affiliate.userId,
        toEmail: order.affiliation.affiliate.user.email,
        eventType: "ORDER_PAID",
        subject: `Nova comissão creditada (${formatBRL(split.affiliateAmountCents)})`,
        bodyText: `Você realizou uma venda como revendedor do curso "${order.course.title}" (pedido ${order.orderNumber}). Sua comissão de ${formatBRL(
          split.affiliateAmountCents
        )} foi creditada automaticamente no seu painel financeiro.`,
      });
    }
  }

  // Cria ou reativa matrícula
  const existing = await prisma.enrollment.findUnique({
    where: {
      studentId_courseId: {
        studentId: order.studentId,
        courseId: order.courseId,
      },
    },
  });

  if (!existing) {
    await prisma.enrollment.create({
      data: {
        studentId: order.studentId,
        courseId: order.courseId,
        orderId: order.id,
        status: "ACTIVE",
        progressPercent: 0,
      },
    });
  } else if (existing.status === "REFUNDED") {
    await prisma.enrollment.update({
      where: { id: existing.id },
      data: {
        status: "ACTIVE",
        orderId: order.id,
      },
    });
  }
}

/**
 * Processa reembolso dentro da política de reembolso, gerando estornos no livro-razão
 * e revogando a matrícula do aluno.
 */
export async function refundPaidOrder(orderId: string, reason: string) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: {
      student: true,
      course: true,
      ledgerEntries: true,
      enrollment: true,
    },
  });

  if (!order) throw new Error("Pedido não encontrado.");
  if (order.status !== "PAID") {
    throw new Error("Apenas pedidos pagos podem ser reembolsados.");
  }

  const provider = getPaymentProvider();
  await provider.refundCharge(order.providerRef || order.orderNumber, order.netAmountCents);

  await prisma.order.update({
    where: { id: order.id },
    data: {
      status: "REFUNDED",
      refundedAt: new Date(),
      refundReason: reason,
    },
  });

  // Lançamentos compensatórios de estorno
  const creditEntries = order.ledgerEntries.filter((e) => e.entryType === "CREDIT");
  if (creditEntries.length > 0) {
    await prisma.splitLedgerEntry.createMany({
      data: creditEntries.map((entry) => ({
        orderId: order.id,
        recipientUserId: entry.recipientUserId,
        recipientRole: entry.recipientRole,
        entryType: "REVERSAL",
        shareBps: entry.shareBps,
        amountCents: -Math.abs(entry.amountCents),
        status: "AVAILABLE",
        description: `Estorno por reembolso — Pedido ${order.orderNumber}`,
      })),
    });
  }

  if (order.enrollment) {
    await prisma.enrollment.update({
      where: { id: order.enrollment.id },
      data: { status: "REFUNDED" },
    });
  }

  await sendPlatformEmail({
    userId: order.studentId,
    toEmail: order.student.email,
    eventType: "REFUND",
    subject: `Reembolso processado — Pedido ${order.orderNumber}`,
    bodyText: `Confirmamos o reembolso integral de ${formatBRL(
      order.netAmountCents
    )} referente ao curso "${order.course.title}". Motivo registrado: ${reason}.`,
  });
}
