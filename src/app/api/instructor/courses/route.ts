import { NextResponse } from "next/server";
import { z } from "zod";
import crypto from "crypto";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/session";
import { slugify, type CourseStatus } from "@/lib/domain/constants";
import { resolveCurationTransition } from "@/lib/services/curation";
import { sendPlatformEmail } from "@/lib/providers/email";

const createCourseSchema = z.object({
  title: z.string().min(5, "Título deve ter ao menos 5 caracteres."),
  subtitle: z.string().min(10, "Subtítulo deve ter ao menos 10 caracteres."),
  description: z.string().min(20, "Descrição muito curta."),
  syllabusSummary: z.string().min(10, "Informe a ementa resumida."),
  targetAudience: z.string().optional(),
  area: z.string().min(2),
  level: z.string().default("EXTENSAO"),
  workloadHours: z.number().int().min(1).max(600),
  priceCents: z.number().int().min(1000),
  maxInstallments: z.number().int().min(1).max(12).default(12),
  allowAffiliates: z.boolean().default(true),
  coverImageUrl: z.string().optional(),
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
        title: d.title.trim(),
        subtitle: d.subtitle.trim(),
        description: d.description.trim(),
        syllabusSummary: d.syllabusSummary.trim(),
        targetAudience: d.targetAudience?.trim() || null,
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

    const body = (await req.json()) as {
      courseId: string;
      action?: "UPDATE" | "SUBMIT_FOR_REVIEW";
      title?: string;
      subtitle?: string;
      description?: string;
      syllabusSummary?: string;
      workloadHours?: number;
      priceCents?: number;
      minQuizScore?: number;
      allowAffiliates?: boolean;
      certAccentColor?: string;
      certTitleOverride?: string;
      certDescriptionText?: string;
      certSignatureName?: string;
      certSignatureRole?: string;
      submissionNote?: string;
    };

    const course = await prisma.course.findUnique({
      where: { id: body.courseId },
      include: { instructor: true },
    });

    if (!course) {
      return NextResponse.json({ error: "Curso não encontrado." }, { status: 404 });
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

      const updated = await prisma.course.update({
        where: { id: course.id },
        data: { status: transition.nextStatus },
      });

      await prisma.courseReviewLog.create({
        data: {
          courseId: course.id,
          reviewerId: user.id,
          decision: "SUBMITTED",
          feedback:
            body.submissionNote?.trim() ||
            "Curso submetido pelo professor para validação de qualidade da curadoria.",
        },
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

    const updated = await prisma.course.update({
      where: { id: course.id },
      data: {
        ...(body.title ? { title: body.title.trim() } : {}),
        ...(body.subtitle ? { subtitle: body.subtitle.trim() } : {}),
        ...(body.description ? { description: body.description.trim() } : {}),
        ...(body.syllabusSummary
          ? { syllabusSummary: body.syllabusSummary.trim() }
          : {}),
        ...(typeof body.workloadHours === "number"
          ? { workloadHours: body.workloadHours }
          : {}),
        ...(typeof body.priceCents === "number"
          ? { priceCents: body.priceCents }
          : {}),
        ...(typeof body.minQuizScore === "number"
          ? { minQuizScore: Math.min(Math.max(body.minQuizScore, 0), 100) }
          : {}),
        ...(typeof body.allowAffiliates === "boolean"
          ? { allowAffiliates: body.allowAffiliates }
          : {}),
        ...(body.certAccentColor !== undefined
          ? { certAccentColor: body.certAccentColor }
          : {}),
        ...(body.certTitleOverride !== undefined
          ? { certTitleOverride: body.certTitleOverride.trim() || null }
          : {}),
        ...(body.certDescriptionText !== undefined
          ? { certDescriptionText: body.certDescriptionText.trim() || null }
          : {}),
        ...(body.certSignatureName !== undefined
          ? { certSignatureName: body.certSignatureName.trim() || null }
          : {}),
        ...(body.certSignatureRole !== undefined
          ? { certSignatureRole: body.certSignatureRole.trim() || null }
          : {}),
      },
    });

    return NextResponse.json({ ok: true, course: updated });
  } catch (err) {
    console.error("Update course error:", err);
    return NextResponse.json(
      { error: "Erro ao atualizar curso." },
      { status: 500 }
    );
  }
}
