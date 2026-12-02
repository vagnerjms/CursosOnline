import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/session";
import { getVideoProvider } from "@/lib/providers/video";
import { isEnrollmentAccessible } from "@/lib/domain/constants";

function maskCpf(cpf: string | null): string | null {
  if (!cpf) return null;
  const digits = cpf.replace(/\D/g, "");
  if (digits.length !== 11) return null;
  return `***.${digits.slice(3, 6)}.${digits.slice(6, 9)}-**`;
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const lessonId = searchParams.get("lessonId");
  const token = searchParams.get("token");

  if (!lessonId || !token) {
    return NextResponse.json(
      { error: "Parâmetros de reprodução ausentes." },
      { status: 400 }
    );
  }

  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  const provider = getVideoProvider();
  const verification = provider.verifyPlaybackToken(token, lessonId);
  if (!verification.valid || verification.userId !== user.id) {
    return NextResponse.json(
      { error: "Token de reprodução expirado ou inválido." },
      { status: 403 }
    );
  }

  const lesson = await prisma.lesson.findUnique({
    where: { id: lessonId },
    include: {
      module: {
        include: {
          course: {
            select: {
              id: true,
              title: true,
              instructor: { select: { userId: true } },
            },
          },
        },
      },
    },
  });

  if (!lesson) {
    return NextResponse.json(
      { error: "Aula não encontrada." },
      { status: 404 }
    );
  }

  const isCourseOwner = lesson.module.course.instructor.userId === user.id;
  const isPrivileged = user.roles.includes("ADMIN") || isCourseOwner;

  if (!isPrivileged) {
    const enrollment = await prisma.enrollment.findUnique({
      where: {
        studentId_courseId: {
          studentId: user.id,
          courseId: lesson.module.course.id,
        },
      },
    });
    if (!enrollment || !isEnrollmentAccessible(enrollment.status)) {
      return NextResponse.json(
        { error: "Matrícula ativa necessária para reproduzir esta aula." },
        { status: 403 }
      );
    }
  }

  const maskedCpf = maskCpf(user.cpf);
  const watermarkText = maskedCpf
    ? `${user.name} · ${user.email} · CPF ${maskedCpf}`
    : `${user.name} · ${user.email}`;

  return NextResponse.json(
    {
      authorized: true,
      provider: provider.name,
      videoKey: verification.videoKey,
      lessonTitle: lesson.title,
      courseTitle: lesson.module.course.title,
      durationSeconds: lesson.durationMinutes * 60,
      protection: {
        downloadDisabled: true,
        watermarkText,
        tokenValidatedAt: new Date().toISOString(),
      },
    },
    {
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate, private",
        "X-Content-Type-Options": "nosniff",
      },
    }
  );
}
