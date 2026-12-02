import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/session";

const pctField = z.number().finite().min(0).max(100);

const splitsSchema = z.object({
  scope: z.enum(["GLOBAL", "COURSE"]),
  courseId: z.string().min(1).optional(),
  resetToGlobal: z.boolean().optional(),
  directPlatformPct: pctField.optional(),
  directInstructorPct: pctField.optional(),
  affiliatePlatformPct: pctField.optional(),
  affiliateInstructorPct: pctField.optional(),
  affiliateSharePct: pctField.optional(),
  refundWindowDays: z.number().int().min(7).max(90).optional(),
  payoutHoldDays: z.number().int().min(0).max(90).optional(),
  affiliateAttributionModel: z.enum(["FIRST_CLICK", "LAST_CLICK"]).optional(),
  affiliateCookieDays: z.number().int().min(1).max(365).optional(),
});

export async function POST(req: Request) {
  try {
    const user = await getSessionUser();
    if (!user || !user.roles.includes("ADMIN")) {
      return NextResponse.json(
        { error: "Acesso restrito à administração." },
        { status: 403 }
      );
    }

    const parsed = splitsSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Parâmetros inválidos." },
        { status: 400 }
      );
    }

    const body = parsed.data;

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

    if (
      body.directPlatformPct === undefined ||
      body.directInstructorPct === undefined ||
      body.affiliatePlatformPct === undefined ||
      body.affiliateInstructorPct === undefined ||
      body.affiliateSharePct === undefined
    ) {
      return NextResponse.json(
        { error: "Informe todos os percentuais de split." },
        { status: 400 }
      );
    }

    const dp = Math.round(body.directPlatformPct * 100);
    const di = Math.round(body.directInstructorPct * 100);
    const ap = Math.round(body.affiliatePlatformPct * 100);
    const ai = Math.round(body.affiliateInstructorPct * 100);
    const as = Math.round(body.affiliateSharePct * 100);

    if (dp < 0 || di < 0 || dp + di !== 10000) {
      return NextResponse.json(
        {
          error:
            "Split direto deve somar exatamente 100% com valores não-negativos (Plataforma + Professor).",
        },
        { status: 400 }
      );
    }

    if (ap < 0 || ai < 0 || as < 0 || ap + ai + as !== 10000) {
      return NextResponse.json(
        {
          error:
            "Split com afiliado deve somar exatamente 100% com valores não-negativos (Plataforma + Professor + Revendedor).",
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
          ...(body.refundWindowDays !== undefined
            ? { refundWindowDays: body.refundWindowDays }
            : {}),
          ...(body.payoutHoldDays !== undefined
            ? { payoutHoldDays: body.payoutHoldDays }
            : {}),
          ...(body.affiliateAttributionModel !== undefined
            ? { affiliateAttributionModel: body.affiliateAttributionModel }
            : {}),
          ...(body.affiliateCookieDays !== undefined
            ? { affiliateCookieDays: body.affiliateCookieDays }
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
          payoutHoldDays: body.payoutHoldDays ?? 14,
          affiliateAttributionModel:
            body.affiliateAttributionModel ?? "LAST_CLICK",
          affiliateCookieDays: body.affiliateCookieDays ?? 30,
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
