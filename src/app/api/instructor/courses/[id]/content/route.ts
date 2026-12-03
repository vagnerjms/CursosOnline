import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/session";
import { sendPlatformEmail } from "@/lib/providers/email";

const contentPayloadSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("MODULE"),
    title: z.string().trim().min(3, "Informe o título do módulo.").max(160),
    description: z.string().trim().max(500).optional(),
  }),
  z.object({
    type: z.literal("LESSON"),
    moduleId: z.string().min(1, "Selecione o módulo."),
    title: z.string().trim().min(3, "Informe o título da aula.").max(160),
    summary: z.string().trim().max(500).optional(),
    contentMarkdown: z.string().trim().max(20000).optional(),
    durationMinutes: z.number().int().min(1).max(360).optional(),
  }),
  z.object({
    type: z.literal("RESOURCE"),
    lessonId: z.string().min(1, "Selecione a aula."),
    title: z.string().trim().min(3, "Informe o título do material PDF.").max(160),
    fileName: z.string().trim().max(120).optional(),
    content: z.string().trim().min(5, "Informe o conteúdo do material PDF.").max(40000),
  }),
  z.object({
    type: z.literal("QUIZ"),
    moduleId: z.string().min(1, "Selecione o módulo."),
    title: z.string().trim().min(3, "Informe o título do questionário.").max(160),
    passingScore: z.number().int().min(10).max(100).optional(),
    prompt: z.string().trim().min(5, "Informe o enunciado da questão.").max(1000),
    options: z
      .array(
        z.object({
          label: z.string().trim().min(1).max(400),
          isCorrect: z.boolean(),
        })
      )
      .min(2, "Informe pelo menos duas alternativas.")
      .max(6)
      .refine((opts) => opts.some((o) => o.isCorrect), {
        message: "Marque pelo menos uma alternativa correta.",
      }),
  }),
]);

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
          include: {
            student: { select: { id: true, email: true, name: true } },
          },
        },
      },
    });

    if (!course) {
      return NextResponse.json(
        { error: "Curso não encontrado." },
        { status: 404 }
      );
    }

    if (course.instructor.userId !== user.id && !user.roles.includes("ADMIN")) {
      return NextResponse.json({ error: "Sem permissão." }, { status: 403 });
    }

    const rawBody = await req.json();
    const parsed = contentPayloadSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dados de conteúdo inválidos." },
        { status: 400 }
      );
    }

    const body = parsed.data;

    if (body.type === "MODULE") {
      const mod = await prisma.module.create({
        data: {
          courseId,
          title: body.title,
          description: body.description || null,
          position: course.modules.length + 1,
        },
      });
      return NextResponse.json({ ok: true, module: mod });
    }

    if (body.type === "LESSON") {
      const targetMod = course.modules.find((m) => m.id === body.moduleId);
      if (!targetMod) {
        return NextResponse.json(
          { error: "Módulo não pertence a este curso." },
          { status: 403 }
        );
      }
      const lesson = await prisma.lesson.create({
        data: {
          moduleId: body.moduleId,
          title: body.title,
          summary: body.summary || null,
          contentMarkdown:
            body.contentMarkdown ||
            "Aula gravada e hospedada com proteção anti-download.",
          videoKey: `veritas-${course.slug}-l-${Date.now()}`,
          durationMinutes: body.durationMinutes ?? 20,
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
      // Proteção anti-IDOR: garante que a aula pertence a um módulo deste curso
      const lessonBelongsToCourse = course.modules.some((m) =>
        m.lessons.some((l) => l.id === body.lessonId)
      );
      if (!lessonBelongsToCourse) {
        return NextResponse.json(
          { error: "Aula não pertence a este curso." },
          { status: 403 }
        );
      }

      const resource = await prisma.lessonResource.create({
        data: {
          lessonId: body.lessonId,
          title: body.title,
          fileName:
            body.fileName ||
            `${body.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.pdf`,
          fileType: "PDF",
          fileSize: "480 KB",
          content: body.content,
        },
      });
      return NextResponse.json({ ok: true, resource });
    }

    if (body.type === "QUIZ") {
      // Proteção anti-IDOR: garante que o módulo pertence a este curso
      const targetMod = course.modules.find((m) => m.id === body.moduleId);
      if (!targetMod) {
        return NextResponse.json(
          { error: "Módulo não pertence a este curso." },
          { status: 403 }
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
            title: body.title,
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
          prompt: body.prompt,
          position: existingCount + 1,
          options: {
            create: body.options.map((o, idx) => ({
              label: o.label,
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

const patchContentSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("MODULE"),
    id: z.string().min(1),
    title: z.string().trim().min(3).max(160),
    description: z.string().trim().max(500).nullable().optional(),
  }),
  z.object({
    type: z.literal("LESSON"),
    id: z.string().min(1),
    title: z.string().trim().min(3).max(160),
    summary: z.string().trim().max(500).nullable().optional(),
    durationMinutes: z.number().int().min(1).max(360).optional(),
  }),
]);

const deleteContentSchema = z.object({
  type: z.enum(["MODULE", "LESSON", "RESOURCE", "QUIZ_QUESTION"]),
  id: z.string().min(1),
});

async function authorizeCourseEditor(courseId: string) {
  const user = await getSessionUser();
  if (!user) return { error: "Não autenticado.", status: 401 as const };

  const course = await prisma.course.findUnique({
    where: { id: courseId },
    include: {
      instructor: true,
      modules: {
        include: {
          lessons: { include: { resources: { select: { id: true } } } },
          quiz: { include: { questions: { select: { id: true } } } },
        },
      },
    },
  });

  if (!course) return { error: "Curso não encontrado.", status: 404 as const };
  if (course.instructor.userId !== user.id && !user.roles.includes("ADMIN")) {
    return { error: "Sem permissão.", status: 403 as const };
  }

  return { user, course };
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: courseId } = await context.params;
    const auth = await authorizeCourseEditor(courseId);
    if ("error" in auth) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const parsed = patchContentSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dados inválidos." },
        { status: 400 }
      );
    }

    const body = parsed.data;
    if (body.type === "MODULE") {
      const owns = auth.course.modules.some((m) => m.id === body.id);
      if (!owns) {
        return NextResponse.json({ error: "Módulo não pertence a este curso." }, { status: 403 });
      }
      const updated = await prisma.module.update({
        where: { id: body.id },
        data: {
          title: body.title,
          ...(body.description !== undefined ? { description: body.description } : {}),
        },
      });
      return NextResponse.json({ ok: true, module: updated });
    }

    const ownsLesson = auth.course.modules.some((m) =>
      m.lessons.some((l) => l.id === body.id)
    );
    if (!ownsLesson) {
      return NextResponse.json({ error: "Aula não pertence a este curso." }, { status: 403 });
    }

    const updated = await prisma.lesson.update({
      where: { id: body.id },
      data: {
        title: body.title,
        ...(body.summary !== undefined ? { summary: body.summary } : {}),
        ...(body.durationMinutes !== undefined
          ? { durationMinutes: body.durationMinutes }
          : {}),
      },
    });
    return NextResponse.json({ ok: true, lesson: updated });
  } catch (err) {
    console.error("Patch course content error:", err);
    return NextResponse.json(
      { error: "Falha ao editar conteúdo." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: courseId } = await context.params;
    const auth = await authorizeCourseEditor(courseId);
    if ("error" in auth) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const parsed = deleteContentSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Parâmetros inválidos." }, { status: 400 });
    }

    const { type, id } = parsed.data;

    if (type === "MODULE") {
      const owns = auth.course.modules.some((m) => m.id === id);
      if (!owns) {
        return NextResponse.json({ error: "Módulo inválido." }, { status: 403 });
      }
      await prisma.module.delete({ where: { id } });
      return NextResponse.json({ ok: true });
    }

    if (type === "LESSON") {
      const owns = auth.course.modules.some((m) =>
        m.lessons.some((l) => l.id === id)
      );
      if (!owns) {
        return NextResponse.json({ error: "Aula inválida." }, { status: 403 });
      }
      await prisma.lesson.delete({ where: { id } });
      return NextResponse.json({ ok: true });
    }

    if (type === "RESOURCE") {
      const owns = auth.course.modules.some((m) =>
        m.lessons.some((l) => l.resources.some((r) => r.id === id))
      );
      if (!owns) {
        return NextResponse.json({ error: "Material inválido." }, { status: 403 });
      }
      await prisma.lessonResource.delete({ where: { id } });
      return NextResponse.json({ ok: true });
    }

    const ownsQuestion = auth.course.modules.some((m) =>
      m.quiz?.questions.some((q) => q.id === id)
    );
    if (!ownsQuestion) {
      return NextResponse.json({ error: "Questão inválida." }, { status: 403 });
    }
    await prisma.quizQuestion.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Delete course content error:", err);
    return NextResponse.json(
      { error: "Falha ao remover item do curso." },
      { status: 500 }
    );
  }
}
