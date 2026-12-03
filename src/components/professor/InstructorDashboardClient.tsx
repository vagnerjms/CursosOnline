"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Plus,
  BookOpen,
  Users,
  Wallet,
  CheckCircle2,
  Send,
  ExternalLink,
  Share2,
  Settings,
} from "lucide-react";
import {
  AFFILIATION_STATUS_META,
  COURSE_STATUS_META,
  formatBps,
  formatBRL,
  formatDateBR,
  type AffiliationStatus,
  type CourseStatus,
} from "@/lib/domain/constants";
import { COURSE_AREAS, COURSE_LEVELS } from "@/config/brand";
import { Badge } from "@/components/ui/Badge";

interface InstructorDashboardProps {
  instructor: {
    name: string;
    academicTitle: string;
    slug: string;
    pixKey: string;
  };
  stats: {
    coursesCount: number;
    studentsCount: number;
    availableCents: number;
    pendingCents: number;
    totalPaidOutCents: number;
  };
  courses: Array<{
    id: string;
    slug: string;
    title: string;
    area: string;
    status: string;
    priceCents: number;
    workloadHours: number;
    enrollmentsCount: number;
    ordersCount: number;
    modulesCount: number;
    latestFeedback: string | null;
    latestDecision: string | null;
  }>;
  affiliations: Array<{
    id: string;
    status: string;
    trackingCode: string;
    requestNote: string | null;
    courseTitle: string;
    affiliateName: string;
    affiliateEmail: string;
    channels: string | null;
    clicksCount: number;
    salesCount: number;
  }>;
  ledger: Array<{
    id: string;
    description: string;
    entryType: string;
    shareBps: number;
    amountCents: number;
    status: string;
    availableAt: string;
    createdAt: string;
    orderNumber: string;
    studentName: string;
  }>;
  payouts: Array<{
    id: string;
    referenceCode: string;
    amountCents: number;
    status: string;
    pixKeyUsed: string | null;
    createdAt: string;
  }>;
  questions: Array<{
    id: string;
    title: string;
    body: string;
    resolved: boolean;
    studentName: string;
    courseTitle: string;
    lessonTitle: string;
    createdAt: string;
    answers: Array<{
      id: string;
      body: string;
      isInstructor: boolean;
      authorName: string;
      createdAt: string;
    }>;
  }>;
}

