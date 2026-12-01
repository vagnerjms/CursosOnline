import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/session";

export async function POST(req: Request) {
  try {
    const user = await getSessionUser();
    if (!user || !user.roles.includes("ADMIN")) {
      return NextResponse.json(
        { error: "Acesso restrito à administração." },
        { status: 403 }
      );
    }

    const body = (await req.json()) as {
      action?: "CREATE" | "TOGGLE";
      couponId?: string;
      code?: string;
      description?: string;
      discountType?: "PERCENTAGE" | "FIXED_CENTS";
      discountValue?: number;
      courseId?: string | null;
      maxRedemptions?: number | null;
      expiresAt?: string | null;
    };

    if (body.action === "TOGGLE" && body.couponId) {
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

    const normalizedCode = body.code?.trim().toUpperCase();
    if (!normalizedCode || normalizedCode.length < 3) {
      return NextResponse.json(
        { error: "Informe um código de cupom com ao menos 3 caracteres." },
        { status: 400 }
      );
    }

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
        description: body.description?.trim() || null,
        discountType: body.discountType || "PERCENTAGE",
        discountValue: Number(body.discountValue) || 10,
        courseId: body.courseId || null,
        maxRedemptions: body.maxRedemptions ? Number(body.maxRedemptions) : null,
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
