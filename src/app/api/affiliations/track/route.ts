import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getPlatformSettings } from "@/lib/services/order";
import { resolveAffiliateAttribution } from "@/lib/services/split";
import type { AffiliateAttributionModel } from "@/lib/domain/constants";

export const AFFILIATE_COOKIE_NAME = "veritas_aff_ref";

const trackSchema = z.object({
  courseId: z.string().min(1),
  trackingCode: z.string().trim().min(2).max(80),
});

export function parseAffiliateCookie(raw: string | undefined): Record<string, string> {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, string>;
    }
    return {};
  } catch {
    return {};
  }
}

export async function POST(req: Request) {
  try {
    const parsed = trackSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Parâmetros inválidos." }, { status: 400 });
    }

    const { courseId, trackingCode } = parsed.data;
    const [affiliation, settings] = await Promise.all([
      prisma.affiliation.findUnique({
        where: { trackingCode },
        include: { course: { select: { id: true, allowAffiliates: true, status: true } } },
      }),
      getPlatformSettings(),
    ]);

    if (
      !affiliation ||
      affiliation.status !== "APPROVED" ||
      affiliation.courseId !== courseId ||
      !affiliation.course.allowAffiliates ||
      affiliation.course.status !== "PUBLISHED"
    ) {
      return NextResponse.json({ ok: false, ignored: true });
    }

    // Registra clique real originado no navegador (evita bots/prefetch de SSR)
    await prisma.affiliateClick.create({
      data: {
        affiliationId: affiliation.id,
        referer: req.headers.get("referer")?.slice(0, 500) ?? null,
        userAgent: req.headers.get("user-agent")?.slice(0, 300) ?? null,
      },
    });

    const cookieStore = await cookies();
    const currentMap = parseAffiliateCookie(
      cookieStore.get(AFFILIATE_COOKIE_NAME)?.value
    );
    const model =
      (settings.affiliateAttributionModel as AffiliateAttributionModel) ||
      "LAST_CLICK";
    const winnerCode = resolveAffiliateAttribution({
      existingCode: currentMap[courseId],
      incomingCode: affiliation.trackingCode,
      model,
    });

    const nextMap = { ...currentMap, [courseId]: winnerCode };
    const maxAgeSeconds = Math.max(1, settings.affiliateCookieDays) * 24 * 60 * 60;

    cookieStore.set(AFFILIATE_COOKIE_NAME, JSON.stringify(nextMap), {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: maxAgeSeconds,
    });

    return NextResponse.json({
      ok: true,
      attributedCode: winnerCode,
      model,
      cookieDays: settings.affiliateCookieDays,
    });
  } catch (err) {
    console.error("Affiliate track error:", err);
    return NextResponse.json(
      { error: "Erro ao registrar indicação." },
      { status: 500 }
    );
  }
}
