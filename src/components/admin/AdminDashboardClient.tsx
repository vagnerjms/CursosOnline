"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ShieldCheck,
  TrendingUp,
  Wallet,
  Users,
  CheckCircle2,
  AlertCircle,
  XCircle,
  Tag,
  Mail,
  RotateCcw,
  Search,
} from "lucide-react";
import {
  AFFILIATION_STATUS_META,
  COURSE_STATUS_META,
  ORDER_STATUS_LABELS,
  formatBps,
  formatBRL,
  formatDateBR,
  type AffiliationStatus,
  type CourseStatus,
  type OrderStatus,
} from "@/lib/domain/constants";
import { Badge } from "@/components/ui/Badge";

interface AdminProps {
  adminName: string;
  stats: {
    totalGrossRevenueCents: number;
    platformNetCents: number;
    inReviewCount: number;
    enrollmentsCount: number;
  };
  settings: {
    directPlatformBps: number;
    directInstructorBps: number;
    affiliatePlatformBps: number;
    affiliateInstructorBps: number;
    affiliateShareBps: number;
    refundWindowDays: number;
    payoutHoldDays: number;
    affiliateAttributionModel: string;
    affiliateCookieDays: number;
  };
  changeRequests: Array<{
    id: string;
    courseId: string;
    courseTitle: string;
    requestedByName: string;
    summary: string;
    diffs: Array<{ label: string; from: string; to: string }>;
    createdAt: string;
  }>;
  courses: Array<{
    id: string;
    slug: string;
    title: string;
    area: string;
    status: string;
    workloadHours: number;
    priceCents: number;
    modulesCount: number;
    instructorName: string;
    directPlatformBps: number | null;
    directInstructorBps: number | null;
    affiliatePlatformBps: number | null;
    affiliateInstructorBps: number | null;
    affiliateShareBps: number | null;
    latestFeedback: string | null;
  }>;
  affiliations: Array<{
    id: string;
    status: string;
    trackingCode: string;
    courseTitle: string;
    affiliateName: string;
    affiliateEmail: string;
    clicksCount: number;
    salesCount: number;
  }>;
  coupons: Array<{
    id: string;
    code: string;
    description: string | null;
    discountType: string;
    discountValue: number;
    usedCount: number;
    maxRedemptions: number | null;
    expiresAt: string | null;
    active: boolean;
    courseTitle: string;
  }>;
  orders: Array<{
    id: string;
    orderNumber: string;
    studentName: string;
    courseTitle: string;
    paymentMethod: string;
    installments: number;
    netAmountCents: number;
    totalChargedCents?: number;
    status: string;
    affiliateCode: string | null;
    createdAt: string;
  }>;
  topCourses: Array<{
    id: string;
    title: string;
    instructorName: string;
    salesCount: number;
    revenueCents: number;
  }>;
  instructorReport: Array<{
    id: string;
    name: string;
    coursesCount: number;
    studentsCount: number;
    salesCount: number;
    salesCents: number;
  }>;
  emailLogs: Array<{
    id: string;
    toEmail: string;
    eventType: string;
    subject: string;
    bodyText: string;
    createdAt: string;
  }>;
}

