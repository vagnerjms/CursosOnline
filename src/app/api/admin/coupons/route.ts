import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/session";

const couponSchema = z.union([
  z.object({
    action: z.literal("TOGGLE"),
    couponId: z.string().min(1),
  }),
  z.object({
    action: z.literal("CREATE").optional(),
    code: z.string().trim().min(3, "Informe um código de cupom com ao menos 3 caracteres.").max(40),
    description: z.string().trim().max(240).optional(),
    discountType: z.enum(["PERCENTAGE", "FIXED_CENTS"]).default("PERCENTAGE"),
    discountValue: z.number().int().min(1),
    courseId: z.string().min(1).nullable().optional(),
    maxRedemptions: z.number().int().min(1).nullable().optional(),
    expiresAt: z.string().nullable().optional(),
  }),
]);

export async function POST(req: Request) {
  try {
    const user = await getSessionUser();
    if (!user || !user.roles.includes("ADMIN")) {
      return NextResponse.json(
        { error: "Acesso restrito à administração." },
        { status: 403 }
      );
    }

    const parsed = couponSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dados de cupom inválidos." },
        { status: 400 }
      );
    }

    const body = parsed.data;

    if (body.action === "TOGGLE") {
      const current = await prisma.coupon.findUnique({
        where: { id: body.couponId },
      });
      if (!current) {
        return NextResponse.json(
          { error: "Cupom não encontrado." },
          { status: 404 }
        );
      }
      const updated = await prisma.coupon.update({
        where: { id: current.id },
        data: { active: !current.active },
      });
      return NextResponse.json({ ok: true, coupon: updated });
    }

    if (body.discountType === "PERCENTAGE" && body.discountValue > 95) {
      return NextResponse.json(
        { error: "O desconto percentual não pode ultrapassar 95%." },
        { status: 400 }
      );
    }

    const normalizedCode = body.code.toUpperCase();

    const existing = await prisma.coupon.findUnique({
      where: { code: normalizedCode },
    });
    if (existing) {
      return NextResponse.json(
        { error: "Já existe um cupom com este código." },
        { status: 409 }
      );
    }

    const coupon = await prisma.coupon.create({
      data: {
        code: normalizedCode,
        description: body.description || null,
        discountType: body.discountType,
        discountValue: body.discountValue,
        courseId: body.courseId || null,
        maxRedemptions: body.maxRedemptions ?? null,
        expiresAt: body.expiresAt ? new Date(body.expiresAt) : null,
        active: true,
      },
    });

    return NextResponse.json({ ok: true, coupon });
  } catch (err) {
    console.error("Coupons API error:", err);
    return NextResponse.json(
      { error: "Falha ao gerenciar cupom." },
      { status: 500 }
    );
  }
}
