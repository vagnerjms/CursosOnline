import type { Metadata } from "next";
import Link from "next/link";
import {
  BookOpen,
  Award,
  Download,
  ArrowRight,
  ShieldCheck,
  Receipt,
} from "lucide-react";
import { prisma } from "@/lib/db";
import { requireSessionUser } from "@/lib/auth/session";
import { getPlatformSettings } from "@/lib/services/order";
import {
  ORDER_STATUS_LABELS,
  formatBRL,
  formatDateBR,
  type OrderStatus,
} from "@/lib/domain/constants";
import { Badge } from "@/components/ui/Badge";
import { StudentOrdersRefundButton } from "@/components/student/StudentOrdersRefundButton";

export const metadata: Metadata = {
  title: "Área do Aluno",
};

export const dynamic = "force-dynamic";

export default async function AlunoDashboardPage() {
  const user = await requireSessionUser();

  const [enrollments, certificates, orders, settings] = await Promise.all([
    prisma.enrollment.findMany({
      where: {
        studentId: user.id,
        status: { in: ["ACTIVE", "COMPLETED"] },
      },
      include: {
        certificate: { select: { verificationCode: true } },
        course: {
          include: {
            instructor: { include: { user: { select: { name: true } } } },
          },
        },
      },
      orderBy: { enrolledAt: "desc" },
    }),
    prisma.certificate.findMany({
      where: { studentId: user.id },
      orderBy: { issuedAt: "desc" },
    }),
    prisma.order.findMany({
      where: { studentId: user.id },
      include: {
        course: { select: { title: true, slug: true } },
        enrollment: { include: { certificate: { select: { id: true } } } },
      },
      orderBy: { createdAt: "desc" },
    }),
    getPlatformSettings(),
  ]);

  const nowMs = new Date().getTime();
  const ordersWithRefundFlag = orders.map((order) => {
    const daysSincePaid = order.paidAt
      ? (nowMs - order.paidAt.getTime()) / (1000 * 60 * 60 * 24)
      : 999;
    return {
      ...order,
      canRefund:
        order.status === "PAID" &&
        !order.enrollment?.certificate &&
        daysSincePaid <= settings.refundWindowDays,
    };
  });

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Cabeçalho */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border-warm pb-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gold-dark">
            Área do Aluno · Ambiente de Estudos
          </p>
          <h1 className="mt-1 text-3xl font-semibold">
            Olá, {user.name.split(" ")[0]}
          </h1>
          <p className="mt-1 text-sm text-[#5A6577]">
            Acompanhe seu progresso nos cursos, acesse materiais complementares
            e emita seus certificados verificáveis.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <a
            href="/api/lgpd/export"
            className="inline-flex items-center gap-1.5 rounded-md border border-border-warm bg-paper px-3.5 py-2 text-xs font-semibold text-oxford hover:border-oxford"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-gold-dark" />
            Exportar meus dados (LGPD)
          </a>
          <Link
            href="/cursos"
            className="inline-flex items-center gap-1.5 rounded-md bg-oxford px-4 py-2 text-xs font-semibold text-white hover:bg-navy"
          >
            Explorar novos cursos
          </Link>
        </div>
      </div>

      {/* Meus Cursos */}
      <section className="mt-8">
        <div className="flex items-center gap-2">
          <BookOpen className="h-5 w-5 text-gold-dark" />
          <h2 className="text-2xl font-semibold">
            Meus Cursos ({enrollments.length})
          </h2>
        </div>

        {enrollments.length === 0 ? (
          <div className="academic-card mt-5 rounded-xl p-10 text-center">
            <h3 className="font-serif text-xl font-semibold text-oxford">
              Você ainda não possui matrículas ativas
            </h3>
            <p className="mt-2 text-sm text-[#5A6577]">
              Explore nosso catálogo de cursos avaliados pela curadoria
              acadêmica para iniciar sua formação.
            </p>
            <Link
              href="/cursos"
              className="mt-5 inline-flex items-center gap-1.5 rounded-md bg-oxford px-5 py-2.5 text-sm font-semibold text-white"
            >
              Ver catálogo de cursos
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        ) : (
          <div className="mt-5 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {enrollments.map((enr) => (
              <article
                key={enr.id}
                className="academic-card flex flex-col overflow-hidden rounded-xl"
              >
                {enr.course.coverImageUrl && (
                  <img
                    src={enr.course.coverImageUrl}
                    alt={enr.course.title}
                    className="aspect-[16/9] w-full object-cover"
                  />
                )}
                <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-center justify-between gap-2">
                    <Badge
                      tone={
                        enr.status === "COMPLETED" ? "emerald" : "gold"
                      }
                    >
                      {enr.status === "COMPLETED"
                        ? "Concluído"
                        : "Em andamento"}
                    </Badge>
                    <span className="text-xs font-semibold text-oxford">
                      {enr.progressPercent}%
                    </span>
                  </div>

                  <h3 className="mt-2.5 font-serif text-xl font-semibold text-oxford">
                    {enr.course.title}
                  </h3>
                  <p className="mt-1 text-xs text-[#5A6577]">
                    {enr.course.instructor.academicTitle}{" "}
                    {enr.course.instructor.user.name} ·{" "}
                    {enr.course.workloadHours}h
                  </p>

                  {/* Barra de progresso */}
                  <div className="mt-4">
                    <div className="h-2 w-full overflow-hidden rounded-full bg-stone-warm">
                      <div
                        className="h-full rounded-full bg-oxford transition-all"
                        style={{ width: `${enr.progressPercent}%` }}
                      />
                    </div>
                  </div>

                  <div className="mt-5 flex flex-wrap items-center gap-2 pt-3 border-t border-border-warm">
                    <Link
                      href={`/aluno/cursos/${enr.course.slug}`}
                      className="flex-1 rounded-md bg-oxford px-3.5 py-2 text-center text-xs font-semibold text-white hover:bg-navy"
                    >
                      {enr.progressPercent > 0
                        ? "Continuar aulas"
                        : "Iniciar curso"}
                    </Link>
                    {enr.certificate && (
                      <Link
                        href={`/certificados/${enr.certificate.verificationCode}`}
                        className="rounded-md border border-[#BBE0C8] bg-[#ECF7F0] px-3 py-2 text-xs font-semibold text-[#166534] hover:bg-[#DCFCE7]"
                      >
                        Certificado
                      </Link>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Meus Certificados */}
      <section className="mt-12">
        <div className="flex items-center gap-2">
          <Award className="h-5 w-5 text-gold-dark" />
          <h2 className="text-2xl font-semibold">
            Certificados Digitais Emitidos ({certificates.length})
          </h2>
        </div>

        {certificates.length === 0 ? (
          <div className="academic-card mt-4 rounded-xl p-6 text-sm text-[#5A6577]">
            Seu certificado é emitido automaticamente assim que você conclui
            100% das aulas e atinge a nota mínima nas avaliações do curso.
          </div>
        ) : (
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {certificates.map((cert) => (
              <div
                key={cert.id}
                className="academic-card flex flex-wrap items-center justify-between gap-4 rounded-xl p-5"
              >
                <div>
                  <span className="font-mono text-xs font-semibold text-gold-dark">
                    Código: {cert.verificationCode}
                  </span>
                  <h3 className="mt-1 font-serif text-lg font-semibold text-oxford">
                    {cert.courseTitle}
                  </h3>
                  <p className="text-xs text-[#5A6577]">
                    {cert.workloadHours}h · Emitido em{" "}
                    {formatDateBR(cert.issuedAt)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Link
                    href={`/certificados/${cert.verificationCode}`}
                    className="inline-flex items-center gap-1.5 rounded-md bg-oxford px-3.5 py-2 text-xs font-semibold text-white hover:bg-navy"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Abrir / Imprimir
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Histórico de Compras e Política de Reembolso */}
      <section className="mt-12">
        <div className="flex items-center gap-2">
          <Receipt className="h-5 w-5 text-gold-dark" />
          <h2 className="text-2xl font-semibold">Histórico de Pedidos</h2>
        </div>

        <div className="academic-card mt-4 overflow-hidden rounded-xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-ivory text-xs uppercase tracking-wider text-[#5A6577]">
                <tr>
                  <th className="px-5 py-3">Pedido</th>
                  <th className="px-5 py-3">Curso</th>
                  <th className="px-5 py-3">Pagamento</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Valor / Garantia</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-warm">
                {ordersWithRefundFlag.map((order) => (
                    <tr key={order.id}>
                      <td className="px-5 py-3">
                        <p className="font-mono text-xs font-semibold text-oxford">
                          {order.orderNumber}
                        </p>
                        <p className="text-[11px] text-[#5A6577]">
                          {formatDateBR(order.createdAt)}
                        </p>
                      </td>
                      <td className="px-5 py-3 text-xs font-medium text-oxford">
                        {order.course.title}
                      </td>
                      <td className="px-5 py-3 text-xs text-[#5A6577]">
                        {order.paymentMethod}
                        {order.installments > 1
                          ? ` (${order.installments}x)`
                          : ""}
                      </td>
                      <td className="px-5 py-3">
                        <Badge
                          tone={
                            order.status === "PAID"
                              ? "emerald"
                              : order.status === "REFUNDED" ||
                                order.status === "CHARGEBACK"
                              ? "rose"
                              : "amber"
                          }
                        >
                          {ORDER_STATUS_LABELS[order.status as OrderStatus] ||
                            order.status}
                        </Badge>
                      </td>
                      <td className="px-5 py-3 text-right">
                        <p className="font-semibold text-oxford">
                          {formatBRL(
                            order.totalChargedCents && order.totalChargedCents > 0
                              ? order.totalChargedCents
                              : order.netAmountCents
                          )}
                        </p>
                        {order.canRefund && (
                          <StudentOrdersRefundButton
                            orderId={order.id}
                            refundWindowDays={settings.refundWindowDays}
                          />
                        )}
                      </td>
                    </tr>
                  ))}
                {orders.length === 0 && (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-5 py-6 text-center text-sm text-[#5A6577]"
                    >
                      Nenhum pedido registrado.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}