export function AdminDashboardClient({
  adminName,
  stats,
  settings,
  changeRequests,
  courses,
  affiliations,
  coupons,
  orders,
  topCourses,
  instructorReport,
  emailLogs,
}: AdminProps) {
  const router = useRouter();
  const [tab, setTab] = useState<
    "CURATION" | "SPLITS" | "AFFILIATES" | "COUPONS" | "REPORTS" | "EMAILS"
  >("CURATION");
  const [banner, setBanner] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Feedback por curso na curadoria, parecer de alterações e nota de afiliação
  const [feedbackMap, setFeedbackMap] = useState<Record<string, string>>({});
  const [changeNoteMap, setChangeNoteMap] = useState<Record<string, string>>({});
  const [affNoteMap, setAffNoteMap] = useState<Record<string, string>>({});

  // Filtros operacionais (Curadoria & Pedidos)
  const [curationSearch, setCurationSearch] = useState("");
  const [curationStatusFilter, setCurationStatusFilter] = useState("ALL");
  const [orderSearch, setOrderSearch] = useState("");
  const [orderStatusFilter, setOrderStatusFilter] = useState("ALL");

  const filteredCourses = courses.filter((c) => {
    if (curationStatusFilter !== "ALL" && c.status !== curationStatusFilter) {
      return false;
    }
    const q = curationSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      c.title.toLowerCase().includes(q) ||
      c.instructorName.toLowerCase().includes(q) ||
      c.area.toLowerCase().includes(q)
    );
  });

  const filteredOrders = orders.filter((o) => {
    if (orderStatusFilter !== "ALL" && o.status !== orderStatusFilter) {
      return false;
    }
    const q = orderSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      o.orderNumber.toLowerCase().includes(q) ||
      o.studentName.toLowerCase().includes(q) ||
      o.courseTitle.toLowerCase().includes(q) ||
      (o.affiliateCode || "").toLowerCase().includes(q)
    );
  });

  // Split Global
  const [dp, setDp] = useState(settings.directPlatformBps / 100);
  const [di, setDi] = useState(settings.directInstructorBps / 100);
  const [ap, setAp] = useState(settings.affiliatePlatformBps / 100);
  const [ai, setAi] = useState(settings.affiliateInstructorBps / 100);
  const [as, setAs] = useState(settings.affiliateShareBps / 100);
  const [refundDays, setRefundDays] = useState(settings.refundWindowDays);
  const [payoutHoldDays, setPayoutHoldDays] = useState(settings.payoutHoldDays);
  const [attributionModel, setAttributionModel] = useState(
    settings.affiliateAttributionModel || "LAST_CLICK"
  );
  const [cookieDays, setCookieDays] = useState(settings.affiliateCookieDays);

  // Split por Curso (inicializado e sincronizado com o curso selecionado)
  const initialCourse = courses[0];
  const [selectedCourseId, setSelectedCourseId] = useState(
    initialCourse?.id || ""
  );
  const [cdp, setCdp] = useState(
    (initialCourse?.directPlatformBps ?? settings.directPlatformBps) / 100
  );
  const [cdi, setCdi] = useState(
    (initialCourse?.directInstructorBps ?? settings.directInstructorBps) / 100
  );
  const [cap, setCap] = useState(
    (initialCourse?.affiliatePlatformBps ?? settings.affiliatePlatformBps) / 100
  );
  const [cai, setCai] = useState(
    (initialCourse?.affiliateInstructorBps ?? settings.affiliateInstructorBps) /
      100
  );
  const [cas, setCas] = useState(
    (initialCourse?.affiliateShareBps ?? settings.affiliateShareBps) / 100
  );

  function handleSelectCourseForSplit(courseId: string) {
    setSelectedCourseId(courseId);
    const target = courses.find((c) => c.id === courseId);
    setCdp((target?.directPlatformBps ?? settings.directPlatformBps) / 100);
    setCdi((target?.directInstructorBps ?? settings.directInstructorBps) / 100);
    setCap((target?.affiliatePlatformBps ?? settings.affiliatePlatformBps) / 100);
    setCai(
      (target?.affiliateInstructorBps ?? settings.affiliateInstructorBps) / 100
    );
    setCas((target?.affiliateShareBps ?? settings.affiliateShareBps) / 100);
  }

  // Novo Cupom
  const [couponCode, setCouponCode] = useState("");
  const [couponDesc, setCouponDesc] = useState("");
  const [couponType, setCouponType] = useState<"PERCENTAGE" | "FIXED_CENTS">(
    "PERCENTAGE"
  );
  const [couponVal, setCouponVal] = useState(10);
  const [couponExpires, setCouponExpires] = useState("2027-12-31");

  async function handleCuration(
    courseId: string,
    action: "APPROVE" | "REQUEST_CHANGES" | "REJECT" | "ARCHIVE"
  ) {
    const defaultFeedback: Record<string, string> = {
      APPROVE: "Curso aprovado pela curadoria acadêmica e publicado na vitrine.",
      REQUEST_CHANGES:
        "Solicitamos ajustes na ementa e inclusão de avaliação complementar.",
      REJECT:
        "Curso não aprovado nesta rodada de curadoria. Revise os critérios editoriais.",
      ARCHIVE: "Curso arquivado pela administração.",
    };
    const feedback = (feedbackMap[courseId] || "").trim() || defaultFeedback[action];

    setBusyId(courseId);
    setBanner(null);
    const res = await fetch("/api/admin/curation", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ courseId, action, feedback }),
    });
    const data = await res.json();
    setBusyId(null);
    if (!res.ok) {
      setBanner(data.error || "Erro ao registrar curadoria.");
      return;
    }
    setBanner("Decisão de curadoria registrada e professor notificado por e-mail!");
    router.refresh();
  }

  async function handleChangeRequest(
    requestId: string,
    decision: "APPROVED" | "REJECTED"
  ) {
    setBusyId(requestId);
    setBanner(null);
    const customNote = (changeNoteMap[requestId] || "").trim();
    const res = await fetch("/api/admin/change-requests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        requestId,
        decision,
        reviewNote:
          customNote ||
          (decision === "APPROVED"
            ? "Alterações críticas validadas e aplicadas ao curso publicado."
            : "Alterações críticas não aprovadas pela curadoria."),
      }),
    });
    const data = await res.json();
    setBusyId(null);
    setBanner(
      res.ok
        ? decision === "APPROVED"
          ? "Alteração pós-publicação aprovada e aplicada!"
          : "Alteração pós-publicação recusada."
        : data.error || "Erro ao analisar alteração."
    );
    if (res.ok) router.refresh();
  }

  async function saveGlobalSplit(e: React.FormEvent) {
    e.preventDefault();
    setBusyId("global-split");
    setBanner(null);
    const res = await fetch("/api/admin/splits", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        scope: "GLOBAL",
        directPlatformPct: Number(dp),
        directInstructorPct: Number(di),
        affiliatePlatformPct: Number(ap),
        affiliateInstructorPct: Number(ai),
        affiliateSharePct: Number(as),
        refundWindowDays: Number(refundDays),
        payoutHoldDays: Number(payoutHoldDays),
        affiliateAttributionModel: attributionModel,
        affiliateCookieDays: Number(cookieDays),
      }),
    });
    const data = await res.json();
    setBusyId(null);
    setBanner(
      res.ok
        ? "Percentuais globais de split atualizados!"
        : data.error || "Erro ao salvar split."
    );
    if (res.ok) router.refresh();
  }

  async function saveCourseSplit(e: React.FormEvent) {
    e.preventDefault();
    setBusyId("course-split");
    setBanner(null);
    const res = await fetch("/api/admin/splits", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        scope: "COURSE",
        courseId: selectedCourseId,
        directPlatformPct: Number(cdp),
        directInstructorPct: Number(cdi),
        affiliatePlatformPct: Number(cap),
        affiliateInstructorPct: Number(cai),
        affiliateSharePct: Number(cas),
      }),
    });
    const data = await res.json();
    setBusyId(null);
    setBanner(
      res.ok
        ? "Regra de split específica do curso atualizada!"
        : data.error || "Erro ao salvar split por curso."
    );
    if (res.ok) router.refresh();
  }

  async function resetCourseSplitToGlobal() {
    if (!selectedCourseId) return;
    setBusyId("course-split");
    setBanner(null);
    const res = await fetch("/api/admin/splits", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        scope: "COURSE",
        courseId: selectedCourseId,
        resetToGlobal: true,
      }),
    });
    const data = await res.json();
    setBusyId(null);
    setBanner(
      res.ok
        ? "Curso restaurado para herdar o padrão global de split!"
        : data.error || "Erro ao restaurar split."
    );
    if (res.ok) {
      setCdp(settings.directPlatformBps / 100);
      setCdi(settings.directInstructorBps / 100);
      setCap(settings.affiliatePlatformBps / 100);
      setCai(settings.affiliateInstructorBps / 100);
      setCas(settings.affiliateShareBps / 100);
      router.refresh();
    }
  }

  async function reviewAffiliation(
    id: string,
    decision: "APPROVED" | "REJECTED" | "REVOKED"
  ) {
    setBusyId(id);
    setBanner(null);
    const reviewNote = (affNoteMap[id] || "").trim() || undefined;
    const res = await fetch(`/api/affiliations/${id}/review`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ decision, reviewNote }),
    });
    const data = await res.json();
    setBusyId(null);
    if (res.ok) {
      setAffNoteMap((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
      setBanner("Afiliação atualizada pela administração.");
      router.refresh();
    } else {
      setBanner(data.error || "Falha ao atualizar afiliação.");
    }
  }

  async function createCoupon(e: React.FormEvent) {
    e.preventDefault();
    setBusyId("coupon");
    const res = await fetch("/api/admin/coupons", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "CREATE",
        code: couponCode,
        description: couponDesc,
        discountType: couponType,
        discountValue:
          couponType === "FIXED_CENTS" ? Number(couponVal) * 100 : Number(couponVal),
        expiresAt: couponExpires || null,
      }),
    });
    const data = await res.json();
    setBusyId(null);
    if (!res.ok) {
      setBanner(data.error || "Erro ao criar cupom.");
      return;
    }
    setCouponCode("");
    setCouponDesc("");
    setBanner(`Cupom ${data.coupon.code} criado com sucesso!`);
    router.refresh();
  }

  async function toggleCoupon(couponId: string) {
    setBusyId(couponId);
    await fetch("/api/admin/coupons", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "TOGGLE", couponId }),
    });
    setBusyId(null);
    router.refresh();
  }

  async function handleAdminRefund(orderId: string) {
    setBusyId(orderId);
    const res = await fetch(`/api/orders/${orderId}/refund`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason: "Reembolso aprovado pela administração" }),
    });
    const data = await res.json();
    setBusyId(null);
    setBanner(
      res.ok
        ? "Reembolso concluído e lançamentos de split estornados automaticamente."
        : data.error || "Falha ao reembolsar."
    );
    if (res.ok) router.refresh();
  }

  return (
    <div>
      <div className="border-b border-border-warm pb-6">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gold-dark">
          Painel de Gestão & Curadoria · Administração
        </p>
        <h1 className="mt-1 text-3xl font-semibold">Direção Acadêmica ({adminName})</h1>
      </div>

      {/* KPIs */}
      <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="academic-card rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-[#5A6577]">
            <span>Volume transacionado (Pago)</span>
            <TrendingUp className="h-4 w-4 text-gold-dark" />
          </div>
          <p className="mt-2 font-serif text-3xl font-semibold text-oxford">
            {formatBRL(stats.totalGrossRevenueCents)}
          </p>
        </div>
        <div className="academic-card rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-[#5A6577]">
            <span>Receita líquida da plataforma</span>
            <Wallet className="h-4 w-4 text-[#166534]" />
          </div>
          <p className="mt-2 font-serif text-3xl font-semibold text-[#166534]">
            {formatBRL(stats.platformNetCents)}
          </p>
        </div>
        <div className="academic-card rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-[#5A6577]">
            <span>Fila de curadoria pendente</span>
            <ShieldCheck className="h-4 w-4 text-gold-dark" />
          </div>
          <p className="mt-2 font-serif text-3xl font-semibold text-[#92540B]">
            {stats.inReviewCount}
          </p>
        </div>
        <div className="academic-card rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-[#5A6577]">
            <span>Matrículas ativas / concluídas</span>
            <Users className="h-4 w-4 text-gold-dark" />
          </div>
          <p className="mt-2 font-serif text-3xl font-semibold text-oxford">
            {stats.enrollmentsCount}
          </p>
        </div>
      </div>

      {banner && (
        <div className="mt-6 rounded-lg border border-[#E3CFA9] bg-gold-soft px-4 py-3 text-sm text-[#7A5B22]">
          {banner}
        </div>
      )}

      {/* Abas */}
      <div className="mt-8 flex flex-wrap gap-2 border-b border-border-warm">
        {[
          {
            id: "CURATION" as const,
            label: `Curadoria (${stats.inReviewCount} pendente${stats.inReviewCount === 1 ? "" : "s"})`,
          },
          { id: "SPLITS" as const, label: "Percentuais de Split" },
          { id: "AFFILIATES" as const, label: `Afiliados (${affiliations.length})` },
          { id: "COUPONS" as const, label: `Cupons (${coupons.length})` },
          { id: "REPORTS" as const, label: "Relatórios & Pedidos" },
          { id: "EMAILS" as const, label: `E-mails (${emailLogs.length})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`border-b-2 px-4 py-2.5 text-sm font-semibold ${
              tab === t.id
                ? "border-oxford text-oxford"
                : "border-transparent text-[#5A6577] hover:text-oxford"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* ABA 1: CURADORIA DE CURSOS */}
      {tab === "CURATION" && (
        <div className="mt-6 space-y-4">
          {changeRequests.length > 0 && (
            <div className="rounded-xl border border-[#F0D7A7] bg-[#FEF7E6] p-6 space-y-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#92540B]">
                  Re-curadoria Pós-Publicação ({changeRequests.length})
                </p>
                <h2 className="mt-1 font-serif text-xl font-semibold text-oxford">
                  Alterações críticas aguardando aprovação
                </h2>
                <p className="mt-1 text-xs text-[#7A5B22]">
                  Os cursos permanecem publicados com a versão vigente até sua decisão.
                </p>
              </div>
              <div className="space-y-3">
                {changeRequests.map((cr) => (
                  <div
                    key={cr.id}
                    className="space-y-3 rounded-lg border border-border-warm bg-paper p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <p className="text-sm font-semibold text-oxford">
                          {cr.courseTitle}
                        </p>
                        <p className="mt-0.5 text-xs text-[#5A6577]">
                          Solicitado por <strong>{cr.requestedByName}</strong> em{" "}
                          {formatDateBR(cr.createdAt)} · Campos:{" "}
                          <strong>{cr.summary}</strong>
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={busyId === cr.id}
                          onClick={() => handleChangeRequest(cr.id, "APPROVED")}
                          className="rounded-md bg-[#166534] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#14532D]"
                        >
                          Aprovar alterações
                        </button>
                        <button
                          type="button"
                          disabled={busyId === cr.id}
                          onClick={() => handleChangeRequest(cr.id, "REJECTED")}
                          className="rounded-md border border-[#F3C6C6] bg-[#FDF2F2] px-3 py-1.5 text-xs font-semibold text-[#991B1B]"
                        >
                          Recusar
                        </button>
                      </div>
                    </div>

                    {cr.diffs.length > 0 && (
                      <div className="rounded-md border border-border-warm bg-ivory/70 divide-y divide-border-warm text-xs">
                        {cr.diffs.map((d, idx) => (
                          <div
                            key={idx}
                            className="grid gap-2 px-3 py-2 sm:grid-cols-12"
                          >
                            <span className="font-semibold text-oxford sm:col-span-3">
                              {d.label}
                            </span>
                            <span className="text-[#991B1B] line-through sm:col-span-4 break-words">
                              {d.from}
                            </span>
                            <span className="font-medium text-[#166534] sm:col-span-5 break-words">
                              → {d.to}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    <input
                      type="text"
                      value={changeNoteMap[cr.id] || ""}
                      onChange={(e) =>
                        setChangeNoteMap((prev) => ({
                          ...prev,
                          [cr.id]: e.target.value,
                        }))
                      }
                      placeholder="Parecer opcional para o professor (enviado por e-mail)..."
                      className="w-full rounded-md border border-border-warm bg-ivory/60 px-3 py-1.5 text-xs text-oxford"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Barra de filtro da fila de curadoria */}
          <div className="academic-card flex flex-wrap items-center gap-3 rounded-xl p-4">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#64748B]" />
              <input
                type="text"
                value={curationSearch}
                onChange={(e) => setCurationSearch(e.target.value)}
                aria-label="Filtrar cursos na curadoria"
                placeholder="Buscar curso por título, docente ou área..."
                className="w-full rounded-md border border-border-warm bg-ivory/60 py-2 pl-9 pr-3 text-xs text-oxford outline-none focus:border-oxford"
              />
            </div>
            <select
              value={curationStatusFilter}
              onChange={(e) => setCurationStatusFilter(e.target.value)}
              aria-label="Filtrar cursos por status"
              className="rounded-md border border-border-warm bg-ivory/60 px-3 py-2 text-xs text-oxford outline-none focus:border-oxford"
            >
              <option value="ALL">Todos os status ({courses.length})</option>
              <option value="IN_REVIEW">Em revisão</option>
              <option value="CHANGES_REQUESTED">Ajustes solicitados</option>
              <option value="DRAFT">Rascunho</option>
              <option value="PUBLISHED">Publicado</option>
              <option value="REJECTED">Reprovado</option>
              <option value="ARCHIVED">Arquivado</option>
            </select>
            {(curationSearch || curationStatusFilter !== "ALL") && (
              <button
                type="button"
                onClick={() => {
                  setCurationSearch("");
                  setCurationStatusFilter("ALL");
                }}
                className="rounded-md border border-border-warm px-3 py-2 text-xs text-[#5A6577] hover:text-oxford"
              >
                Limpar
              </button>
            )}
            <span className="text-xs text-[#5A6577]">
              Exibindo <strong className="text-oxford">{filteredCourses.length}</strong> de{" "}
              {courses.length}
            </span>
          </div>

          {filteredCourses.length === 0 ? (
            <div className="academic-card rounded-xl p-8 text-center">
              <p className="text-sm font-medium text-oxford">
                Nenhum curso encontrado com os filtros aplicados.
              </p>
              <button
                type="button"
                onClick={() => {
                  setCurationSearch("");
                  setCurationStatusFilter("ALL");
                }}
                className="mt-3 rounded-md border border-border-warm bg-ivory px-3.5 py-1.5 text-xs font-semibold text-oxford hover:border-oxford"
              >
                Limpar filtros
              </button>
            </div>
          ) : (
            filteredCourses.map((c) => {
            const meta = COURSE_STATUS_META[c.status as CourseStatus] ?? {
              label: c.status,
              tone: "neutral" as const,
            };
            return (
              <div key={c.id} className="academic-card rounded-xl p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={meta.tone}>{meta.label}</Badge>
                      <span className="text-xs text-[#5A6577]">
                        {c.area} · {c.workloadHours}h · {c.modulesCount} módulos ·{" "}
                        {formatBRL(c.priceCents)}
                      </span>
                    </div>
                    <h3 className="mt-2 font-serif text-xl font-semibold text-oxford">
                      {c.title}
                    </h3>
                    <p className="text-xs text-[#5A6577]">
                      Docente: <strong>{c.instructorName}</strong>
                    </p>
                  </div>
                  <Link
                    href={`/professor/cursos/${c.id}`}
                    className="rounded-md border border-border-warm bg-ivory px-3 py-1.5 text-xs font-semibold text-oxford hover:border-oxford"
                  >
                    Inspecionar conteúdo
                  </Link>
                </div>

                {c.latestFeedback && (
                  <p className="mt-3 rounded-md bg-ivory px-3.5 py-2 text-xs text-[#475569]">
                    <strong>Último parecer:</strong> {c.latestFeedback}
                  </p>
                )}

                <div className="mt-4 space-y-3 border-t border-border-warm pt-4">
                  <textarea
                    rows={2}
                    value={feedbackMap[c.id] || ""}
                    onChange={(e) =>
                      setFeedbackMap((prev) => ({
                        ...prev,
                        [c.id]: e.target.value,
                      }))
                    }
                    placeholder="Escreva o parecer editorial da curadoria (enviado por e-mail ao professor)..."
                    className="w-full rounded-md border border-border-warm bg-ivory/60 px-3 py-2 text-xs text-oxford"
                  />
                  <div className="flex flex-wrap gap-2">
                    {c.status !== "PUBLISHED" && (
                      <button
                        type="button"
                        disabled={busyId === c.id}
                        onClick={() => handleCuration(c.id, "APPROVE")}
                        className="inline-flex items-center gap-1.5 rounded-md bg-[#166534] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#14532D]"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Aprovar e Publicar
                      </button>
                    )}
                    {(c.status === "IN_REVIEW" || c.status === "PUBLISHED") && (
                      <button
                        type="button"
                        disabled={busyId === c.id}
                        onClick={() => handleCuration(c.id, "REQUEST_CHANGES")}
                        className="inline-flex items-center gap-1.5 rounded-md border border-[#F0D7A7] bg-[#FEF7E6] px-3.5 py-2 text-xs font-semibold text-[#92540B]"
                      >
                        <AlertCircle className="h-3.5 w-3.5" />
                        Pedir Ajustes
                      </button>
                    )}
                    {c.status === "IN_REVIEW" && (
                      <button
                        type="button"
                        disabled={busyId === c.id}
                        onClick={() => handleCuration(c.id, "REJECT")}
                        className="inline-flex items-center gap-1.5 rounded-md border border-[#F3C6C6] bg-[#FDF2F2] px-3.5 py-2 text-xs font-semibold text-[#991B1B]"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Reprovar
                      </button>
                    )}
                    {c.status === "PUBLISHED" && (
                      <button
                        type="button"
                        disabled={busyId === c.id}
                        onClick={() => handleCuration(c.id, "ARCHIVE")}
                        className="rounded-md border border-border-warm px-3 py-2 text-xs text-[#5A6577] hover:text-oxford"
                      >
                        Arquivar
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })
          )}
        </div>
      )}

      {/* ABA 2: SPLITS */}
      {tab === "SPLITS" && (
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <form
            onSubmit={saveGlobalSplit}
            className="academic-card space-y-4 rounded-xl p-6"
          >
            <h2 className="text-xl font-semibold">
              Regra Global de Divisão Automática (Split)
            </h2>
            <p className="text-xs text-[#5A6577]">
              Aplicada automaticamente a todos os cursos que não possuírem
              regra individual. A soma de cada cenário deve ser 100%.
            </p>
            <div className="rounded-lg bg-ivory p-4 space-y-3">
              <p className="text-xs font-semibold uppercase text-oxford">
                Venda Direta (sem afiliado)
              </p>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-[#5A6577]">Plataforma (%)</label>
                  <input
                    type="number"
                    value={dp}
                    onChange={(e) => setDp(Number(e.target.value))}
                    className="mt-1 w-full rounded border border-border-warm bg-white px-3 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs text-[#5A6577]">Professor (%)</label>
                  <input
                    type="number"
                    value={di}
                    onChange={(e) => setDi(Number(e.target.value))}
                    className="mt-1 w-full rounded border border-border-warm bg-white px-3 py-1.5 text-sm"
                  />
                </div>
              </div>
            </div>

            <div className="rounded-lg bg-ivory p-4 space-y-3">
              <p className="text-xs font-semibold uppercase text-oxford">
                Venda com Revendedor (Afiliado)
              </p>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="text-xs text-[#5A6577]">Plataforma (%)</label>
                  <input
                    type="number"
                    value={ap}
                    onChange={(e) => setAp(Number(e.target.value))}
                    className="mt-1 w-full rounded border border-border-warm bg-white px-3 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs text-[#5A6577]">Professor (%)</label>
                  <input
                    type="number"
                    value={ai}
                    onChange={(e) => setAi(Number(e.target.value))}
                    className="mt-1 w-full rounded border border-border-warm bg-white px-3 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs text-[#5A6577]">Afiliado (%)</label>
                  <input
                    type="number"
                    value={as}
                    onChange={(e) => setAs(Number(e.target.value))}
                    className="mt-1 w-full rounded border border-border-warm bg-white px-3 py-1.5 text-sm"
                  />
                </div>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="text-xs font-semibold text-oxford">
                  Prazo da política de reembolso (dias)
                </label>
                <input
                  type="number"
                  min={7}
                  max={90}
                  value={refundDays}
                  onChange={(e) => setRefundDays(Number(e.target.value))}
                  className="mt-1 w-full rounded border border-border-warm bg-ivory/60 px-3 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-oxford">
                  Retenção antes do saque (D+dias)
                </label>
                <input
                  type="number"
                  min={0}
                  max={90}
                  value={payoutHoldDays}
                  onChange={(e) => setPayoutHoldDays(Number(e.target.value))}
                  className="mt-1 w-full rounded border border-border-warm bg-ivory/60 px-3 py-1.5 text-sm"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="text-xs font-semibold text-oxford">
                  Atribuição de afiliado
                </label>
                <select
                  value={attributionModel}
                  onChange={(e) => setAttributionModel(e.target.value)}
                  className="mt-1 w-full rounded border border-border-warm bg-ivory/60 px-3 py-1.5 text-sm"
                >
                  <option value="LAST_CLICK">Último clique (padrão)</option>
                  <option value="FIRST_CLICK">Primeiro clique</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-oxford">
                  Validade do cookie de afiliado (dias)
                </label>
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={cookieDays}
                  onChange={(e) => setCookieDays(Number(e.target.value))}
                  className="mt-1 w-full rounded border border-border-warm bg-ivory/60 px-3 py-1.5 text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={busyId === "global-split"}
              className="rounded-md bg-oxford px-5 py-2.5 text-xs font-semibold text-white hover:bg-navy"
            >
              Salvar padrão global
            </button>
          </form>

          <form
            onSubmit={saveCourseSplit}
            className="academic-card space-y-4 rounded-xl p-6"
          >
            <h2 className="text-xl font-semibold">
              Ajuste de Split por Curso
            </h2>
            <div>
              <label className="text-xs font-semibold text-oxford">
                Selecionar curso
              </label>
              <select
                value={selectedCourseId}
                onChange={(e) => handleSelectCourseForSplit(e.target.value)}
                className="mt-1 w-full rounded-md border border-border-warm bg-ivory/60 px-3 py-2 text-sm"
              >
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}{" "}
                    {c.directPlatformBps != null
                      ? `(Custom: ${formatBps(c.directPlatformBps)} plat.)`
                      : "(Herda global)"}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-[#5A6577]">Direto Plataforma (%)</label>
                <input
                  type="number"
                  value={cdp}
                  onChange={(e) => setCdp(Number(e.target.value))}
                  className="mt-1 w-full rounded border border-border-warm bg-ivory/60 px-3 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="text-xs text-[#5A6577]">Direto Professor (%)</label>
                <input
                  type="number"
                  value={cdi}
                  onChange={(e) => setCdi(Number(e.target.value))}
                  className="mt-1 w-full rounded border border-border-warm bg-ivory/60 px-3 py-1.5 text-sm"
                />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="text-xs text-[#5A6577]">Afil. Plat. (%)</label>
                <input
                  type="number"
                  value={cap}
                  onChange={(e) => setCap(Number(e.target.value))}
                  className="mt-1 w-full rounded border border-border-warm bg-ivory/60 px-3 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="text-xs text-[#5A6577]">Afil. Prof. (%)</label>
                <input
                  type="number"
                  value={cai}
                  onChange={(e) => setCai(Number(e.target.value))}
                  className="mt-1 w-full rounded border border-border-warm bg-ivory/60 px-3 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="text-xs text-[#5A6577]">Comissão Afil. (%)</label>
                <input
                  type="number"
                  value={cas}
                  onChange={(e) => setCas(Number(e.target.value))}
                  className="mt-1 w-full rounded border border-border-warm bg-ivory/60 px-3 py-1.5 text-sm"
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="submit"
                disabled={busyId === "course-split"}
                className="rounded-md bg-oxford px-5 py-2.5 text-xs font-semibold text-white hover:bg-navy"
              >
                Aplicar split específico no curso
              </button>
              <button
                type="button"
                disabled={busyId === "course-split" || !selectedCourseId}
                onClick={resetCourseSplitToGlobal}
                className="rounded-md border border-border-warm bg-ivory px-4 py-2.5 text-xs font-semibold text-oxford hover:border-oxford"
              >
                Restaurar padrão global
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ABA 3: AFILIADOS */}
      {tab === "AFFILIATES" && (
        <div className="mt-6 space-y-3">
          {affiliations.map((aff) => {
            const meta =
              AFFILIATION_STATUS_META[aff.status as AffiliationStatus] ?? {
                label: aff.status,
                tone: "neutral" as const,
              };
            return (
              <div
                key={aff.id}
                className="academic-card space-y-3 rounded-xl p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <Badge tone={meta.tone}>{meta.label}</Badge>
                      <span className="font-mono text-xs text-[#5A6577]">
                        {aff.trackingCode}
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm font-semibold text-oxford">
                      {aff.affiliateName} → {aff.courseTitle}
                    </p>
                    <p className="text-xs text-[#5A6577]">
                      {aff.affiliateEmail} · {aff.clicksCount} cliques ·{" "}
                      {aff.salesCount} vendas
                    </p>
                  </div>
                  <div className="flex gap-2">
                    {aff.status !== "APPROVED" && (
                      <button
                        type="button"
                        disabled={busyId === aff.id}
                        onClick={() => reviewAffiliation(aff.id, "APPROVED")}
                        className="rounded-md bg-[#166534] px-3 py-1.5 text-xs font-semibold text-white"
                      >
                        Aprovar
                      </button>
                    )}
                    {aff.status === "PENDING" && (
                      <button
                        type="button"
                        disabled={busyId === aff.id}
                        onClick={() => reviewAffiliation(aff.id, "REJECTED")}
                        className="rounded-md border border-[#F3C6C6] bg-[#FDF2F2] px-3 py-1.5 text-xs font-semibold text-[#991B1B]"
                      >
                        Recusar
                      </button>
                    )}
                    {aff.status === "APPROVED" && (
                      <button
                        type="button"
                        disabled={busyId === aff.id}
                        onClick={() => reviewAffiliation(aff.id, "REVOKED")}
                        className="rounded-md border border-border-warm px-3 py-1.5 text-xs text-[#5A6577] hover:text-oxford"
                      >
                        Revogar
                      </button>
                    )}
                  </div>
                </div>
                <input
                  type="text"
                  value={affNoteMap[aff.id] || ""}
                  onChange={(e) =>
                    setAffNoteMap((prev) => ({
                      ...prev,
                      [aff.id]: e.target.value,
                    }))
                  }
                  placeholder="Motivo ou observação opcional (enviado por e-mail ao afiliado em caso de recusa ou revogação)..."
                  className="w-full rounded-md border border-border-warm bg-ivory/60 px-3 py-1.5 text-xs text-oxford outline-none focus:border-oxford"
                />
              </div>
            );
          })}
        </div>
      )}

      {/* ABA 4: CUPONS */}
      {tab === "COUPONS" && (
        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          <form
            onSubmit={createCoupon}
            className="academic-card space-y-4 rounded-xl p-6 lg:col-span-5"
          >
            <h2 className="flex items-center gap-2 text-xl font-semibold">
              <Tag className="h-5 w-5 text-gold-dark" />
              Criar Cupom Promocional
            </h2>
            <div>
              <label className="text-xs font-semibold uppercase text-oxford">
                Código *
              </label>
              <input
                required
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                placeholder="EX: POS2026"
                className="mt-1 w-full rounded-md border border-border-warm bg-ivory/60 px-3 py-2 text-sm uppercase"
              />
            </div>
            <div>
              <label className="text-xs font-semibold uppercase text-oxford">
                Descrição
              </label>
              <input
                value={couponDesc}
                onChange={(e) => setCouponDesc(e.target.value)}
                placeholder="Desconto por tempo limitado"
                className="mt-1 w-full rounded-md border border-border-warm bg-ivory/60 px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold uppercase text-oxford">
                  Tipo
                </label>
                <select
                  value={couponType}
                  onChange={(e) =>
                    setCouponType(
                      e.target.value as "PERCENTAGE" | "FIXED_CENTS"
                    )
                  }
                  className="mt-1 w-full rounded-md border border-border-warm bg-ivory/60 px-3 py-2 text-sm"
                >
                  <option value="PERCENTAGE">Percentual (%)</option>
                  <option value="FIXED_CENTS">Valor fixo (R$)</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold uppercase text-oxford">
                  Valor ({couponType === "PERCENTAGE" ? "%" : "R$"})
                </label>
                <input
                  type="number"
                  min={1}
                  value={couponVal}
                  onChange={(e) => setCouponVal(Number(e.target.value))}
                  className="mt-1 w-full rounded-md border border-border-warm bg-ivory/60 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="text-xs font-semibold uppercase text-oxford">
                Validade
              </label>
              <input
                type="date"
                value={couponExpires}
                onChange={(e) => setCouponExpires(e.target.value)}
                className="mt-1 w-full rounded-md border border-border-warm bg-ivory/60 px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={busyId === "coupon"}
              className="w-full rounded-md bg-oxford px-4 py-2.5 text-xs font-semibold text-white"
            >
              Criar cupom
            </button>
          </form>

          <div className="space-y-3 lg:col-span-7">
            {coupons.map((cp) => (
              <div
                key={cp.id}
                className="academic-card flex flex-wrap items-center justify-between gap-3 rounded-xl p-5"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-bold text-oxford">
                      {cp.code}
                    </span>
                    <Badge tone={cp.active ? "emerald" : "neutral"}>
                      {cp.active ? "Ativo" : "Inativo"}
                    </Badge>
                    <span className="text-xs font-semibold text-gold-dark">
                      {cp.discountType === "PERCENTAGE"
                        ? `${cp.discountValue}% OFF`
                        : `${formatBRL(cp.discountValue)} OFF`}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#5A6577]">
                    {cp.description || cp.courseTitle} · Usos: {cp.usedCount}
                    {cp.maxRedemptions ? `/${cp.maxRedemptions}` : ""}
                    {cp.expiresAt
                      ? ` · Expira em ${formatDateBR(cp.expiresAt)}`
                      : ""}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busyId === cp.id}
                  onClick={() => toggleCoupon(cp.id)}
                  className="rounded-md border border-border-warm px-3 py-1.5 text-xs font-semibold text-oxford hover:bg-ivory"
                >
                  {cp.active ? "Desativar" : "Ativar"}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ABA 5: RELATÓRIOS GERENCIAIS & PEDIDOS */}
      {tab === "REPORTS" && (
        <div className="mt-6 space-y-6">
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="academic-card overflow-hidden rounded-xl">
              <div className="border-b border-border-warm px-5 py-4">
                <h2 className="text-lg font-semibold">Cursos Mais Vendidos</h2>
              </div>
              <div className="divide-y divide-border-warm">
                {topCourses.slice(0, 6).map((tc, i) => (
                  <div
                    key={tc.id}
                    className="flex items-center justify-between px-5 py-3 text-sm"
                  >
                    <div>
                      <p className="font-medium text-oxford">
                        {i + 1}. {tc.title}
                      </p>
                      <p className="text-xs text-[#5A6577]">
                        {tc.instructorName} · {tc.salesCount} vendas
                      </p>
                    </div>
                    <span className="font-semibold text-oxford">
                      {formatBRL(tc.revenueCents)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="academic-card overflow-hidden rounded-xl">
              <div className="border-b border-border-warm px-5 py-4">
                <h2 className="text-lg font-semibold">
                  Desempenho por Professor
                </h2>
              </div>
              <div className="divide-y divide-border-warm">
                {instructorReport.map((ir) => (
                  <div
                    key={ir.id}
                    className="flex items-center justify-between px-5 py-3 text-sm"
                  >
                    <div>
                      <p className="font-medium text-oxford">{ir.name}</p>
                      <p className="text-xs text-[#5A6577]">
                        {ir.coursesCount} cursos · {ir.studentsCount} alunos ·{" "}
                        {ir.salesCount} vendas
                      </p>
                    </div>
                    <span className="font-semibold text-oxford">
                      {formatBRL(ir.salesCents)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="academic-card overflow-hidden rounded-xl">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-warm px-5 py-4">
              <div>
                <h2 className="text-lg font-semibold">
                  Pedidos Recentes & Gestão de Reembolsos
                </h2>
                <p className="text-xs text-[#5A6577]">
                  Exibindo <strong className="text-oxford">{filteredOrders.length}</strong>{" "}
                  de {orders.length} pedidos
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative min-w-[210px]">
                  <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-[#64748B]" />
                  <input
                    type="text"
                    value={orderSearch}
                    onChange={(e) => setOrderSearch(e.target.value)}
                    aria-label="Filtrar pedidos"
                    placeholder="Nº pedido, aluno, curso ou afiliado..."
                    className="w-full rounded-md border border-border-warm bg-ivory/60 py-1.5 pl-8 pr-3 text-xs text-oxford outline-none focus:border-oxford"
                  />
                </div>
                <select
                  value={orderStatusFilter}
                  onChange={(e) => setOrderStatusFilter(e.target.value)}
                  aria-label="Filtrar pedidos por status"
                  className="rounded-md border border-border-warm bg-ivory/60 px-3 py-1.5 text-xs text-oxford outline-none focus:border-oxford"
                >
                  <option value="ALL">Todos os status</option>
                  <option value="PAID">Pago</option>
                  <option value="PENDING">Pendente</option>
                  <option value="REFUNDED">Reembolsado</option>
                  <option value="CHARGEBACK">Chargeback</option>
                  <option value="FAILED">Recusado</option>
                  <option value="CANCELED">Cancelado</option>
                </select>
                {(orderSearch || orderStatusFilter !== "ALL") && (
                  <button
                    type="button"
                    onClick={() => {
                      setOrderSearch("");
                      setOrderStatusFilter("ALL");
                    }}
                    className="rounded-md border border-border-warm px-2.5 py-1.5 text-xs text-[#5A6577] hover:text-oxford"
                  >
                    Limpar
                  </button>
                )}
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-ivory text-xs uppercase tracking-wider text-[#5A6577]">
                  <tr>
                    <th className="px-5 py-3">Pedido</th>
                    <th className="px-5 py-3">Aluno / Curso</th>
                    <th className="px-5 py-3">Pagamento</th>
                    <th className="px-5 py-3">Afiliado</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Valor / Ação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-warm">
                  {filteredOrders.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-5 py-8 text-center text-xs text-[#5A6577]"
                      >
                        Nenhum pedido corresponde aos filtros informados.
                      </td>
                    </tr>
                  ) : (
                    filteredOrders.map((o) => (
                    <tr key={o.id}>
                      <td className="px-5 py-3">
                        <p className="font-mono text-xs font-semibold text-oxford">
                          {o.orderNumber}
                        </p>
                        <p className="text-[11px] text-[#5A6577]">
                          {formatDateBR(o.createdAt)}
                        </p>
                      </td>
                      <td className="px-5 py-3 text-xs">
                        <p className="font-medium text-oxford">
                          {o.studentName}
                        </p>
                        <p className="text-[#5A6577]">{o.courseTitle}</p>
                      </td>
                      <td className="px-5 py-3 text-xs text-[#475569]">
                        {o.paymentMethod}
                        {o.installments > 1 ? ` (${o.installments}x)` : ""}
                      </td>
                      <td className="px-5 py-3 font-mono text-xs text-gold-dark">
                        {o.affiliateCode || "Direto"}
                      </td>
                      <td className="px-5 py-3">
                        <Badge
                          tone={
                            o.status === "PAID"
                              ? "emerald"
                              : o.status === "REFUNDED" ||
                                o.status === "CHARGEBACK"
                              ? "rose"
                              : "amber"
                          }
                        >
                          {ORDER_STATUS_LABELS[o.status as OrderStatus] ||
                            o.status}
                        </Badge>
                      </td>
                      <td className="px-5 py-3 text-right">
                        <p className="font-semibold text-oxford">
                          {formatBRL(
                            o.totalChargedCents && o.totalChargedCents > 0
                              ? o.totalChargedCents
                              : o.netAmountCents
                          )}
                        </p>
                        {o.status === "PAID" && (
                          <button
                            type="button"
                            disabled={busyId === o.id}
                            onClick={() => handleAdminRefund(o.id)}
                            className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-[#991B1B] hover:underline"
                          >
                            <RotateCcw className="h-3 w-3" />
                            Reembolsar
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ABA 6: NOTIFICAÇÕES POR E-MAIL */}
      {tab === "EMAILS" && (
        <div className="mt-6 space-y-3">
          {emailLogs.map((log) => (
            <div key={log.id} className="academic-card rounded-xl p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-oxford">
                  <Mail className="h-3.5 w-3.5 text-gold-dark" />
                  {log.subject}
                </span>
                <span className="text-[#5A6577]">
                  {log.eventType} · {log.toEmail} · {formatDateBR(log.createdAt)}
                </span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[#475569]">
                {log.bodyText}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
