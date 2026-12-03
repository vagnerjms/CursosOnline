import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/auth/session";
import { CourseEditorClient } from "@/components/professor/CourseEditorClient";

export const metadata: Metadata = {
  title: "Gerenciar Curso & Certificado",
};

export const dynamic = "force-dynamic";

export default async function ProfessorCourseEditorPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireRole("INSTRUCTOR");
  const { id } = await params;

  const course = await prisma.course.findUnique({
    where: { id },
    include: {
      instructor: { include: { user: { select: { name: true } } } },
      reviewLogs: {
        include: { reviewer: { select: { name: true } } },
        orderBy: { createdAt: "desc" },
      },
      modules: {
        orderBy: { position: "asc" },
        include: {
          lessons: {
            orderBy: { position: "asc" },
            include: { resources: true },
          },
          quiz: {
            include: {
              questions: { include: { options: true } },
            },
          },
        },
      },
    },
  });

  if (!course) notFound();

  const isOwner = course.instructor.userId === user.id;
  const isAdmin = user.roles.includes("ADMIN");
  if (!isOwner && !isAdmin) {
    redirect("/professor");
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-6 flex items-center justify-between">
        <Link
          href="/professor"
          className="text-sm font-medium text-[#5A6577] hover:text-oxford"
        >
          ← Voltar ao Painel Docente
        </Link>
      </div>

      <CourseEditorClient
        course={{
          id: course.id,
          slug: course.slug,
          title: course.title,
          subtitle: course.subtitle,
          description: course.description,
          syllabusSummary: course.syllabusSummary,
          workloadHours: course.workloadHours,
          priceCents: course.priceCents,
          status: course.status,
          minQuizScore: course.minQuizScore,
          allowAffiliates: course.allowAffiliates,
          certAccentColor: course.certAccentColor,
          certTitleOverride: course.certTitleOverride || "",
          certDescriptionText: course.certDescriptionText || "",
          certSignatureName:
            course.certSignatureName ||
            `${course.instructor.academicTitle} ${course.instructor.user.name}`,
          certSignatureRole:
            course.certSignatureRole || course.instructor.headline,
        }}
        modules={course.modules.map((m) => ({
          id: m.id,
          title: m.title,
          lessons: m.lessons.map((l) => ({
            id: l.id,
            title: l.title,
            durationMinutes: l.durationMinutes,
            resourcesCount: l.resources.length,
            resources: l.resources.map((r) => ({
              id: r.id,
              title: r.title,
              fileName: r.fileName,
            })),
          })),
          quiz: m.quiz
            ? {
                id: m.quiz.id,
                title: m.quiz.title,
                passingScore: m.quiz.passingScore,
                questionsCount: m.quiz.questions.length,
                questions: m.quiz.questions.map((q) => ({
                  id: q.id,
                  prompt: q.prompt,
                })),
              }
            : null,
        }))}
        reviewLogs={course.reviewLogs.map((r) => ({
          id: r.id,
          decision: r.decision,
          feedback: r.feedback,
          reviewerName: r.reviewer?.name || "Curadoria",
          createdAt: r.createdAt.toISOString(),
        }))}
      />
    </div>
  );
}
