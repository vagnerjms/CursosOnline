import { NextResponse } from "next/server";
import crypto from "crypto";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/session";
import { slugify } from "@/lib/domain/constants";

const requestAffiliationSchema = z.object({
  courseId: z.string().min(1, "Curso não informado."),
  requestNote: z.string().trim().max(1000).optional(),
});

export async function POST(req: Request) {
  try {
    const user = await getSessionUser();
    if (!user || !user.affiliateProfileId) {
      return NextResponse.json(
        { error: "Apenas revendedores cadastrados podem solicitar afiliação." },
        { status: 403 }
      );
    }

    const parsed = requestAffiliationSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dados inválidos." },
        { status: 400 }
      );
    }

    const body = parsed.data;

    const course = await prisma.course.findUnique({
      where: { id: body.courseId },
    });
    if (!course || course.status !== "PUBLISHED" || !course.allowAffiliates) {
      return NextResponse.json(
        { error: "Este curso não está aberto para afiliação." },
        { status: 400 }
      );
    }

    const existing = await prisma.affiliation.findUnique({
      where: {
        affiliateId_courseId: {
          affiliateId: user.affiliateProfileId,
          courseId: course.id,
        },
      },
    });
    if (existing) {
      return NextResponse.json(
        { error: "Você já possui uma solicitação ou afiliação para este curso." },
        { status: 409 }
      );
    }

    const prefix = (user.affiliateCode || "REV").split("-")[0].slice(0, 8);
    const courseTag = slugify(course.title).toUpperCase().slice(0, 6);
    const rand = crypto.randomBytes(2).toString("hex").toUpperCase();
    const trackingCode = `${prefix}-${courseTag}-${rand}`;

    const affiliation = await prisma.affiliation.create({
      data: {
        affiliateId: user.affiliateProfileId,
        courseId: course.id,
        status: "PENDING",
        trackingCode,
        requestNote:
          body.requestNote ||
          "Solicitação de afiliação para divulgação em meus canais.",
      },
    });

    return NextResponse.json({ ok: true, affiliation });
  } catch (err) {
    console.error("Affiliation request error:", err);
    return NextResponse.json(
      { error: "Falha ao solicitar afiliação." },
      { status: 500 }
    );
  }
}
