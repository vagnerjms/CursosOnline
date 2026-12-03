import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/session";
import {
  calculateInstallmentOptions,
  resolveAffiliateAttribution,
} from "@/lib/services/split";
import { getPlatformSettings } from "@/lib/services/order";
import {
  isEnrollmentAccessible,
  type AffiliateAttributionModel,
} from "@/lib/domain/constants";
import {
  AFFILIATE_COOKIE_NAME,
  parseAffiliateCookie,
} from "@/app/api/affiliations/track/route";
import { CheckoutClient } from "@/components/checkout/CheckoutClient";

export const metadata: Metadata = {
  title: "Checkout Seguro",
};

export const dynamic = "force-dynamic";

export default async function CheckoutPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ ref?: string }>;
}) {
  const { slug } = await params;
  const { ref } = await searchParams;

  const user = await getSessionUser();
  if (!user) {
    const nextPath = ref
      ? `/checkout/${slug}?ref=${encodeURIComponent(ref)}`
      : `/checkout/${slug}`;
    redirect(`/entrar?next=${encodeURIComponent(nextPath)}`);
  }

  const [course, settings, cookieStore] = await Promise.all([
    prisma.course.findUnique({
      where: { slug },
      include: {
        instructor: {
          include: { user: { select: { name: true } } },
        },
      },
    }),
    getPlatformSettings(),
    cookies(),
  ]);

  if (!course || course.status !== "PUBLISHED") {
    notFound();
  }

  const existingEnrollment = await prisma.enrollment.findUnique({
    where: {
      studentId_courseId: {
        studentId: user.id,
        courseId: course.id,
      },
    },
  });

  if (existingEnrollment && isEnrollmentAccessible(existingEnrollment.status)) {
    redirect(`/aluno/cursos/${course.slug}`);
  }

  // Combina cookie persistente com query param ?ref= respeitando a política (FIRST_CLICK | LAST_CLICK)
  const cookieMap = parseAffiliateCookie(
    cookieStore.get(AFFILIATE_COOKIE_NAME)?.value
  );
  const cookieRef = cookieMap[course.id] ?? null;
  const effectiveRef = ref
    ? resolveAffiliateAttribution({
        existingCode: cookieRef,
        incomingCode: ref.trim(),
        model:
          (settings.affiliateAttributionModel as AffiliateAttributionModel) ||
          "LAST_CLICK",
      })
    : cookieRef;

  let validRef: { code: string; affiliateName: string } | null = null;
  if (effectiveRef && course.allowAffiliates) {
    const aff = await prisma.affiliation.findUnique({
      where: { trackingCode: effectiveRef.trim() },
      include: { affiliate: { include: { user: { select: { name: true } } } } },
    });
    if (
      aff &&
      aff.status === "APPROVED" &&
      aff.courseId === course.id &&
      aff.affiliate.userId !== user.id
    ) {
      validRef = {
        code: aff.trackingCode,
        affiliateName: aff.affiliate.user.name,
      };
    }
  }

  const initialInstallments = calculateInstallmentOptions(
    course.priceCents,
    course.maxInstallments
  );

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-2 border-b border-border-warm pb-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gold-dark">
            Matrícula & Pagamento com Split Automático
          </p>
          <h1 className="mt-1 text-3xl font-semibold">Finalizar matrícula</h1>
        </div>
        <Link
          href={`/cursos/${course.slug}`}
          className="text-sm font-medium text-[#5A6577] hover:text-oxford"
        >
          ← Voltar ao programa do curso
        </Link>
      </div>

      <CheckoutClient
        course={{
          id: course.id,
          slug: course.slug,
          title: course.title,
          area: course.area,
          workloadHours: course.workloadHours,
          priceCents: course.priceCents,
          maxInstallments: course.maxInstallments,
          coverImageUrl: course.coverImageUrl,
          instructorLabel: `${course.instructor.academicTitle} ${course.instructor.user.name}`,
        }}
        student={{ name: user.name, email: user.email }}
        initialInstallments={initialInstallments}
        validAffiliate={validRef}
        refundWindowDays={settings.refundWindowDays}
      />
    </div>
  );
}
