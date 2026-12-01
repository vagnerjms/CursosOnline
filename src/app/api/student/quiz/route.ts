import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/session";
import { syncEnrollmentProgressAndCertificate } from "@/lib/services/certificate";

export async function POST(req: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
    }

    const body = (await req.json()) as {
      enrollmentId: string;
      quizId: string;
      answers: Record<string, string>; // questionId -> optionId
    };

    const enrollment = await prisma.enrollment.findUnique({
      where: { id: body.enrollmentId },
    });

    if (
      !enrollment ||
      enrollment.studentId !== user.id ||
      enrollment.status === "REFUNDED"
    ) {
      return NextResponse.json({ error: "Matrícula inválida." }, { status: 403 });
    }

    const quiz = await prisma.quiz.findUnique({
      where: { id: body.quizId },
      include: {
        questions: {
          orderBy: { position: "asc" },
          include: { options: true },
        },
      },
    });

    if (!quiz || quiz.questions.length === 0) {
      return NextResponse.json(
        { error: "Avaliação não encontrada." },
        { status: 404 }
      );
    }

    let correctCount = 0;
    const feedback = quiz.questions.map((q) => {
      const selectedOptionId = body.answers?.[q.id];
      const correctOption = q.options.find((o) => o.isCorrect);
      const isCorrect =
        Boolean(correctOption) && selectedOptionId === correctOption?.id;
      if (isCorrect) correctCount++;
      return {
        questionId: q.id,
        isCorrect,
        explanation: q.explanation,
      };
    });

    const scorePercent = Math.round(
      (correctCount / quiz.questions.length) * 100
    );
    const passed = scorePercent >= quiz.passingScore;

    const attempt = await prisma.quizAttempt.create({
      data: {
        enrollmentId: enrollment.id,
        quizId: quiz.id,
        scorePercent,
        passed,
        answersJson: JSON.stringify(body.answers || {}),
      },
    });

    const synced = await syncEnrollmentProgressAndCertificate(enrollment.id);

    return NextResponse.json({
      ok: true,
      attempt,
      scorePercent,
      passed,
      passingScore: quiz.passingScore,
      feedback,
      eligibility: synced?.eligibility ?? null,
      certificate: synced?.certificate ?? null,
    });
  } catch (err) {
    console.error("Quiz submission error:", err);
    return NextResponse.json(
      { error: "Erro ao corrigir avaliação." },
      { status: 500 }
    );
  }
}
