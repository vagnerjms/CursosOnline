import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/session";
import { isEnrollmentAccessible } from "@/lib/domain/constants";
import { sendPlatformEmail } from "@/lib/providers/email";

const createQuestionSchema = z.object({
  title: z
    .string()
    .trim()
    .min(5, "Resuma sua dúvida em pelo menos 5 caracteres.")
    .max(160),
  body: z
    .string()
    .trim()
    .min(10, "Detalhe sua dúvida com pelo menos 10 caracteres.")
    .max(3000),
});

async function authorizeLessonAccess(userId: string, roles: string[], lessonId: string) {
  const lesson = await prisma.lesson.findUnique({
    where: { id: lessonId },
    include: {
      module: {
        include: {
          course: {
            include: {
              instructor: { include: { user: { select: { id: true, name: true, email: true } } } },
            },
          },
        },
      },
    },
  });

  if (!lesson) return { error: "Aula não encontrada.", status: 404 as const };

  const course = lesson.module.course;
  const isCourseOwner = course.instructor.userId === userId;
  const isAdmin = roles.includes("ADMIN");

  if (!isCourseOwner && !isAdmin) {
    const enrollment = await prisma.enrollment.findUnique({
      where: {
        studentId_courseId: {
          studentId: userId,
          courseId: course.id,
        },
      },
    });
    if (!enrollment || !isEnrollmentAccessible(enrollment.status)) {
      return {
        error: "Matrícula ativa necessária para acessar as dúvidas desta aula.",
        status: 403 as const,
      };
    }
  }

  return { lesson, course, isCourseOwner, isAdmin };
}

export async function GET(
  _req: Request,
  context: { params: Promise<{ lessonId: string }> }
) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
    }

    const { lessonId } = await context.params;
    const access = await authorizeLessonAccess(user.id, user.roles, lessonId);
    if ("error" in access) {
      return NextResponse.json({ error: access.error }, { status: access.status });
    }

    const questions = await prisma.lessonQuestion.findMany({
      where: { lessonId },
      include: {
        student: { select: { id: true, name: true } },
        answers: {
          orderBy: { createdAt: "asc" },
          include: { author: { select: { id: true, name: true } } },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    });

    return NextResponse.json({
      ok: true,
      questions: questions.map((q) => ({
        id: q.id,
        title: q.title,
        body: q.body,
        resolved: q.resolved,
        studentName: q.student.name,
        createdAt: q.createdAt.toISOString(),
        answers: q.answers.map((a) => ({
          id: a.id,
          body: a.body,
          isInstructor: a.isInstructor,
          authorName: a.author.name,
          createdAt: a.createdAt.toISOString(),
        })),
      })),
    });
  } catch (err) {
    console.error("List lesson questions error:", err);
    return NextResponse.json(
      { error: "Erro ao carregar dúvidas da aula." },
      { status: 500 }
    );
  }
}

export async function POST(
  req: Request,
  context: { params: Promise<{ lessonId: string }> }
) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
    }

    const { lessonId } = await context.params;
    const access = await authorizeLessonAccess(user.id, user.roles, lessonId);
    if ("error" in access) {
      return NextResponse.json({ error: access.error }, { status: access.status });
    }

    const parsed = createQuestionSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dados inválidos." },
        { status: 400 }
      );
    }

    const created = await prisma.lessonQuestion.create({
      data: {
        lessonId,
        courseId: access.course.id,
        studentId: user.id,
        title: parsed.data.title,
        body: parsed.data.body,
      },
      include: {
        student: { select: { name: true } },
      },
    });

    // Notifica o docente responsável se a pergunta não foi aberta por ele mesmo
    if (access.course.instructor.userId !== user.id) {
      await sendPlatformEmail({
        userId: access.course.instructor.userId,
        toEmail: access.course.instructor.user.email,
        eventType: "LESSON_QA",
        subject: `Nova dúvida de aluno em "${access.course.title}"`,
        bodyText: `O(a) aluno(a) ${user.name} enviou uma dúvida na aula "${access.lesson.title}": "${created.title}" — ${created.body}. Acesse o Painel do Professor para responder.`,
      });
    }

    return NextResponse.json({
      ok: true,
      question: {
        id: created.id,
        title: created.title,
        body: created.body,
        resolved: created.resolved,
        studentName: created.student.name,
        createdAt: created.createdAt.toISOString(),
        answers: [],
      },
    });
  } catch (err) {
    console.error("Create lesson question error:", err);
    return NextResponse.json(
      { error: "Não foi possível publicar sua dúvida." },
      { status: 500 }
    );
  }
}
