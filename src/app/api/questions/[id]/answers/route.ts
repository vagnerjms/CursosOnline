import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/session";
import { isEnrollmentAccessible } from "@/lib/domain/constants";
import { sendPlatformEmail } from "@/lib/providers/email";

const answerSchema = z.object({
  body: z
    .string()
    .trim()
    .min(5, "Escreva uma resposta com pelo menos 5 caracteres.")
    .max(4000),
  markResolved: z.boolean().optional(),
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

    const { id: questionId } = await context.params;
    const parsed = answerSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Resposta inválida." },
        { status: 400 }
      );
    }

    const question = await prisma.lessonQuestion.findUnique({
      where: { id: questionId },
      include: {
        student: { select: { id: true, name: true, email: true } },
        lesson: { select: { title: true } },
        course: {
          include: {
            instructor: { select: { userId: true } },
          },
        },
      },
    });

    if (!question) {
      return NextResponse.json(
        { error: "Dúvida não encontrada." },
        { status: 404 }
      );
    }

    const isCourseOwner = question.course.instructor.userId === user.id;
    const isAdmin = user.roles.includes("ADMIN");
    const isAuthor = question.studentId === user.id;

    if (!isCourseOwner && !isAdmin && !isAuthor) {
      const enrollment = await prisma.enrollment.findUnique({
        where: {
          studentId_courseId: {
            studentId: user.id,
            courseId: question.courseId,
          },
        },
      });
      if (!enrollment || !isEnrollmentAccessible(enrollment.status)) {
        return NextResponse.json({ error: "Sem permissão." }, { status: 403 });
      }
    }

    const isInstructorReply = isCourseOwner || isAdmin;
    const shouldResolve = parsed.data.markResolved ?? isInstructorReply;

    const answer = await prisma.$transaction(async (tx) => {
      const created = await tx.lessonAnswer.create({
        data: {
          questionId,
          authorId: user.id,
          isInstructor: isInstructorReply,
          body: parsed.data.body,
        },
        include: { author: { select: { name: true } } },
      });

      if (shouldResolve && !question.resolved) {
        await tx.lessonQuestion.update({
          where: { id: questionId },
          data: { resolved: true },
        });
      }

      return created;
    });

    if (isInstructorReply && question.studentId !== user.id) {
      await sendPlatformEmail({
        userId: question.studentId,
        toEmail: question.student.email,
        eventType: "LESSON_QA",
        subject: `Sua dúvida foi respondida: ${question.lesson.title}`,
        bodyText: `Olá, ${question.student.name}! Sua dúvida "${question.title}" no curso "${question.course.title}" recebeu resposta do corpo docente: "${answer.body}".`,
      });
    }

    return NextResponse.json({
      ok: true,
      answer: {
        id: answer.id,
        body: answer.body,
        isInstructor: answer.isInstructor,
        authorName: answer.author.name,
        createdAt: answer.createdAt.toISOString(),
      },
      resolved: shouldResolve || question.resolved,
    });
  } catch (err) {
    console.error("Answer lesson question error:", err);
    return NextResponse.json(
      { error: "Erro ao enviar resposta." },
      { status: 500 }
    );
  }
}
