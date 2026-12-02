import crypto from "crypto";
import QRCode from "qrcode";
import { prisma } from "@/lib/db";
import { isEnrollmentAccessible } from "@/lib/domain/constants";
import { sendPlatformEmail } from "@/lib/providers/email";

export interface CertificateEligibilityInput {
  totalLessons: number;
  completedLessons: number;
  requiredQuizzes: Array<{
    quizId: string;
    title: string;
    passingScore: number;
    bestScore: number | null;
  }>;
}

export interface CertificateEligibilityResult {
  eligible: boolean;
  progressPercent: number;
  missingLessons: number;
  failedQuizzes: Array<{
    quizId: string;
    title: string;
    passingScore: number;
    bestScore: number | null;
  }>;
}

export function evaluateCertificateEligibility(
  input: CertificateEligibilityInput
): CertificateEligibilityResult {
  const progressPercent =
    input.totalLessons === 0
      ? 0
      : Math.round((input.completedLessons / input.totalLessons) * 100);
  const missingLessons = Math.max(input.totalLessons - input.completedLessons, 0);

  const failedQuizzes = input.requiredQuizzes.filter(
    (q) => q.bestScore === null || q.bestScore < q.passingScore
  );

  const eligible =
    input.totalLessons > 0 &&
    missingLessons === 0 &&
    failedQuizzes.length === 0;

  return {
    eligible,
    progressPercent,
    missingLessons,
    failedQuizzes,
  };
}

export function generateVerificationCode(year = new Date().getFullYear()): string {
  const randomPart = crypto.randomBytes(4).toString("hex").toUpperCase().slice(0, 6);
  return `VER-${year}-${randomPart}`;
}

export async function generateCertificateQrDataUrl(
  verificationUrl: string
): Promise<string> {
  return QRCode.toDataURL(verificationUrl, {
    width: 180,
    margin: 1,
    color: {
      dark: "#0F1E36",
      light: "#FFFFFF",
    },
  });
}

/**
 * Recalcula progresso da matrícula e emite certificado automaticamente
 * assim que o aluno conclui 100% das aulas e atinge a nota mínima nos quizzes.
 */
export async function syncEnrollmentProgressAndCertificate(enrollmentId: string) {
  const enrollment = await prisma.enrollment.findUnique({
    where: { id: enrollmentId },
    include: {
      student: true,
      certificate: true,
      lessonProgress: true,
      quizAttempts: true,
      course: {
        include: {
          instructor: {
            include: { user: true },
          },
          modules: {
            include: {
              lessons: true,
              quiz: true,
            },
          },
        },
      },
    },
  });

  if (!enrollment || !isEnrollmentAccessible(enrollment.status)) {
    return null;
  }

  const allLessons = enrollment.course.modules.flatMap((m) => m.lessons);
  const completedLessonIds = new Set(
    enrollment.lessonProgress.filter((lp) => lp.completed).map((lp) => lp.lessonId)
  );
  const completedCount = allLessons.filter((l) => completedLessonIds.has(l.id)).length;

  const requiredQuizzes = enrollment.course.modules
    .map((m) => m.quiz)
    .filter((q): q is NonNullable<typeof q> => Boolean(q && q.required))
    .map((quiz) => {
      const attempts = enrollment.quizAttempts.filter((a) => a.quizId === quiz.id);
      const bestScore =
        attempts.length > 0
          ? Math.max(...attempts.map((a) => a.scorePercent))
          : null;
      return {
        quizId: quiz.id,
        title: quiz.title,
        passingScore: quiz.passingScore,
        bestScore,
      };
    });

  const eligibility = evaluateCertificateEligibility({
    totalLessons: allLessons.length,
    completedLessons: completedCount,
    requiredQuizzes,
  });

  const nextStatus = eligibility.eligible ? "COMPLETED" : "ACTIVE";
  const completedAt = eligibility.eligible
    ? enrollment.completedAt ?? new Date()
    : null;

  await prisma.enrollment.update({
    where: { id: enrollment.id },
    data: {
      progressPercent: eligibility.progressPercent,
      status: nextStatus,
      completedAt,
    },
  });

  let certificate = enrollment.certificate;

  if (eligibility.eligible && !certificate) {
    const code = generateVerificationCode();
    const instructorFullName = `${enrollment.course.instructor.academicTitle} ${enrollment.course.instructor.user.name}`.trim();

    certificate = await prisma.certificate.create({
      data: {
        enrollmentId: enrollment.id,
        studentId: enrollment.studentId,
        courseId: enrollment.courseId,
        verificationCode: code,
        studentName: enrollment.student.name,
        courseTitle: enrollment.course.certTitleOverride || enrollment.course.title,
        workloadHours: enrollment.course.workloadHours,
        instructorName: enrollment.course.instructor.user.name,
        instructorTitle: enrollment.course.instructor.academicTitle,
        accentColor: enrollment.course.certAccentColor || "#B08942",
        customDescription: enrollment.course.certDescriptionText,
        signatureName:
          enrollment.course.certSignatureName || instructorFullName,
        signatureRole:
          enrollment.course.certSignatureRole ||
          enrollment.course.instructor.headline,
      },
    });

    await sendPlatformEmail({
      userId: enrollment.studentId,
      toEmail: enrollment.student.email,
      eventType: "CERTIFICATE_ISSUED",
      subject: `Certificado emitido: ${enrollment.course.title}`,
      bodyText: `Parabéns, ${enrollment.student.name}! Você concluiu 100% do curso "${enrollment.course.title}" com aproveitamento aprovado. Seu certificado digital já está disponível com o código de autenticidade ${code}.`,
    });
  }

  return {
    eligibility,
    certificate,
  };
}
