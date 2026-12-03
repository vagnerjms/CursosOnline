import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/auth/session";
import { getPlatformSettings } from "@/lib/services/order";
import { formatBRL } from "@/lib/domain/constants";
import { AdminDashboardClient } from "@/components/admin/AdminDashboardClient";

const CHANGE_FIELD_LABELS: Record<string, string> = {
  priceCents: "Preço do curso",
  workloadHours: "Carga horária",
  minQuizScore: "Nota mínima",
  syllabusSummary: "Ementa resumida",
  certTitleOverride: "Título no certificado",
  certDescriptionText: "Texto do certificado",
  certSignatureName: "Assinatura",
  certSignatureRole: "Cargo na assinatura",
};

function formatChangeFieldValue(key: string, value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (key === "priceCents" && typeof value === "number") return formatBRL(value);
  if (key === "workloadHours" && typeof value === "number") return `${value}h`;
  if (key === "minQuizScore" && typeof value === "number") return `${value}%`;
  return String(value);
}

export const metadata: Metadata = {
  title: "Painel Administrativo",
};

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const user = await requireRole("ADMIN");

  const [
    settings,
    courses,
    affiliations,
    coupons,
    orders,
    paidRevenueAgg,
    platformLedgerAgg,
    emailLogs,
    enrollmentsCount,
    instructors,
    changeRequests,
  ] = await Promise.all([
    getPlatformSettings(),
    prisma.course.findMany({
      include: {
        instructor: { include: { user: { select: { name: true, email: true } } } },
        reviewLogs: { orderBy: { createdAt: "desc" }, take: 3 },
        _count: {
          select: {
            modules: true,
            orders: { where: { status: "PAID" } },
            enrollments: { where: { status: { in: ["ACTIVE", "COMPLETED"] } } },
          },
        },
        orders: {
          where: { status: "PAID" },
          select: { netAmountCents: true },
        },
      },
      orderBy: [{ createdAt: "desc" }],
    }),
    prisma.affiliation.findMany({
      include: {
        course: { select: { title: true } },
        affiliate: { include: { user: { select: { name: true, email: true } } } },
        _count: { select: { clicks: true, orders: { where: { status: "PAID" } } } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.coupon.findMany({
      include: { course: { select: { title: true } } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.order.findMany({
      include: {
        student: { select: { name: true, email: true } },
        course: { select: { title: true } },
        affiliation: { select: { trackingCode: true } },
        ledgerEntries: true,
      },
      orderBy: { createdAt: "desc" },
      take: 40,
    }),
    prisma.order.aggregate({
      where: { status: "PAID" },
      _sum: { netAmountCents: true },
    }),
    prisma.splitLedgerEntry.aggregate({
      where: {
        recipientRole: "PLATFORM",
        status: { not: "CANCELED" },
      },
      _sum: { amountCents: true },
    }),
    prisma.emailLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 30,
    }),
    prisma.enrollment.count({
      where: { status: { in: ["ACTIVE", "COMPLETED"] } },
    }),
    prisma.instructorProfile.findMany({
      include: {
        user: { select: { id: true, name: true } },
        courses: {
          include: {
            orders: {
              where: { status: "PAID" },
              select: { netAmountCents: true },
            },
            _count: {
              select: {
                enrollments: { where: { status: { in: ["ACTIVE", "COMPLETED"] } } },
              },
            },
          },
        },
      },
    }),
    prisma.courseChangeRequest.findMany({
      where: { status: "PENDING" },
      include: {
        course: {
          select: {
            id: true,
            title: true,
            priceCents: true,
            workloadHours: true,
            minQuizScore: true,
            syllabusSummary: true,
            certTitleOverride: true,
            certDescriptionText: true,
            certSignatureName: true,
            certSignatureRole: true,
          },
        },
        requestedBy: { select: { name: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const totalGrossRevenueCents = paidRevenueAgg._sum.netAmountCents ?? 0;
  const platformNetCents = platformLedgerAgg._sum.amountCents ?? 0;
  const inReviewCount =
    courses.filter((c) => c.status === "IN_REVIEW").length +
    changeRequests.length;

  // Ordenar fila de curadoria priorizando IN_REVIEW e CHANGES_REQUESTED
  const statusPriority: Record<string, number> = {
    IN_REVIEW: 0,
    CHANGES_REQUESTED: 1,
    DRAFT: 2,
    REJECTED: 3,
    PUBLISHED: 4,
    ARCHIVED: 5,
  };
  const sortedCourses = [...courses].sort(
    (a, b) => (statusPriority[a.status] ?? 9) - (statusPriority[b.status] ?? 9)
  );

  // Relatório de desempenho por professor
  const instructorReport = instructors.map((inst) => {
    const salesCents = inst.courses.reduce(
      (s, c) => s + c.orders.reduce((s2, o) => s2 + o.netAmountCents, 0),
      0
    );
    const salesCount = inst.courses.reduce((s, c) => s + c.orders.length, 0);
    const studentsCount = inst.courses.reduce(
      (s, c) => s + c._count.enrollments,
      0
    );
    return {
      id: inst.id,
      name: `${inst.academicTitle} ${inst.user.name}`,
      coursesCount: inst.courses.length,
      studentsCount,
      salesCount,
      salesCents,
    };
  });

  // Ranking cursos mais vendidos
  const topCourses = [...courses]
    .map((c) => ({
      id: c.id,
      title: c.title,
      instructorName: `${c.instructor.academicTitle} ${c.instructor.user.name}`,
      salesCount: c._count.orders,
      revenueCents: c.orders.reduce((s, o) => s + o.netAmountCents, 0),
    }))
    .sort((a, b) => b.revenueCents - a.revenueCents);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <AdminDashboardClient
        adminName={user.name}
        stats={{
          totalGrossRevenueCents,
          platformNetCents,
          inReviewCount,
          enrollmentsCount,
        }}
        settings={{
          directPlatformBps: settings.directPlatformBps,
          directInstructorBps: settings.directInstructorBps,
          affiliatePlatformBps: settings.affiliatePlatformBps,
          affiliateInstructorBps: settings.affiliateInstructorBps,
          affiliateShareBps: settings.affiliateShareBps,
          refundWindowDays: settings.refundWindowDays,
          payoutHoldDays: settings.payoutHoldDays,
          affiliateAttributionModel: settings.affiliateAttributionModel,
          affiliateCookieDays: settings.affiliateCookieDays,
        }}
        changeRequests={changeRequests.map((cr) => {
          let diffs: Array<{ label: string; from: string; to: string }> = [];
          try {
            const proposed = JSON.parse(cr.proposedDataJson) as Record<
              string,
              unknown
            >;
            const currentObj = cr.course as unknown as Record<string, unknown>;
            diffs = Object.entries(proposed).map(([key, nextVal]) => ({
              label: CHANGE_FIELD_LABELS[key] || key,
              from: formatChangeFieldValue(key, currentObj[key]),
              to: formatChangeFieldValue(key, nextVal),
            }));
          } catch {
            diffs = [];
          }
          return {
            id: cr.id,
            courseId: cr.course.id,
            courseTitle: cr.course.title,
            requestedByName: cr.requestedBy.name,
            summary: cr.summary,
            diffs,
            createdAt: cr.createdAt.toISOString(),
          };
        })}
        courses={sortedCourses.map((c) => ({
          id: c.id,
          slug: c.slug,
          title: c.title,
          area: c.area,
          status: c.status,
          workloadHours: c.workloadHours,
          priceCents: c.priceCents,
          modulesCount: c._count.modules,
          instructorName: `${c.instructor.academicTitle} ${c.instructor.user.name}`,
          directPlatformBps: c.directPlatformBps,
          directInstructorBps: c.directInstructorBps,
          affiliatePlatformBps: c.affiliatePlatformBps,
          affiliateInstructorBps: c.affiliateInstructorBps,
          affiliateShareBps: c.affiliateShareBps,
          latestFeedback: c.reviewLogs[0]?.feedback ?? null,
        }))}
        affiliations={affiliations.map((a) => ({
          id: a.id,
          status: a.status,
          trackingCode: a.trackingCode,
          courseTitle: a.course.title,
          affiliateName: a.affiliate.user.name,
          affiliateEmail: a.affiliate.user.email,
          clicksCount: a._count.clicks,
          salesCount: a._count.orders,
        }))}
        coupons={coupons.map((cp) => ({
          id: cp.id,
          code: cp.code,
          description: cp.description,
          discountType: cp.discountType,
          discountValue: cp.discountValue,
          usedCount: cp.usedCount,
          maxRedemptions: cp.maxRedemptions,
          expiresAt: cp.expiresAt ? cp.expiresAt.toISOString() : null,
          active: cp.active,
          courseTitle: cp.course?.title ?? "Todos os cursos",
        }))}
        orders={orders.map((o) => ({
          id: o.id,
          orderNumber: o.orderNumber,
          studentName: o.student.name,
          courseTitle: o.course.title,
          paymentMethod: o.paymentMethod,
          installments: o.installments,
          netAmountCents: o.netAmountCents,
          totalChargedCents: o.totalChargedCents,
          status: o.status,
          affiliateCode: o.affiliation?.trackingCode ?? null,
          createdAt: o.createdAt.toISOString(),
        }))}
        topCourses={topCourses}
        instructorReport={instructorReport}
        emailLogs={emailLogs.map((e) => ({
          id: e.id,
          toEmail: e.toEmail,
          eventType: e.eventType,
          subject: e.subject,
          bodyText: e.bodyText,
          createdAt: e.createdAt.toISOString(),
        }))}
      />
    </div>
  );
}
