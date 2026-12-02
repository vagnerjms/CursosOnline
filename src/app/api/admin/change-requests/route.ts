import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/session";
import { CRITICAL_PUBLISHED_FIELDS } from "@/lib/services/curation";
import { sendPlatformEmail } from "@/lib/providers/email";

const reviewChangeSchema = z.object({
  requestId: z.string().min(1),
  decision: z.enum(["APPROVED", "REJECTED"]),
  reviewNote: z.string().trim().max(1000).optional(),
});

const ALLOWED_KEYS = new Set<string>(CRITICAL_PUBLISHED_FIELDS);

export async function POST(req: Request) {
  try {
    const user = await getSessionUser();
    if (!user || !user.roles.includes("ADMIN")) {
      return NextResponse.json(
        { error: "Acesso restrito à administração." },
        { status: 403 }
      );
    }

    const parsed = reviewChangeSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dados inválidos." },
        { status: 400 }
      );
    }

    const { requestId, decision, reviewNote } = parsed.data;

    const changeReq = await prisma.courseChangeRequest.findUnique({
      where: { id: requestId },
      include: {
        course: {
          include: {
            instructor: { include: { user: true } },
          },
        },
      },
    });

    if (!changeReq || changeReq.status !== "PENDING") {
      return NextResponse.json(
        { error: "Solicitação de alteração não encontrada ou já analisada." },
        { status: 404 }
      );
    }

    await prisma.$transaction(async (tx) => {
      const claimed = await tx.courseChangeRequest.updateMany({
        where: { id: requestId, status: "PENDING" },
        data: {
          status: decision,
          reviewedById: user.id,
          reviewNote: reviewNote || null,
          reviewedAt: new Date(),
        },
      });

      if (claimed.count === 0) {
        throw new Error("Solicitação já processada.");
      }

      if (decision === "APPROVED") {
        const raw = JSON.parse(changeReq.proposedDataJson) as Record<
          string,
          unknown
        >;
        const safeData: Record<string, unknown> = {};
        for (const [key, val] of Object.entries(raw)) {
          if (ALLOWED_KEYS.has(key)) {
            safeData[key] = val;
          }
        }

        if (Object.keys(safeData).length > 0) {
          await tx.course.update({
            where: { id: changeReq.courseId },
            data: safeData,
          });
        }
      }

      await tx.courseReviewLog.create({
        data: {
          courseId: changeReq.courseId,
          reviewerId: user.id,
          decision: decision === "APPROVED" ? "APPROVED" : "REJECTED",
          feedback:
            reviewNote ||
            (decision === "APPROVED"
              ? `Alteração pós-publicação aprovada (${changeReq.summary}).`
              : `Alteração pós-publicação recusada (${changeReq.summary}).`),
        },
      });
    });

    await sendPlatformEmail({
      userId: changeReq.course.instructor.userId,
      toEmail: changeReq.course.instructor.user.email,
      eventType: "COURSE_CHANGE_REQUEST",
      subject:
        decision === "APPROVED"
          ? `Alteração aprovada no curso: ${changeReq.course.title}`
          : `Alteração recusada no curso: ${changeReq.course.title}`,
      bodyText: `Sua solicitação de alteração (${changeReq.summary}) no curso "${changeReq.course.title}" foi ${
        decision === "APPROVED" ? "aprovada e aplicada" : "recusada"
      } pela curadoria. ${reviewNote ? `Parecer: ${reviewNote}` : ""}`,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Review change request error:", err);
    return NextResponse.json(
      { error: "Falha ao analisar solicitação de alteração." },
      { status: 500 }
    );
  }
}
