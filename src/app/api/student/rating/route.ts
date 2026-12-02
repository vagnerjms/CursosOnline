import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/session";
import { isEnrollmentAccessible } from "@/lib/domain/constants";

const ratingSchema = z.object({
  courseId: z.string().min(1),
  rating: z.number().int().min(1).max(5),
  comment: z
    .string()
    .trim()
    .min(8, "Escreva um comentário com pelo menos 8 caracteres.")
    .max(2000),
});

export async function POST(req: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
    }

    const parsed = ratingSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Avaliação inválida." },
        { status: 400 }
      );
    }

    const { courseId, rating, comment } = parsed.data;

    const enrollment = await prisma.enrollment.findUnique({
      where: {
        studentId_courseId: {
          studentId: user.id,
          courseId,
        },
      },
    });

    if (!enrollment || !isEnrollmentAccessible(enrollment.status)) {
      return NextResponse.json(
        { error: "Apenas alunos com matrícula ativa podem avaliar o curso." },
        { status: 403 }
      );
    }

    const saved = await prisma.courseRating.upsert({
      where: {
        courseId_studentId: {
          courseId,
          studentId: user.id,
        },
      },
      update: { rating, comment },
      create: {
        courseId,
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
