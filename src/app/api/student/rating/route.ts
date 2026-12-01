import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/session";

export async function POST(req: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
    }

    const body = (await req.json()) as {
      courseId: string;
      rating: number;
      comment: string;
    };

    const rating = Math.min(Math.max(Math.round(Number(body.rating)), 1), 5);
    const comment = body.comment?.trim() || "";
    if (comment.length < 8) {
      return NextResponse.json(
        { error: "Escreva um comentário com pelo menos 8 caracteres." },
        { status: 400 }
      );
    }

    const enrollment = await prisma.enrollment.findUnique({
      where: {
        studentId_courseId: {
          studentId: user.id,
          courseId: body.courseId,
        },
      },
    });

    if (!enrollment || enrollment.status === "REFUNDED") {
      return NextResponse.json(
        { error: "Apenas alunos matriculados podem avaliar o curso." },
        { status: 403 }
      );
    }

    const saved = await prisma.courseRating.upsert({
      where: {
        courseId_studentId: {
          courseId: body.courseId,
          studentId: user.id,
        },
      },
      update: { rating, comment },
      create: {
        courseId: body.courseId,
        studentId: user.id,
        rating,
        comment,
      },
    });

    return NextResponse.json({ ok: true, rating: saved });
  } catch (err) {
    console.error("Rating error:", err);
    return NextResponse.json(
      { error: "Erro ao salvar avaliação." },
      { status: 500 }
    );
  }
}
