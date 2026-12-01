import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth/session";
import { createOrderCheckout } from "@/lib/services/order";

const checkoutSchema = z.object({
  courseId: z.string().min(1),
  paymentMethod: z.enum(["PIX", "CREDIT_CARD", "BOLETO"]),
  installments: z.number().int().min(1).max(12).optional(),
  couponCode: z.string().optional().nullable(),
  affiliateTrackingCode: z.string().optional().nullable(),
  cardLast4: z.string().optional(),
});

export async function POST(req: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json(
        { error: "Faça login ou crie sua conta para concluir a matrícula." },
        { status: 401 }
      );
    }

    const body = await req.json();
    const parsed = checkoutSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Dados de pagamento inválidos." },
        { status: 400 }
      );
    }

    const order = await createOrderCheckout({
      studentId: user.id,
      courseId: parsed.data.courseId,
      paymentMethod: parsed.data.paymentMethod,
      installments: parsed.data.installments,
      couponCode: parsed.data.couponCode,
      affiliateTrackingCode: parsed.data.affiliateTrackingCode,
      cardLast4: parsed.data.cardLast4,
    });

    return NextResponse.json({ ok: true, order });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Erro ao processar pagamento.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
