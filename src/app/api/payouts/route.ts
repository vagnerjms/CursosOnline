import { NextResponse } from "next/server";
import crypto from "crypto";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/session";

export async function POST(req: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
    }

    const body = (await req.json()) as {
      recipientRole?: "INSTRUCTOR" | "AFFILIATE";
      pixKey?: string;
    };

    const recipientRole = body.recipientRole;
    if (recipientRole !== "INSTRUCTOR" && recipientRole !== "AFFILIATE") {
      return NextResponse.json(
        { error: "Perfil de repasse inválido." },
        { status: 400 }
      );
    }

    if (!user.roles.includes(recipientRole) && !user.roles.includes("ADMIN")) {
      return NextResponse.json({ error: "Sem permissão." }, { status: 403 });
    }

    const availableEntries = await prisma.splitLedgerEntry.findMany({
      where: {
        recipientUserId: user.id,
        recipientRole,
        status: "AVAILABLE",
      },
    });

    const netAvailableCents = availableEntries.reduce(
      (sum, entry) => sum + entry.amountCents,
      0
    );

    if (netAvailableCents <= 0) {
      return NextResponse.json(
        { error: "Não há saldo positivo disponível para repasse no momento." },
        { status: 400 }
      );
    }

    const referenceCode = `REP-${new Date().getFullYear()}-${crypto
      .randomBytes(3)
      .toString("hex")
      .toUpperCase()}`;

    const payout = await prisma.payout.create({
      data: {
        userId: user.id,
        recipientRole,
        amountCents: netAvailableCents,
        status: "PAID",
        pixKeyUsed: body.pixKey?.trim() || user.email,
        referenceCode,
        processedAt: new Date(),
        notes: `Repasse liquidado automaticamente (${availableEntries.length} lançamentos).`,
      },
    });

    await prisma.splitLedgerEntry.updateMany({
      where: {
        id: { in: availableEntries.map((e) => e.id) },
      },
      data: {
        status: "PAID_OUT",
        payoutId: payout.id,
      },
    });

    return NextResponse.json({ ok: true, payout });
  } catch (err) {
    console.error("Payout error:", err);
    return NextResponse.json(
      { error: "Falha ao processar repasse." },
      { status: 500 }
    );
  }
}
