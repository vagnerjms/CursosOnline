import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/session";
import { isEnrollmentAccessible } from "@/lib/domain/constants";
import { syncEnrollmentProgressAndCertificate } from "@/lib/services/certificate";

const progressSchema = z.object({
  enrollmentId: z.string().min(1),
  lessonId: z.string().min(1),
  completed: z.boolean(),
  watchedSeconds: z.number().int().min(0).max(86400).optional(),
});

export async function POST(req: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
    }

    const parsed = progressSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Dados de progresso inválidos." },
        { status: 400 }
      );
    }

    const body = parsed.data;

    const enrollment = await prisma.enrollment.findUnique({
      where: { id: body.enrollmentId },
    });

    if (
      !enrollment ||
      enrollment.studentId !== user.id ||
      !isEnrollmentAccessible(enrollment.status)
    ) {
      return NextResponse.json({ error: "Matrícula inválida." }, { status: 403 });
    }

    // Garante que a aula pertence ao curso desta matrícula
    const lesson = await prisma.lesson.findUnique({
      where: { id: body.lessonId },
      select: { module: { select: { courseId: true } } },
    });

    if (!lesson || lesson.module.courseId !== enrollment.courseId) {
      return NextResponse.json(
        { error: "Aula não pertence ao curso matriculado." },
        { status: 403 }
      );
    }

    await prisma.lessonProgress.upsert({
      where: {
        enrollmentId_lessonId: {
          enrollmentId: enrollment.id,
          lessonId: body.lessonId,
        },
      },
      update: {
        completed: body.completed,
        completedAt: body.completed ? new Date() : null,
        ...(body.watchedSeconds !== undefined
          ? { watchedSeconds: body.watchedSeconds }
          : {}),
      },
      create: {
        enrollmentId: enrollment.id,
        lessonId: body.lessonId,
        completed: body.completed,
        completedAt: body.completed ? new Date() : null,
        watchedSeconds: body.watchedSeconds ?? 0,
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
