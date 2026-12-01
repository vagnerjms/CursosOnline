import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/session";
import { getPlatformSettings, refundPaidOrder } from "@/lib/services/order";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
    }

    const { id } = await context.params;
    const body = (await req.json().catch(() => ({}))) as { reason?: string };

    const order = await prisma.order.findUnique({
      where: { id },
      include: { enrollment: { include: { certificate: true } } },
    });

    if (!order) {
      return NextResponse.json(
        { error: "Pedido não encontrado." },
        { status: 404 }
      );
    }

    const isAdmin = user.roles.includes("ADMIN");
    if (!isAdmin && order.studentId !== user.id) {
      return NextResponse.json({ error: "Sem permissão." }, { status: 403 });
    }

    if (!isAdmin) {
      if (order.enrollment?.certificate) {
        return NextResponse.json(
          {
            error:
              "O reembolso automático não está disponível após a emissão do certificado.",
          },
          { status: 400 }
        );
      }

      const settings = await getPlatformSettings();
      const paidAt = order.paidAt ?? order.createdAt;
      const diffDays =
        (Date.now() - paidAt.getTime()) / (1000 * 60 * 60 * 24);
      if (diffDays > settings.refundWindowDays) {
        return NextResponse.json(
          {
            error: `Prazo de garantia de ${settings.refundWindowDays} dias encerrado.`,
          },
          { status: 400 }
        );
      }
    }

    await refundPaidOrder(
      order.id,
      body.reason?.trim() || "Solicitação de reembolso dentro da política"
    );

    return NextResponse.json({ ok: true });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Erro ao processar reembolso.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
