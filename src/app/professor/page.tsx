import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/auth/session";
import { releaseMaturedLedgerEntries } from "@/lib/services/order";
import { InstructorDashboardClient } from "@/components/professor/InstructorDashboardClient";

export const metadata: Metadata = {
  title: "Painel do Professor",
};

export const dynamic = "force-dynamic";

export default async function ProfessorDashboardPage() {
  const user = await requireRole("INSTRUCTOR");

  const profile = await prisma.instructorProfile.findUnique({
    where: { userId: user.id },
    include: {
      courses: {
        include: {
          reviewLogs: {
            orderBy: { createdAt: "desc" },
            take: 1,
          },
          _count: {
            select: {
              enrollments: { where: { status: { in: ["ACTIVE", "COMPLETED"] } } },
              modules: true,
              orders: { where: { status: "PAID" } },
            },
          },
        },
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (!profile) {
    redirect("/");
  }

  await releaseMaturedLedgerEntries(user.id);

  const [affiliations, ledgerEntries, payouts, questions] = await Promise.all([
    prisma.affiliation.findMany({
      where: { course: { instructorId: profile.id } },
      include: {
        course: { select: { id: true, title: true } },
        affiliate: {
          include: { user: { select: { name: true, email: true } } },
        },
        _count: { select: { orders: { where: { status: "PAID" } }, clicks: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.splitLedgerEntry.findMany({
      where: {
        recipientUserId: user.id,
        recipientRole: "INSTRUCTOR",
      },
      include: {
        order: {
          select: {
            orderNumber: true,
            paymentMethod: true,
            createdAt: true,
            course: { select: { title: true } },
            student: { select: { name: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.payout.findMany({
      where: { userId: user.id, recipientRole: "INSTRUCTOR" },
      orderBy: { createdAt: "desc" },
    }),
    prisma.lessonQuestion.findMany({
      where: { course: { instructorId: profile.id } },
      include: {
        student: { select: { name: true } },
        course: { select: { title: true } },
        lesson: { select: { title: true } },
        answers: {
          orderBy: { createdAt: "asc" },
          include: { author: { select: { name: true } } },
        },
      },
      orderBy: [{ resolved: "asc" }, { createdAt: "desc" }],
      take: 40,
    }),
  ]);

  const availableCents = ledgerEntries
    .filter((e) => e.status === "AVAILABLE")
    .reduce((sum, e) => sum + e.amountCents, 0);

  const pendingCents = ledgerEntries
    .filter((e) => e.status === "PENDING")
    .reduce((sum, e) => sum + e.amountCents, 0);

  const totalPaidOutCents = payouts.reduce((sum, p) => sum + p.amountCents, 0);
  const totalStudents = profile.courses.reduce(
    (sum, c) => sum + c._count.enrollments,
    0
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <InstructorDashboardClient
        instructor={{
          name: user.name,
          academicTitle: profile.academicTitle,
          slug: profile.slug,
          pixKey: profile.pixKey || user.email,
        }}
        stats={{
          coursesCount: profile.courses.length,
          studentsCount: totalStudents,
          availableCents,
          pendingCents,
          totalPaidOutCents,
        }}
        courses={profile.courses.map((c) => ({
          id: c.id,
          slug: c.slug,
          title: c.title,
          area: c.area,
          status: c.status,
          priceCents: c.priceCents,
          workloadHours: c.workloadHours,
          enrollmentsCount: c._count.enrollments,
          ordersCount: c._count.orders,
          modulesCount: c._count.modules,
          latestFeedback: c.reviewLogs[0]?.feedback ?? null,
          latestDecision: c.reviewLogs[0]?.decision ?? null,
        }))}
        affiliations={affiliations.map((a) => ({
          id: a.id,
          status: a.status,
          trackingCode: a.trackingCode,
          requestNote: a.requestNote,
          courseTitle: a.course.title,
          affiliateName: a.affiliate.user.name,
          affiliateEmail: a.affiliate.user.email,
          channels: a.affiliate.channels,
          clicksCount: a._count.clicks,
          salesCount: a._count.orders,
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
          studentName: l.order.student.name,
        }))}
        payouts={payouts.map((p) => ({
          id: p.id,
          referenceCode: p.referenceCode,
          amountCents: p.amountCents,
          status: p.status,
          pixKeyUsed: p.pixKeyUsed,
          createdAt: p.createdAt.toISOString(),
        }))}
        questions={questions.map((q) => ({
          id: q.id,
          title: q.title,
          body: q.body,
          resolved: q.resolved,
          studentName: q.student.name,
          courseTitle: q.course.title,
          lessonTitle: q.lesson.title,
          createdAt: q.createdAt.toISOString(),
          answers: q.answers.map((a) => ({
            id: a.id,
            body: a.body,
            isInstructor: a.isInstructor,
            authorName: a.author.name,
            createdAt: a.createdAt.toISOString(),
          })),
        }))}
      />
    </div>
  );
}
