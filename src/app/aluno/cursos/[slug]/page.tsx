import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireSessionUser } from "@/lib/auth/session";
import { isEnrollmentAccessible } from "@/lib/domain/constants";
import { getVideoProvider } from "@/lib/providers/video";
import { ClassroomClient } from "@/components/player/ClassroomClient";

export const metadata: Metadata = {
  title: "Sala de Aula",
};

export const dynamic = "force-dynamic";

export default async function ClassroomPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const user = await requireSessionUser();
  const { slug } = await params;

  const course = await prisma.course.findUnique({
    where: { slug },
    include: {
      instructor: { include: { user: { select: { name: true } } } },
      modules: {
        orderBy: { position: "asc" },
        include: {
          lessons: {
            orderBy: { position: "asc" },
            include: { resources: true },
          },
          quiz: {
            include: {
              questions: {
                orderBy: { position: "asc" },
                include: {
                  options: {
                    orderBy: { position: "asc" },
                    select: { id: true, label: true, position: true },
                  },
                },
              },
            },
          },
        },
      },
    },
  });

  if (!course) notFound();

  const enrollment = await prisma.enrollment.findUnique({
    where: {
      studentId_courseId: {
        studentId: user.id,
        courseId: course.id,
      },
    },
    include: {
      lessonProgress: true,
      quizAttempts: { orderBy: { createdAt: "desc" } },
      certificate: true,
    },
  });

  if (!enrollment || !isEnrollmentAccessible(enrollment.status)) {
    redirect(`/cursos/${course.slug}`);
  }

  const existingRating = await prisma.courseRating.findUnique({
    where: {
      courseId_studentId: {
        courseId: course.id,
        studentId: user.id,
      },
    },
  });

  const videoProvider = getVideoProvider();

  const modulesData = course.modules.map((m) => ({
    id: m.id,
    title: m.title,
    description: m.description,
    lessons: m.lessons.map((l) => {
      const session = videoProvider.createPlaybackSession({
        userId: user.id,
        lessonId: l.id,
        videoKey: l.videoKey,
      });
      return {
        id: l.id,
        title: l.title,
        summary: l.summary,
        contentMarkdown: l.contentMarkdown,
        durationMinutes: l.durationMinutes,
        streamUrl: session.streamUrl,
        protectionMode: session.protectionMode,
        resources: l.resources.map((r) => ({
          id: r.id,
          title: r.title,
          fileName: r.fileName,
          fileSize: r.fileSize,
        })),
      };
    }),
    quiz: m.quiz
      ? {
          id: m.quiz.id,
          title: m.quiz.title,
          description: m.quiz.description,
          passingScore: m.quiz.passingScore,
          required: m.quiz.required,
          questions: m.quiz.questions.map((q) => ({
            id: q.id,
            prompt: q.prompt,
            options: q.options.map((o) => ({ id: o.id, label: o.label })),
          })),
        }
      : null,
  }));

  const completedLessonIds = enrollment.lessonProgress
    .filter((lp) => lp.completed)
    .map((lp) => lp.lessonId);

  const bestQuizScores: Record<string, number> = {};
  for (const att of enrollment.quizAttempts) {
    if (
      bestQuizScores[att.quizId] === undefined ||
      att.scorePercent > bestQuizScores[att.quizId]
    ) {
      bestQuizScores[att.quizId] = att.scorePercent;
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/aluno"
          className="text-xs font-semibold uppercase tracking-wider text-[#5A6577] hover:text-oxford"
        >
          ← Voltar para Área do Aluno
        </Link>
        <span className="text-xs text-[#5A6577]">
          {course.instructor.academicTitle} {course.instructor.user.name} ·{" "}
          {course.workloadHours}h
        </span>
      </div>

      <ClassroomClient
        enrollmentId={enrollment.id}
        course={{
          id: course.id,
          slug: course.slug,
          title: course.title,
          area: course.area,
          minQuizScore: course.minQuizScore,
        }}
        student={{
          name: user.name,
          email: user.email,
        }}
        modules={modulesData}
        initialCompletedLessonIds={completedLessonIds}
        initialBestQuizScores={bestQuizScores}
        initialProgressPercent={enrollment.progressPercent}
        initialCertificateCode={enrollment.certificate?.verificationCode ?? null}
        initialRating={
          existingRating
            ? { rating: existingRating.rating, comment: existingRating.comment }
            : null
        }
      />
    </div>
  );
}
