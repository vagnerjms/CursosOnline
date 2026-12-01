import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/session";
import { syncEnrollmentProgressAndCertificate } from "@/lib/services/certificate";

export async function POST(req: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
    }

    const body = (await req.json()) as {
      enrollmentId: string;
      lessonId: string;
      completed: boolean;
    };

    const enrollment = await prisma.enrollment.findUnique({
      where: { id: body.enrollmentId },
    });

    if (
      !enrollment ||
      enrollment.studentId !== user.id ||
      enrollment.status === "REFUNDED"
    ) {
      return NextResponse.json({ error: "Matrícula inválida." }, { status: 403 });
    }

    await prisma.lessonProgress.upsert({
      where: {
        enrollmentId_lessonId: {
          enrollmentId: enrollment.id,
          lessonId: body.lessonId,
        },
      },
      update: {
        completed: Boolean(body.completed),
        completedAt: body.completed ? new Date() : null,
      },
      create: {
        enrollmentId: enrollment.id,
        lessonId: body.lessonId,
        completed: Boolean(body.completed),
        completedAt: body.completed ? new Date() : null,
      },
    });

    const synced = await syncEnrollmentProgressAndCertificate(enrollment.id);
    return NextResponse.json({
      ok: true,
      eligibility: synced?.eligibility ?? null,
      certificate: synced?.certificate ?? null,
    });
  } catch (err) {
    console.error("Progress update error:", err);
    return NextResponse.json(
      { error: "Erro ao atualizar progresso." },
      { status: 500 }
    );
  }
}
