import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/session";

export async function POST(req: Request) {
  try {
    const user = await getSessionUser();
    if (!user || !user.roles.includes("ADMIN")) {
      return NextResponse.json(
        { error: "Acesso restrito à administração." },
        { status: 403 }
      );
    }

    const body = (await req.json()) as {
      scope: "GLOBAL" | "COURSE";
      courseId?: string;
      directPlatformPct: number;
      directInstructorPct: number;
      affiliatePlatformPct: number;
      affiliateInstructorPct: number;
      affiliateSharePct: number;
      refundWindowDays?: number;
      resetToGlobal?: boolean;
    };

    if (body.scope === "COURSE" && body.courseId && body.resetToGlobal) {
      await prisma.course.update({
        where: { id: body.courseId },
        data: {
          directPlatformBps: null,
          directInstructorBps: null,
          affiliatePlatformBps: null,
          affiliateInstructorBps: null,
          affiliateShareBps: null,
        },
      });
      return NextResponse.json({ ok: true });
    }

    const dp = Math.round(body.directPlatformPct * 100);
    const di = Math.round(body.directInstructorPct * 100);
    const ap = Math.round(body.affiliatePlatformPct * 100);
    const ai = Math.round(body.affiliateInstructorPct * 100);
    const as = Math.round(body.affiliateSharePct * 100);

    if (dp + di !== 10000) {
      return NextResponse.json(
        { error: "Split direto deve somar exatamente 100% (Plataforma + Professor)." },
        { status: 400 }
      );
    }

    if (ap + ai + as !== 10000) {
      return NextResponse.json(
        {
          error:
            "Split com afiliado deve somar exatamente 100% (Plataforma + Professor + Revendedor).",
        },
        { status: 400 }
      );
    }

    if (body.scope === "GLOBAL") {
      await prisma.platformSettings.upsert({
        where: { id: "default" },
        update: {
          directPlatformBps: dp,
          directInstructorBps: di,
          affiliatePlatformBps: ap,
          affiliateInstructorBps: ai,
          affiliateShareBps: as,
          ...(typeof body.refundWindowDays === "number"
            ? { refundWindowDays: body.refundWindowDays }
            : {}),
        },
        create: {
          id: "default",
          directPlatformBps: dp,
          directInstructorBps: di,
          affiliatePlatformBps: ap,
          affiliateInstructorBps: ai,
          affiliateShareBps: as,
          refundWindowDays: body.refundWindowDays ?? 7,
        },
      });
      return NextResponse.json({ ok: true });
    }

    if (body.scope === "COURSE" && body.courseId) {
      await prisma.course.update({
        where: { id: body.courseId },
        data: {
          directPlatformBps: dp,
          directInstructorBps: di,
          affiliatePlatformBps: ap,
          affiliateInstructorBps: ai,
          affiliateShareBps: as,
        },
      });
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Parâmetros inválidos." }, { status: 400 });
  } catch (err) {
    console.error("Split update error:", err);
    return NextResponse.json(
      { error: "Falha ao salvar percentuais de split." },
      { status: 500 }
    );
  }
}
