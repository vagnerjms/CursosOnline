import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/session";
import {
  resolveCurationTransition,
  type CurationAction,
} from "@/lib/services/curation";
import type { CourseStatus } from "@/lib/domain/constants";
import { sendPlatformEmail } from "@/lib/providers/email";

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
      courseId: string;
      action: CurationAction;
      feedback: string;
    };

    if (!body.courseId || !body.action || !body.feedback?.trim()) {
      return NextResponse.json(
        { error: "Informe curso, decisão e parecer de curadoria." },
        { status: 400 }
      );
    }

    const course = await prisma.course.findUnique({
      where: { id: body.courseId },
      include: { instructor: { include: { user: true } } },
    });

    if (!course) {
      return NextResponse.json(
        { error: "Curso não encontrado." },
        { status: 404 }
      );
    }

    const transition = resolveCurationTransition(
      course.status as CourseStatus,
      body.action
    );
    if (!transition.allowed) {
      return NextResponse.json({ error: transition.reason }, { status: 400 });
    }

    const updated = await prisma.course.update({
      where: { id: course.id },
      data: {
        status: transition.nextStatus,
        publishedAt:
          transition.nextStatus === "PUBLISHED"
            ? course.publishedAt ?? new Date()
            : course.publishedAt,
      },
    });

    const decisionLabel =
      body.action === "APPROVE"
        ? "APPROVED"
        : body.action === "REQUEST_CHANGES"
        ? "CHANGES_REQUESTED"
        : body.action === "REJECT"
        ? "REJECTED"
        : "ARCHIVED";

    await prisma.courseReviewLog.create({
      data: {
        courseId: course.id,
        reviewerId: user.id,
        decision: decisionLabel,
        feedback: body.feedback.trim(),
      },
    });

    const subjectMap: Record<string, string> = {
      APPROVED: `Curso aprovado e publicado: ${course.title}`,
      CHANGES_REQUESTED: `Ajustes solicitados pela curadoria: ${course.title}`,
      REJECTED: `Parecer da curadoria (não aprovado): ${course.title}`,
      ARCHIVED: `Curso arquivado: ${course.title}`,
    };

    await sendPlatformEmail({
      userId: course.instructor.userId,
      toEmail: course.instructor.user.email,
      eventType: "COURSE_CURATION",
      subject: subjectMap[decisionLabel] || `Atualização de curadoria: ${course.title}`,
      bodyText: `Olá, ${course.instructor.academicTitle} ${course.instructor.user.name}. Parecer da administração sobre o curso "${course.title}": ${body.feedback.trim()}`,
    });

    return NextResponse.json({ ok: true, course: updated });
  } catch (err) {
    console.error("Admin curation error:", err);
    return NextResponse.json(
      { error: "Falha ao registrar parecer de curadoria." },
      { status: 500 }
    );
  }
}
