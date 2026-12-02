import { NextResponse } from "next/server";
import crypto from "crypto";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/session";
import { releaseMaturedLedgerEntries } from "@/lib/services/order";

const payoutSchema = z.object({
  recipientRole: z.enum(["INSTRUCTOR", "AFFILIATE"]),
  pixKey: z.string().trim().min(3, "Informe uma chave Pix válida.").max(140).optional(),
});

export async function POST(req: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
    }

    const body = await req.json();
    const parsed = payoutSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dados de repasse inválidos." },
        { status: 400 }
      );
    }

    const { recipientRole, pixKey } = parsed.data;

    if (!user.roles.includes(recipientRole) && !user.roles.includes("ADMIN")) {
      return NextResponse.json({ error: "Sem permissão." }, { status: 403 });
    }

    // Promove lançamentos cujo período de retenção (D+N) já venceu
    await releaseMaturedLedgerEntries(user.id);

    const payout = await prisma.$transaction(async (tx) => {
      const availableEntries = await tx.splitLedgerEntry.findMany({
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

      if (availableEntries.length === 0 || netAvailableCents <= 0) {
        throw new Error(
          "Não há saldo positivo liberado para repasse no momento."
        );
      }

      const referenceCode = `REP-${new Date().getFullYear()}-${crypto
        .randomBytes(3)
        .toString("hex")
        .toUpperCase()}`;

      const createdPayout = await tx.payout.create({
        data: {
          userId: user.id,
          recipientRole,
          amountCents: netAvailableCents,
          status: "PAID",
          pixKeyUsed: pixKey || user.email,
          referenceCode,
          processedAt: new Date(),
          notes: `Repasse liquidado automaticamente (${availableEntries.length} lançamentos).`,
        },
      });

      const entryIds = availableEntries.map((e) => e.id);
      const updated = await tx.splitLedgerEntry.updateMany({
        where: {
          id: { in: entryIds },
          status: "AVAILABLE",
        },
        data: {
          status: "PAID_OUT",
          payoutId: createdPayout.id,
        },
      });

      // Trava otimista: previne double-spend em requisições concorrentes
      if (updated.count !== entryIds.length) {
        throw new Error(
          "Conflito de concorrência detectado no saldo. Tente novamente."
        );
      }

      return createdPayout;
    });

    return NextResponse.json({ ok: true, payout });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Falha ao processar repasse.";
    const isBusinessError =
      message.includes("saldo") || message.includes("concorrência");
    return NextResponse.json(
      { error: message },
      { status: isBusinessError ? 409 : 500 }
    );
  }
}
