import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/auth/session";
import { getPlatformSettings, releaseMaturedLedgerEntries } from "@/lib/services/order";
import { AffiliateDashboardClient } from "@/components/afiliado/AffiliateDashboardClient";

export const metadata: Metadata = {
  title: "Painel do Revendedor (Afiliado)",
};

export const dynamic = "force-dynamic";

export default async function AffiliateDashboardPage() {
  const user = await requireRole("AFFILIATE");

  const profile = await prisma.affiliateProfile.findUnique({
    where: { userId: user.id },
  });

  if (!profile) {
    redirect("/");
  }

  await releaseMaturedLedgerEntries(user.id);

  const [settings, affiliations, availableCourses, ledgerEntries, payouts] =
    await Promise.all([
      getPlatformSettings(),
      prisma.affiliation.findMany({
        where: { affiliateId: profile.id },
        include: {
          course: {
            include: {
              instructor: { include: { user: { select: { name: true } } } },
            },
          },
          _count: {
            select: {
              clicks: true,
              orders: { where: { status: "PAID" } },
            },
          },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.course.findMany({
        where: { status: "PUBLISHED", allowAffiliates: true },
        include: {
          instructor: { include: { user: { select: { name: true } } } },
        },
        orderBy: { publishedAt: "desc" },
      }),
      prisma.splitLedgerEntry.findMany({
        where: {
          recipientUserId: user.id,
          recipientRole: "AFFILIATE",
        },
        include: {
          order: {
            select: {
              orderNumber: true,
              course: { select: { title: true } },
            },
          },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.payout.findMany({
        where: { userId: user.id, recipientRole: "AFFILIATE" },
        orderBy: { createdAt: "desc" },
      }),
    ]);

  const requestedCourseIds = new Set(affiliations.map((a) => a.courseId));
  const openCourses = availableCourses.filter(
    (c) => !requestedCourseIds.has(c.id)
  );

  const availableCents = ledgerEntries
    .filter((e) => e.status === "AVAILABLE")
    .reduce((sum, e) => sum + e.amountCents, 0);

  const pendingCents = ledgerEntries
    .filter((e) => e.status === "PENDING")
    .reduce((sum, e) => sum + e.amountCents, 0);

  const totalEarnedCents = ledgerEntries
    .filter((e) => e.status !== "CANCELED")
    .reduce((sum, e) => sum + e.amountCents, 0);

  const totalClicks = affiliations.reduce((s, a) => s + a._count.clicks, 0);
  const totalSales = affiliations.reduce((s, a) => s + a._count.orders, 0);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <AffiliateDashboardClient
        affiliate={{
          name: user.name,
          code: profile.code,
          pixKey: profile.pixKey || user.email,
        }}
        stats={{
          approvedCount: affiliations.filter((a) => a.status === "APPROVED")
            .length,
          totalClicks,
          totalSales,
          availableCents,
          pendingCents,
          totalEarnedCents,
        }}
        affiliations={affiliations.map((a) => ({
          id: a.id,
          status: a.status,
          trackingCode: a.trackingCode,
          reviewNote: a.reviewNote,
          courseTitle: a.course.title,
          courseSlug: a.course.slug,
          coursePriceCents: a.course.priceCents,
          instructorLabel: `${a.course.instructor.academicTitle} ${a.course.instructor.user.name}`,
          commissionBps:
            a.customShareBps ??
            a.course.affiliateShareBps ??
            settings.affiliateShareBps,
          clicksCount: a._count.clicks,
          salesCount: a._count.orders,
        }))}
        openCourses={openCourses.map((c) => ({
          id: c.id,
          title: c.title,
          area: c.area,
          priceCents: c.priceCents,
          instructorLabel: `${c.instructor.academicTitle} ${c.instructor.user.name}`,
          commissionBps: c.affiliateShareBps ?? settings.affiliateShareBps,
        }))}
        ledger={ledgerEntries.map((l) => ({
          id: l.id,
          description: l.description,
          entryType: l.entryType,
          shareBps: l.shareBps,
          amountCents: l.amountCents,
          status: l.status,
          availableAt: l.availableAt.toISOString(),
          createdAt: l.createdAt.toISOString(),
          orderNumber: l.order.orderNumber,
          courseTitle: l.order.course.title,
        }))}
        payouts={payouts.map((p) => ({
          id: p.id,
          referenceCode: p.referenceCode,
          amountCents: p.amountCents,
          pixKeyUsed: p.pixKeyUsed,
          createdAt: p.createdAt.toISOString(),
        }))}
      />
    </div>
  );
}