export function InstructorDashboardClient({
  instructor,
  stats,
  courses,
  affiliations,
  ledger,
  payouts,
  questions,
}: InstructorDashboardProps) {
  const router = useRouter();
  const [tab, setTab] = useState<"COURSES" | "QA" | "AFFILIATES" | "FINANCE">(
    "COURSES"
  );
  const [answerDrafts, setAnswerDrafts] = useState<Record<string, string>>({});
  const [showNewForm, setShowNewForm] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);

  // Novo curso
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [description, setDescription] = useState("");
  const [syllabusSummary, setSyllabusSummary] = useState("");
  const [area, setArea] = useState<string>(COURSE_AREAS[0]);
  const [level, setLevel] = useState("EXTENSAO");
  const [workloadHours, setWorkloadHours] = useState(20);
  const [priceReais, setPriceReais] = useState("490");
  const [pixKey, setPixKey] = useState(instructor.pixKey);

  async function handleCreateCourse(e: React.FormEvent) {
    e.preventDefault();
    setBusyId("create");
    setFeedbackBanner(null);
    const priceCents = Math.round(
      Number(priceReais.replace(",", ".")) * 100
    );
    const res = await fetch("/api/instructor/courses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title,
        subtitle,
        description,
        syllabusSummary,
        area,
        level,
        workloadHours: Number(workloadHours),
        priceCents,
      }),
    });
    const data = await res.json();
    setBusyId(null);
    if (!res.ok) {
      setFeedbackBanner(data.error || "Erro ao criar curso.");
      return;
    }
    setShowNewForm(false);
    setTitle("");
    setSubtitle("");
    setDescription("");
    setSyllabusSummary("");
    setFeedbackBanner(
      "Curso criado em rascunho! Adicione aulas e envie para curadoria quando estiver pronto."
    );
    router.refresh();
  }

  async function submitForCuration(courseId: string) {
    setBusyId(courseId);
    setFeedbackBanner(null);
    const res = await fetch("/api/instructor/courses", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        courseId,
        action: "SUBMIT_FOR_REVIEW",
      }),
    });
    const data = await res.json();
    setBusyId(null);
    if (!res.ok) {
      setFeedbackBanner(data.error || "Não foi possível enviar para curadoria.");
      return;
    }
    setFeedbackBanner("Curso enviado para a fila de curadoria da administração!");
    router.refresh();
  }

  async function reviewAffiliation(
    id: string,
    decision: "APPROVED" | "REJECTED" | "REVOKED"
  ) {
    setBusyId(id);
    const res = await fetch(`/api/affiliations/${id}/review`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ decision }),
    });
    setBusyId(null);
    if (res.ok) {
      setFeedbackBanner("Status da afiliação atualizado e revendedor notificado.");
      router.refresh();
    }
  }

  async function handleRequestPayout() {
    setBusyId("payout");
    setFeedbackBanner(null);
    const res = await fetch("/api/payouts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ recipientRole: "INSTRUCTOR", pixKey }),
    });
    const data = await res.json();
    setBusyId(null);
    if (!res.ok) {
      setFeedbackBanner(data.error || "Erro ao solicitar repasse.");
      return;
    }
    setFeedbackBanner(
      `Repasse ${data.payout.referenceCode} no valor de ${formatBRL(
        data.payout.amountCents
      )} processado para a chave Pix informada!`
    );
    router.refresh();
  }

  async function handleAnswerQuestion(questionId: string) {
    const body = (answerDrafts[questionId] || "").trim();
    if (body.length < 5) {
      setFeedbackBanner("Escreva uma resposta com pelo menos 5 caracteres.");
      return;
    }
    setBusyId(questionId);
    setFeedbackBanner(null);
    const res = await fetch(`/api/questions/${questionId}/answers`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ body, markResolved: true }),
    });
    const data = await res.json();
    setBusyId(null);
    if (!res.ok) {
      setFeedbackBanner(data.error || "Erro ao responder dúvida.");
      return;
    }
    setAnswerDrafts((prev) => ({ ...prev, [questionId]: "" }));
    setFeedbackBanner("Resposta publicada e aluno notificado por e-mail!");
    router.refresh();
  }

  const pendingAffiliatesCount = affiliations.filter(
    (a) => a.status === "PENDING"
  ).length;
  const openQuestionsCount = questions.filter((q) => !q.resolved).length;

  return (
    <div>
      {/* Cabeçalho */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border-warm pb-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gold-dark">
            Painel do Professor (Produtor)
          </p>
          <h1 className="mt-1 text-3xl font-semibold">
            {instructor.academicTitle} {instructor.name}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href={`/professores/${instructor.slug}`}
            className="inline-flex items-center gap-1.5 rounded-md border border-border-warm bg-paper px-3.5 py-2 text-xs font-semibold text-oxford hover:border-oxford"
          >
            Perfil Público
            <ExternalLink className="h-3.5 w-3.5" />
          </Link>
          <button
            type="button"
            onClick={() => {
              setTab("COURSES");
              setShowNewForm((v) => !v);
            }}
            className="inline-flex items-center gap-1.5 rounded-md bg-oxford px-4 py-2 text-xs font-semibold text-white hover:bg-navy"
          >
            <Plus className="h-4 w-4" />
            Novo Curso
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="academic-card rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-[#5A6577]">
            <span>Cursos cadastrados</span>
            <BookOpen className="h-4 w-4 text-gold-dark" />
          </div>
          <p className="mt-2 font-serif text-3xl font-semibold text-oxford">
            {stats.coursesCount}
          </p>
        </div>
        <div className="academic-card rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-[#5A6577]">
            <span>Alunos matriculados</span>
            <Users className="h-4 w-4 text-gold-dark" />
          </div>
          <p className="mt-2 font-serif text-3xl font-semibold text-oxford">
            {stats.studentsCount}
          </p>
        </div>
        <div className="academic-card rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-[#5A6577]">
            <span>Saldo disponível (Split)</span>
            <Wallet className="h-4 w-4 text-[#166534]" />
          </div>
          <p className="mt-2 font-serif text-3xl font-semibold text-[#166534]">
            {formatBRL(stats.availableCents)}
          </p>
          {stats.pendingCents > 0 && (
            <p className="mt-1 text-xs font-medium text-[#92540B]">
              Em retenção (a liberar): {formatBRL(stats.pendingCents)}
            </p>
          )}
        </div>
        <div className="academic-card rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-[#5A6577]">
            <span>Total já repassado</span>
            <CheckCircle2 className="h-4 w-4 text-gold-dark" />
          </div>
          <p className="mt-2 font-serif text-3xl font-semibold text-oxford">
            {formatBRL(stats.totalPaidOutCents)}
          </p>
        </div>
      </div>

      {feedbackBanner && (
        <div className="mt-6 rounded-lg border border-[#E3CFA9] bg-gold-soft px-4 py-3 text-sm text-[#7A5B22]">
          {feedbackBanner}
        </div>
      )}

      {/* Abas */}
      <div className="mt-8 flex flex-wrap gap-2 border-b border-border-warm">
        {[
          { id: "COURSES" as const, label: `Meus Cursos (${courses.length})` },
          {
            id: "QA" as const,
            label: `Dúvidas (${questions.length})${
              openQuestionsCount > 0 ? ` · ${openQuestionsCount} aberta${openQuestionsCount === 1 ? "" : "s"}` : ""
            }`,
          },
          {
            id: "AFFILIATES" as const,
            label: `Afiliados (${affiliations.length})${
              pendingAffiliatesCount > 0 ? ` · ${pendingAffiliatesCount} pendente` : ""
            }`,
          },
          { id: "FINANCE" as const, label: "Financeiro & Repasses" },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors ${
              tab === t.id
                ? "border-oxford text-oxford"
                : "border-transparent text-[#5A6577] hover:text-oxford"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* ABA 1: CURSOS */}
      {tab === "COURSES" && (
        <div className="mt-6 space-y-6">
          {showNewForm && (
            <form
              onSubmit={handleCreateCourse}
              className="academic-card space-y-4 rounded-xl p-6"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-semibold">Cadastrar Novo Curso</h2>
                <button
                  type="button"
                  onClick={() => setShowNewForm(false)}
                  className="text-xs text-[#5A6577] hover:text-oxford"
                >
                  Fechar
                </button>
              </div>
              <p className="text-xs text-[#5A6577]">
                Todo novo curso inicia como rascunho e passa pela validação de
                qualidade da administração antes da publicação.
              </p>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold uppercase text-oxford">
                    Título do curso *
                  </label>
                  <input
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Ex.: Direito Tributário Contemporâneo e Reforma"
                    className="mt-1 w-full rounded-md border border-border-warm bg-ivory/60 px-3 py-2 text-sm text-oxford"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold uppercase text-oxford">
                    Subtítulo / Proposta de valor *
                  </label>
                  <input
                    required
                    value={subtitle}
                    onChange={(e) => setSubtitle(e.target.value)}
                    placeholder="Resumo claro do que o aluno dominará"
                    className="mt-1 w-full rounded-md border border-border-warm bg-ivory/60 px-3 py-2 text-sm text-oxford"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-oxford">
                    Área acadêmica
                  </label>
                  <select
                    value={area}
                    onChange={(e) => setArea(e.target.value)}
                    className="mt-1 w-full rounded-md border border-border-warm bg-ivory/60 px-3 py-2 text-sm text-oxford"
                  >
                    {COURSE_AREAS.map((a) => (
                      <option key={a} value={a}>
                        {a}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-oxford">
                    Nível
                  </label>
                  <select
                    value={level}
                    onChange={(e) => setLevel(e.target.value)}
                    className="mt-1 w-full rounded-md border border-border-warm bg-ivory/60 px-3 py-2 text-sm text-oxford"
                  >
                    {COURSE_LEVELS.map((l) => (
                      <option key={l.value} value={l.value}>
                        {l.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-oxford">
                    Carga horária (horas)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={600}
                    value={workloadHours}
                    onChange={(e) => setWorkloadHours(Number(e.target.value))}
                    className="mt-1 w-full rounded-md border border-border-warm bg-ivory/60 px-3 py-2 text-sm text-oxford"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-oxford">
                    Valor (R$)
                  </label>
                  <input
                    type="text"
                    required
                    value={priceReais}
                    onChange={(e) => setPriceReais(e.target.value)}
                    className="mt-1 w-full rounded-md border border-border-warm bg-ivory/60 px-3 py-2 text-sm text-oxford"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold uppercase text-oxford">
                    Descrição completa *
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="mt-1 w-full rounded-md border border-border-warm bg-ivory/60 px-3 py-2 text-sm text-oxford"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold uppercase text-oxford">
                    Ementa resumida *
                  </label>
                  <textarea
                    rows={2}
                    required
                    value={syllabusSummary}
                    onChange={(e) => setSyllabusSummary(e.target.value)}
                    className="mt-1 w-full rounded-md border border-border-warm bg-ivory/60 px-3 py-2 text-sm text-oxford"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="submit"
                  disabled={busyId === "create"}
                  className="rounded-md bg-oxford px-5 py-2 text-xs font-semibold text-white hover:bg-navy disabled:opacity-60"
                >
                  {busyId === "create" ? "Salvando..." : "Criar rascunho"}
                </button>
              </div>
            </form>
          )}

          <div className="space-y-4">
            {courses.map((course) => {
              const meta =
                COURSE_STATUS_META[course.status as CourseStatus] ?? {
                  label: course.status,
                  tone: "neutral" as const,
                };
              const canSubmit =
                course.status === "DRAFT" ||
                course.status === "CHANGES_REQUESTED" ||
                course.status === "REJECTED";

              return (
                <div
                  key={course.id}
                  className="academic-card rounded-xl p-6"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone={meta.tone}>{meta.label}</Badge>
                        <span className="text-xs text-[#5A6577]">
                          {course.area} · {course.workloadHours}h ·{" "}
                          {formatBRL(course.priceCents)}
                        </span>
                      </div>
                      <h3 className="mt-2 font-serif text-xl font-semibold text-oxford">
                        {course.title}
                      </h3>
                      <p className="mt-1 text-xs text-[#5A6577]">
                        {course.modulesCount} módulos · {course.enrollmentsCount}{" "}
                        alunos ativos · {course.ordersCount} vendas pagas
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/professor/cursos/${course.id}`}
                        className="inline-flex items-center gap-1.5 rounded-md border border-border-warm bg-ivory px-3.5 py-2 text-xs font-semibold text-oxford hover:border-oxford"
                      >
                        <Settings className="h-3.5 w-3.5" />
                        Conteúdo & Certificado
                      </Link>
                      {canSubmit && (
                        <button
                          type="button"
                          disabled={busyId === course.id}
                          onClick={() => submitForCuration(course.id)}
                          className="inline-flex items-center gap-1.5 rounded-md bg-oxford px-3.5 py-2 text-xs font-semibold text-white hover:bg-navy disabled:opacity-60"
                        >
                          <Send className="h-3.5 w-3.5" />
                          Enviar para Curadoria
                        </button>
                      )}
                      {course.status === "PUBLISHED" && (
                        <Link
                          href={`/cursos/${course.slug}`}
                          className="inline-flex items-center gap-1 rounded-md border border-border-warm px-3 py-2 text-xs font-medium text-[#475569] hover:text-oxford"
                        >
                          Página de venda
                          <ExternalLink className="h-3 w-3" />
                        </Link>
                      )}
                    </div>
                  </div>

                  {course.latestFeedback && (
                    <div className="mt-4 rounded-lg border border-border-warm bg-ivory p-3.5 text-xs text-[#475569]">
                      <span className="font-semibold text-oxford">
                        Último parecer da curadoria:
                      </span>{" "}
                      {course.latestFeedback}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ABA 2: DÚVIDAS DOS ALUNOS (Q&A) */}
      {tab === "QA" && (
        <div className="mt-6 space-y-4">
          {questions.length === 0 ? (
            <div className="academic-card rounded-xl p-10 text-center text-sm text-[#5A6577]">
              Nenhuma dúvida enviada pelos alunos até o momento.
            </div>
          ) : (
            questions.map((q) => (
              <div key={q.id} className="academic-card rounded-xl p-6 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={q.resolved ? "emerald" : "amber"}>
                        {q.resolved ? "Respondida" : "Aguardando resposta"}
                      </Badge>
                      <span className="text-xs text-[#5A6577]">
                        {q.courseTitle} · {q.lessonTitle}
                      </span>
                    </div>
                    <h3 className="mt-2 font-serif text-lg font-semibold text-oxford">
                      {q.title}
                    </h3>
                    <p className="mt-1 text-sm text-[#2D3748]">{q.body}</p>
                    <p className="mt-1.5 text-xs text-[#5A6577]">
                      Por <strong>{q.studentName}</strong> em{" "}
                      {formatDateBR(q.createdAt)}
                    </p>
                  </div>
                </div>

                {q.answers.length > 0 && (
                  <div className="space-y-2 border-l-2 border-gold pl-4">
                    {q.answers.map((ans) => (
                      <div
                        key={ans.id}
                        className="rounded-lg bg-ivory p-3 text-xs text-[#2D3748]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-oxford">
                            {ans.authorName}{" "}
                            {ans.isInstructor ? "· Docente" : ""}
                          </span>
                          <span className="text-[#5A6577]">
                            {formatDateBR(ans.createdAt)}
                          </span>
                        </div>
                        <p className="mt-1 leading-relaxed">{ans.body}</p>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex flex-col gap-2 border-t border-border-warm pt-4 sm:flex-row">
                  <input
                    type="text"
                    value={answerDrafts[q.id] || ""}
                    onChange={(e) =>
                      setAnswerDrafts((prev) => ({
                        ...prev,
                        [q.id]: e.target.value,
                      }))
                    }
                    placeholder="Escreva sua resposta pedagógica para o aluno..."
                    className="flex-1 rounded-md border border-border-warm bg-ivory/60 px-3.5 py-2 text-xs text-oxford"
                  />
                  <button
                    type="button"
                    disabled={busyId === q.id}
                    onClick={() => handleAnswerQuestion(q.id)}
                    className="rounded-md bg-oxford px-4 py-2 text-xs font-semibold text-white hover:bg-navy disabled:opacity-60"
                  >
                    {busyId === q.id ? "Enviando..." : "Responder aluno"}
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* ABA 3: AFILIADOS */}
      {tab === "AFFILIATES" && (
        <div className="mt-6 space-y-4">
          {affiliations.length === 0 ? (
            <div className="academic-card rounded-xl p-10 text-center text-sm text-[#5A6577]">
              Nenhuma solicitação de afiliação para seus cursos até o momento.
            </div>
          ) : (
            affiliations.map((aff) => {
              const meta =
                AFFILIATION_STATUS_META[aff.status as AffiliationStatus] ?? {
                  label: aff.status,
                  tone: "neutral" as const,
                };
              return (
                <div
                  key={aff.id}
                  className="academic-card flex flex-wrap items-start justify-between gap-4 rounded-xl p-5"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={meta.tone}>{meta.label}</Badge>
                      <span className="inline-flex items-center gap-1 text-xs font-mono text-[#5A6577]">
                        <Share2 className="h-3 w-3" />
                        {aff.trackingCode}
                      </span>
                    </div>
                    <h3 className="mt-2 text-base font-semibold text-oxford">
                      {aff.affiliateName}{" "}
                      <span className="text-xs font-normal text-[#5A6577]">
                        ({aff.affiliateEmail})
                      </span>
                    </h3>
                    <p className="text-xs font-medium text-gold-dark">
                      Curso: {aff.courseTitle}
                    </p>
                    {aff.channels && (
                      <p className="mt-1 text-xs text-[#5A6577]">
                        Canais: {aff.channels}
                      </p>
                    )}
                    {aff.requestNote && (
                      <p className="mt-1 text-xs text-[#475569]">
                        Mensagem: &ldquo;{aff.requestNote}&rdquo;
                      </p>
                    )}
                    <p className="mt-2 text-xs text-[#5A6577]">
                      {aff.clicksCount} cliques · {aff.salesCount} vendas geradas
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {aff.status !== "APPROVED" && (
                      <button
                        type="button"
                        disabled={busyId === aff.id}
                        onClick={() => reviewAffiliation(aff.id, "APPROVED")}
                        className="rounded-md bg-[#166534] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#14532D]"
                      >
                        Autorizar afiliação
                      </button>
                    )}
                    {aff.status === "PENDING" && (
                      <button
                        type="button"
                        disabled={busyId === aff.id}
                        onClick={() => reviewAffiliation(aff.id, "REJECTED")}
                        className="rounded-md border border-[#F3C6C6] bg-[#FDF2F2] px-3.5 py-2 text-xs font-semibold text-[#991B1B]"
                      >
                        Recusar
                      </button>
                    )}
                    {aff.status === "APPROVED" && (
                      <button
                        type="button"
                        disabled={busyId === aff.id}
                        onClick={() => reviewAffiliation(aff.id, "REVOKED")}
                        className="rounded-md border border-border-warm px-3 py-2 text-xs font-medium text-[#5A6577] hover:text-[#991B1B]"
                      >
                        Revogar
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* ABA 3: FINANCEIRO & REPASSES */}
      {tab === "FINANCE" && (
        <div className="mt-6 space-y-6">
          <div className="academic-card flex flex-col justify-between gap-4 rounded-xl p-6 sm:flex-row sm:items-end">
            <div className="flex-1">
              <p className="text-xs font-semibold uppercase tracking-wider text-gold-dark">
                Repasse de Saldo Disponível
              </p>
              <p className="mt-1 font-serif text-3xl font-semibold text-[#166534]">
                {formatBRL(stats.availableCents)}
              </p>
              <div className="mt-3 max-w-md">
                <label className="block text-xs font-semibold text-oxford">
                  Chave Pix para recebimento
                </label>
                <input
                  type="text"
                  value={pixKey}
                  onChange={(e) => setPixKey(e.target.value)}
                  className="mt-1 w-full rounded-md border border-border-warm bg-ivory/60 px-3 py-2 text-sm text-oxford"
                />
              </div>
            </div>
            <button
              type="button"
              disabled={stats.availableCents <= 0 || busyId === "payout"}
              onClick={handleRequestPayout}
              className="rounded-md bg-oxford px-5 py-2.5 text-sm font-semibold text-white hover:bg-navy disabled:opacity-50"
            >
              {busyId === "payout"
                ? "Processando repasse..."
                : "Solicitar repasse agora"}
            </button>
          </div>

          <div className="academic-card overflow-hidden rounded-xl">
            <div className="border-b border-border-warm px-6 py-4">
              <h2 className="text-lg font-semibold">
                Extrato Detalhado de Split
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-ivory text-xs uppercase tracking-wider text-[#5A6577]">
                  <tr>
                    <th className="px-5 py-3">Data</th>
                    <th className="px-5 py-3">Pedido / Aluno</th>
                    <th className="px-5 py-3">Descrição</th>
                    <th className="px-5 py-3">Split</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Valor</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-warm">
                  {ledger.map((row) => (
                    <tr key={row.id}>
                      <td className="px-5 py-3 text-xs text-[#5A6577]">
                        {formatDateBR(row.createdAt)}
                      </td>
                      <td className="px-5 py-3">
                        <p className="font-mono text-xs font-semibold text-oxford">
                          {row.orderNumber}
                        </p>
                        <p className="text-xs text-[#5A6577]">
                          {row.studentName}
                        </p>
                      </td>
                      <td className="px-5 py-3 text-xs text-[#2D3748]">
                        {row.description}
                      </td>
                      <td className="px-5 py-3 text-xs font-medium text-oxford">
                        {formatBps(row.shareBps)}
                      </td>
                      <td className="px-5 py-3">
                        <Badge
                          tone={
                            row.status === "PAID_OUT"
                              ? "emerald"
                              : row.status === "PENDING"
                              ? "amber"
                              : row.status === "CANCELED" ||
                                row.entryType === "REVERSAL"
                              ? "rose"
                              : "gold"
                          }
                        >
                          {row.status === "PAID_OUT"
                            ? "Repassado"
                            : row.status === "PENDING"
                            ? "Em retenção"
                            : row.status === "CANCELED"
                            ? "Cancelado"
                            : row.entryType === "REVERSAL"
                            ? "Estornado"
                            : "Disponível"}
                        </Badge>
                        {row.status === "PENDING" && (
                          <p className="mt-1 text-[11px] text-[#5A6577]">
                            Libera em {formatDateBR(row.availableAt)}
                          </p>
                        )}
                      </td>
                      <td
                        className={`px-5 py-3 text-right font-semibold ${
                          row.amountCents < 0
                            ? "text-[#991B1B]"
                            : "text-[#166534]"
                        }`}
                      >
                        {formatBRL(row.amountCents)}
                      </td>
                    </tr>
                  ))}
                  {ledger.length === 0 && (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-5 py-8 text-center text-sm text-[#5A6577]"
                      >
                        Nenhum lançamento registrado até o momento.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {payouts.length > 0 && (
            <div className="academic-card overflow-hidden rounded-xl">
              <div className="border-b border-border-warm px-6 py-4">
                <h2 className="text-lg font-semibold">Histórico de Repasses</h2>
              </div>
              <div className="divide-y divide-border-warm">
                {payouts.map((p) => (
                  <div
                    key={p.id}
                    className="flex flex-wrap items-center justify-between gap-2 px-6 py-3.5 text-sm"
                  >
                    <div>
                      <p className="font-mono text-xs font-semibold text-oxford">
                        {p.referenceCode}
                      </p>
                      <p className="text-xs text-[#5A6577]">
                        Pix: {p.pixKeyUsed} · {formatDateBR(p.createdAt)}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <Badge tone="emerald">Pago</Badge>
                      <span className="font-semibold text-oxford">
                        {formatBRL(p.amountCents)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
