import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/session";
import { settlePaidOrder } from "@/lib/services/order";

export async function POST(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
    }

    const { id } = await context.params;
    const order = await prisma.order.findUnique({ where: { id } });
    if (!order) {
      return NextResponse.json(
        { error: "Pedido não encontrado." },
        { status: 404 }
      );
    }

    const isAdmin = user.roles.includes("ADMIN");
    const isSandbox =
      (process.env.PAYMENT_PROVIDER || "sandbox").toLowerCase() === "sandbox";

    if (!isSandbox && !isAdmin) {
      return NextResponse.json(
        {
          error:
            "Confirmação manual disponível apenas em ambiente sandbox. Em produção o pagamento é confirmado automaticamente pelo gateway.",
        },
        { status: 403 }
      );
    }

    if (order.studentId !== user.id && !isAdmin) {
      return NextResponse.json({ error: "Sem permissão." }, { status: 403 });
    }

    await settlePaidOrder(order.id);
    const updated = await prisma.order.findUnique({
      where: { id: order.id },
      include: { ledgerEntries: true, enrollment: true },
    });

    return NextResponse.json({ ok: true, order: updated });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Erro ao confirmar pedido.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
