import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/session";
import { sendPlatformEmail } from "@/lib/providers/email";

const reviewSchema = z.object({
  decision: z.enum(["APPROVED", "REJECTED", "REVOKED"]),
  reviewNote: z.string().trim().max(1000).optional(),
});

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
    const parsed = reviewSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Decisão inválida." }, { status: 400 });
    }

    const body = parsed.data;

    const affiliation = await prisma.affiliation.findUnique({
      where: { id },
      include: {
        course: { include: { instructor: true } },
        affiliate: { include: { user: true } },
      },
    });

    if (!affiliation) {
      return NextResponse.json(
        { error: "Afiliação não encontrada." },
        { status: 404 }
      );
    }

    const isAdmin = user.roles.includes("ADMIN");
    const isCourseInstructor = affiliation.course.instructor.userId === user.id;
    if (!isAdmin && !isCourseInstructor) {
      return NextResponse.json({ error: "Sem permissão." }, { status: 403 });
    }

    const updated = await prisma.affiliation.update({
      where: { id },
      data: {
        status: body.decision,
        reviewNote: body.reviewNote || null,
        approvedById: user.id,
        approvedAt: body.decision === "APPROVED" ? new Date() : null,
      },
    });

    const label =
      body.decision === "APPROVED"
        ? "autorizada"
        : body.decision === "REJECTED"
        ? "recusada"
        : "revogada";

    await sendPlatformEmail({
      userId: affiliation.affiliate.userId,
      toEmail: affiliation.affiliate.user.email,
      eventType: "AFFILIATION_UPDATE",
      subject: `Afiliação ${label}: ${affiliation.course.title}`,
      bodyText: `Sua afiliação ao curso "${affiliation.course.title}" foi ${label}. ${
        body.decision === "APPROVED"
          ? `Seu link rastreável com código ${affiliation.trackingCode} já está ativo para divulgação e comissionamento.`
          : body.reviewNote || ""
      }`,
    });

    return NextResponse.json({ ok: true, affiliation: updated });
  } catch (err) {
    console.error("Affiliation review error:", err);
    return NextResponse.json(
      { error: "Falha ao atualizar afiliação." },
      { status: 500 }
    );
  }
}
