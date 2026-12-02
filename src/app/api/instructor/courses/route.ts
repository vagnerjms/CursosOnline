import { NextResponse } from "next/server";
import { z } from "zod";
import crypto from "crypto";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/session";
import { slugify, type CourseStatus } from "@/lib/domain/constants";
import {
  classifyCourseChanges,
  resolveCurationTransition,
} from "@/lib/services/curation";
import { sendPlatformEmail } from "@/lib/providers/email";

const createCourseSchema = z.object({
  title: z.string().trim().min(5, "Título deve ter ao menos 5 caracteres.").max(180),
  subtitle: z.string().trim().min(10, "Subtítulo deve ter ao menos 10 caracteres.").max(300),
  description: z.string().trim().min(20, "Descrição muito curta.").max(5000),
  syllabusSummary: z.string().trim().min(10, "Informe a ementa resumida.").max(3000),
  targetAudience: z.string().trim().max(500).optional(),
  area: z.string().trim().min(2).max(120),
  level: z.string().default("EXTENSAO"),
  workloadHours: z.number().int().min(1).max(600),
  priceCents: z.number().int().min(1000).max(10_000_000),
  maxInstallments: z.number().int().min(1).max(12).default(12),
  allowAffiliates: z.boolean().default(true),
  coverImageUrl: z.string().trim().max(500).optional(),
});

const patchCourseSchema = z.object({
  courseId: z.string().min(1),
  action: z.enum(["UPDATE", "SUBMIT_FOR_REVIEW"]).optional(),
  title: z.string().trim().min(5).max(180).optional(),
  subtitle: z.string().trim().min(10).max(300).optional(),
  description: z.string().trim().min(20).max(5000).optional(),
  syllabusSummary: z.string().trim().min(10).max(3000).optional(),
  workloadHours: z.number().int().min(1).max(600).optional(),
  priceCents: z.number().int().min(1000).max(10_000_000).optional(),
  minQuizScore: z.number().int().min(0).max(100).optional(),
  allowAffiliates: z.boolean().optional(),
  certAccentColor: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, "Cor de destaque inválida.")
    .optional(),
  certTitleOverride: z.string().trim().max(180).optional(),
  certDescriptionText: z.string().trim().max(600).optional(),
  certSignatureName: z.string().trim().max(140).optional(),
  certSignatureRole: z.string().trim().max(180).optional(),
  submissionNote: z.string().trim().max(1000).optional(),
});

