import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/session";
import { sendPlatformEmail } from "@/lib/providers/email";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
    }

    const { id: courseId } = await context.params;
    const course = await prisma.course.findUnique({
      where: { id: courseId },
      include: {
        instructor: true,
        modules: { include: { lessons: true } },
        enrollments: {
          where: { status: { in: ["ACTIVE", "COMPLETED"] } },
          include: { student: { select: { id: true, email: true, name: true } } },
        },
      },
    });

    if (!course) {
      return NextResponse.json({ error: "Curso não encontrado." }, { status: 404 });
    }

    if (course.instructor.userId !== user.id && !user.roles.includes("ADMIN")) {
      return NextResponse.json({ error: "Sem permissão." }, { status: 403 });
    }

    const body = (await req.json()) as {
      type: "MODULE" | "LESSON" | "RESOURCE" | "QUIZ";
      moduleId?: string;
      lessonId?: string;
      title?: string;
      description?: string;
      summary?: string;
      contentMarkdown?: string;
      durationMinutes?: number;
      fileName?: string;
      content?: string;
      passingScore?: number;
      prompt?: string;
      options?: Array<{ label: string; isCorrect: boolean }>;
    };

    if (body.type === "MODULE") {
      if (!body.title?.trim()) {
        return NextResponse.json({ error: "Informe o título do módulo." }, { status: 400 });
      }
      const mod = await prisma.module.create({
        data: {
          courseId,
          title: body.title.trim(),
          description: body.description?.trim() || null,
          position: course.modules.length + 1,
        },
      });
      return NextResponse.json({ ok: true, module: mod });
    }

    if (body.type === "LESSON") {
      if (!body.moduleId || !body.title?.trim()) {
        return NextResponse.json(
          { error: "Selecione o módulo e informe o título da aula." },
          { status: 400 }
        );
      }
      const targetMod = course.modules.find((m) => m.id === body.moduleId);
      if (!targetMod) {
        return NextResponse.json({ error: "Módulo inválido." }, { status: 400 });
      }
      const lesson = await prisma.lesson.create({
        data: {
          moduleId: body.moduleId,
          title: body.title.trim(),
          summary: body.summary?.trim() || null,
          contentMarkdown:
            body.contentMarkdown?.trim() ||
            "Aula gravada e hospedada com proteção anti-download.",
          videoKey: `veritas-${course.slug}-l-${Date.now()}`,
          durationMinutes: body.durationMinutes || 20,
          position: targetMod.lessons.length + 1,
        },
      });

      // Notifica alunos matriculados sobre nova aula publicada
      for (const enr of course.enrollments) {
        await sendPlatformEmail({
          userId: enr.student.id,
          toEmail: enr.student.email,
          eventType: "NEW_LESSON",
          subject: `Nova aula disponível: ${lesson.title}`,
          bodyText: `Olá, ${enr.student.name}! Uma nova aula ("${lesson.title}") foi adicionada ao curso "${course.title}". Acesse a Área do Aluno para assistir.`,
        });
      }

      return NextResponse.json({ ok: true, lesson });
    }

    if (body.type === "RESOURCE") {
      if (!body.lessonId || !body.title?.trim() || !body.content?.trim()) {
        return NextResponse.json(
          { error: "Informe aula, título e conteúdo do material PDF." },
          { status: 400 }
        );
      }
      const resource = await prisma.lessonResource.create({
        data: {
          lessonId: body.lessonId,
          title: body.title.trim(),
          fileName:
            body.fileName?.trim() ||
            `${body.title.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-")}.pdf`,
          fileType: "PDF",
          fileSize: "480 KB",
          content: body.content.trim(),
        },
      });
      return NextResponse.json({ ok: true, resource });
    }

    if (body.type === "QUIZ") {
      if (
        !body.moduleId ||
        !body.title?.trim() ||
        !body.prompt?.trim() ||
        !body.options ||
        body.options.length < 2
      ) {
        return NextResponse.json(
          { error: "Preencha título, pergunta e pelo menos duas alternativas." },
          { status: 400 }
        );
      }
      const existingQuiz = await prisma.quiz.findUnique({
        where: { moduleId: body.moduleId },
      });

      let quizId = existingQuiz?.id;
      if (!quizId) {
        const created = await prisma.quiz.create({
          data: {
            moduleId: body.moduleId,
            title: body.title.trim(),
            passingScore: body.passingScore ?? course.minQuizScore,
            required: true,
          },
        });
        quizId = created.id;
      }

      const existingCount = await prisma.quizQuestion.count({
        where: { quizId },
      });

      const question = await prisma.quizQuestion.create({
        data: {
          quizId,
          prompt: body.prompt.trim(),
          position: existingCount + 1,
          options: {
            create: body.options.map((o, idx) => ({
              label: o.label.trim(),
              isCorrect: Boolean(o.isCorrect),
              position: idx + 1,
            })),
          },
        },
      });

      return NextResponse.json({ ok: true, question });
    }

    return NextResponse.json({ error: "Tipo inválido." }, { status: 400 });
  } catch (err) {
    console.error("Course content error:", err);
    return NextResponse.json(
      { error: "Falha ao adicionar conteúdo ao curso." },
      { status: 500 }
    );
  }
}
