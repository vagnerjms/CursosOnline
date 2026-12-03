import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import {
  calculateInstallmentOptions,
  evaluateCoupon,
} from "@/lib/services/split";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);
    const rl = checkRateLimit(`checkout-preview:${ip}`, {
      limit: 30,
      windowMs: 5 * 60_000,
    });
    if (!rl.allowed) {
      return NextResponse.json(
        {
          error: `Muitas consultas de cupom. Aguarde ${rl.retryAfterSeconds}s.`,
        },
        {
          status: 429,
          headers: { "Retry-After": String(rl.retryAfterSeconds) },
        }
      );
    }

    const body = (await req.json()) as {
      courseId?: string;
      couponCode?: string;
    };

    if (!body.courseId) {
      return NextResponse.json(
        { error: "Curso não informado." },
        { status: 400 }
      );
    }

    const course = await prisma.course.findUnique({
      where: { id: body.courseId },
      select: { id: true, priceCents: true, maxInstallments: true },
    });

    if (!course) {
      return NextResponse.json(
        { error: "Curso não encontrado." },
        { status: 404 }
      );
    }

    const grossAmountCents = course.priceCents;
    let discountCents = 0;
    let netAmountCents = grossAmountCents;
    let couponMessage: string | null = null;

    if (body.couponCode && body.couponCode.trim().length > 0) {
      const code = body.couponCode.trim().toUpperCase();
      const coupon = await prisma.coupon.findUnique({ where: { code } });
      if (!coupon) {
        return NextResponse.json(
          { error: "Cupom não encontrado." },
          { status: 404 }
        );
      }

      const evaluation = evaluateCoupon({
        coupon,
        courseId: course.id,
        grossAmountCents,
      });

      if (!evaluation.valid) {
        return NextResponse.json(
          { error: evaluation.reason },
          { status: 400 }
        );
      }

      discountCents = evaluation.discountCents;
      netAmountCents = evaluation.netAmountCents;
      couponMessage =
        coupon.description || `Cupom ${coupon.code} aplicado com sucesso.`;
    }

    const installments = calculateInstallmentOptions(
      netAmountCents,
      course.maxInstallments
    );

    return NextResponse.json({
      grossAmountCents,
      discountCents,
      netAmountCents,
      couponMessage,
      installments,
    });
  } catch (err) {
    console.error("Checkout preview error:", err);
    return NextResponse.json(
      { error: "Falha ao calcular resumo do pedido." },
      { status: 500 }
    );
  }
}