export async function POST(req: Request) {
  try {
    const user = await getSessionUser();
    if (!user || !user.instructorProfileId) {
      return NextResponse.json(
        { error: "Apenas professores cadastrados podem criar cursos." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const parsed = createCourseSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dados inválidos." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const baseSlug = slugify(d.title) || "curso";
    const exists = await prisma.course.findUnique({ where: { slug: baseSlug } });
    const slug = exists
      ? `${baseSlug}-${crypto.randomBytes(2).toString("hex")}`
      : baseSlug;

    const course = await prisma.course.create({
      data: {
        instructorId: user.instructorProfileId,
        slug,
        title: d.title,
        subtitle: d.subtitle,
        description: d.description,
        syllabusSummary: d.syllabusSummary,
        targetAudience: d.targetAudience || null,
        area: d.area,
        level: d.level,
        workloadHours: d.workloadHours,
        priceCents: d.priceCents,
        maxInstallments: d.maxInstallments,
        allowAffiliates: d.allowAffiliates,
        coverImageUrl: d.coverImageUrl || "/images/course-metodologia.jpg",
        status: "DRAFT",
        modules: {
          create: {
            title: "Módulo 1 — Introdução e Fundamentos",
            description: "Apresentação do programa e conceitos essenciais.",
            position: 1,
            lessons: {
              create: {
                title: "Aula 1 — Boas-vindas e panorama do curso",
                summary: "Objetivos, metodologia e cronograma de estudos.",
                contentMarkdown:
                  "Bem-vindo(a)! Nesta aula inaugural apresentamos o percurso acadêmico e os critérios de certificação.",
                videoKey: `veritas-${slug}-m1-a1`,
                durationMinutes: 15,
                position: 1,
                isFreePreview: true,
              },
            },
          },
        },
      },
    });

    return NextResponse.json({ ok: true, course });
  } catch (err) {
    console.error("Create course error:", err);
    return NextResponse.json(
      { error: "Não foi possível criar o curso." },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
    }

    const parsed = patchCourseSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dados inválidos." },
        { status: 400 }
      );
    }

    const body = parsed.data;

    const course = await prisma.course.findUnique({
      where: { id: body.courseId },
      include: { instructor: true },
    });

    if (!course) {
      return NextResponse.json(
        { error: "Curso não encontrado." },
        { status: 404 }
      );
    }

    const isOwner = course.instructor.userId === user.id;
    const isAdmin = user.roles.includes("ADMIN");
    if (!isOwner && !isAdmin) {
      return NextResponse.json({ error: "Sem permissão." }, { status: 403 });
    }

    if (body.action === "SUBMIT_FOR_REVIEW") {
      const transition = resolveCurationTransition(
        course.status as CourseStatus,
        "SUBMIT_FOR_REVIEW"
      );
      if (!transition.allowed) {
        return NextResponse.json({ error: transition.reason }, { status: 400 });
      }

      const updated = await prisma.$transaction(async (tx) => {
        const up = await tx.course.update({
          where: { id: course.id },
          data: { status: transition.nextStatus },
        });

        await tx.courseReviewLog.create({
          data: {
            courseId: course.id,
            reviewerId: user.id,
            decision: "SUBMITTED",
            feedback:
              body.submissionNote ||
              "Curso submetido pelo professor para validação de qualidade da curadoria.",
          },
        });

        return up;
      });

      await sendPlatformEmail({
        userId: user.id,
        toEmail: user.email,
        eventType: "COURSE_CURATION",
        subject: `Curso enviado para curadoria: ${course.title}`,
        bodyText: `Recebemos o envio do curso "${course.title}" para avaliação da nossa equipe de curadoria acadêmica. Você será notificado assim que houver parecer.`,
      });

      return NextResponse.json({ ok: true, course: updated });
    }

    const proposedPatch: Record<string, unknown> = {
      ...(body.title !== undefined ? { title: body.title } : {}),
      ...(body.subtitle !== undefined ? { subtitle: body.subtitle } : {}),
      ...(body.description !== undefined ? { description: body.description } : {}),
      ...(body.syllabusSummary !== undefined
        ? { syllabusSummary: body.syllabusSummary }
        : {}),
      ...(body.workloadHours !== undefined
        ? { workloadHours: body.workloadHours }
        : {}),
      ...(body.priceCents !== undefined ? { priceCents: body.priceCents } : {}),
      ...(body.minQuizScore !== undefined
        ? { minQuizScore: body.minQuizScore }
        : {}),
      ...(body.allowAffiliates !== undefined
        ? { allowAffiliates: body.allowAffiliates }
        : {}),
      ...(body.certAccentColor !== undefined
        ? { certAccentColor: body.certAccentColor }
        : {}),
      ...(body.certTitleOverride !== undefined
        ? { certTitleOverride: body.certTitleOverride || null }
        : {}),
      ...(body.certDescriptionText !== undefined
        ? { certDescriptionText: body.certDescriptionText || null }
        : {}),
      ...(body.certSignatureName !== undefined
        ? { certSignatureName: body.certSignatureName || null }
        : {}),
      ...(body.certSignatureRole !== undefined
        ? { certSignatureRole: body.certSignatureRole || null }
        : {}),
    };

    // Regra de governança: alterações críticas em cursos PUBLICADOS exigem re-curadoria (exceto ADMIN)
    if (course.status === "PUBLISHED" && !isAdmin) {
      const { directUpdates, criticalUpdates, criticalSummary } =
        classifyCourseChanges(course as unknown as Record<string, unknown>, proposedPatch);

      let updated = course;
      if (Object.keys(directUpdates).length > 0) {
        updated = await prisma.course.update({
          where: { id: course.id },
          data: directUpdates,
          include: { instructor: true },
        });
      }

      if (Object.keys(criticalUpdates).length > 0) {
        const changeRequest = await prisma.courseChangeRequest.create({
          data: {
            courseId: course.id,
            requestedById: user.id,
            status: "PENDING",
            summary: criticalSummary,
            proposedDataJson: JSON.stringify(criticalUpdates),
          },
        });

        await sendPlatformEmail({
          userId: user.id,
          toEmail: user.email,
          eventType: "COURSE_CHANGE_REQUEST",
          subject: `Alteração pós-publicação enviada para curadoria: ${course.title}`,
          bodyText: `Recebemos sua solicitação de alteração crítica (${criticalSummary}) no curso publicado "${course.title}". O curso permanece ativo enquanto a curadoria analisa a atualização.`,
        });

        return NextResponse.json({
          ok: true,
          pendingReview: true,
          changeRequest,
          course: updated,
          message: `Alterações críticas (${criticalSummary}) enviadas para aprovação da curadoria. O curso segue publicado sem interrupção.`,
        });
      }

      return NextResponse.json({ ok: true, pendingReview: false, course: updated });
    }

    const updated = await prisma.course.update({
      where: { id: course.id },
      data: proposedPatch,
    });

    return NextResponse.json({ ok: true, pendingReview: false, course: updated });
  } catch (err) {
    console.error("Update course error:", err);
    return NextResponse.json(
      { error: "Erro ao atualizar curso." },
      { status: 500 }
    );
  }
}
