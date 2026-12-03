"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Award,
  Plus,
  Send,
  FileText,
  ClipboardCheck,
  BookOpen,
  Pencil,
  Trash2,
} from "lucide-react";
import {
  COURSE_STATUS_META,
  formatDateBR,
  type CourseStatus,
} from "@/lib/domain/constants";
import { Badge } from "@/components/ui/Badge";
import { BRAND } from "@/config/brand";

interface CourseEditorProps {
  course: {
    id: string;
    slug: string;
    title: string;
    subtitle: string;
    description: string;
    syllabusSummary: string;
    workloadHours: number;
    priceCents: number;
    status: string;
    minQuizScore: number;
    allowAffiliates: boolean;
    certAccentColor: string;
    certTitleOverride: string;
    certDescriptionText: string;
    certSignatureName: string;
    certSignatureRole: string;
  };
  modules: Array<{
    id: string;
    title: string;
    lessons: Array<{
      id: string;
      title: string;
      durationMinutes: number;
      resourcesCount: number;
      resources: Array<{ id: string; title: string; fileName: string }>;
    }>;
    quiz: {
      id: string;
      title: string;
      passingScore: number;
      questionsCount: number;
      questions: Array<{ id: string; prompt: string }>;
    } | null;
  }>;
  reviewLogs: Array<{
    id: string;
    decision: string;
    feedback: string;
    reviewerName: string;
    createdAt: string;
  }>;
}

export function CourseEditorClient({
  course,
  modules,
  reviewLogs,
}: CourseEditorProps) {
  const router = useRouter();
  const [tab, setTab] = useState<
    "CURRICULUM" | "GENERAL" | "CERTIFICATE" | "CURATION"
  >("CURRICULUM");
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Dados Gerais & Preço
  const [courseTitle, setCourseTitle] = useState(course.title);
  const [courseSubtitle, setCourseSubtitle] = useState(course.subtitle);
  const [courseDescription, setCourseDescription] = useState(course.description);
  const [courseSyllabus, setCourseSyllabus] = useState(course.syllabusSummary);
  const [courseWorkload, setCourseWorkload] = useState(course.workloadHours);
  const [coursePriceReais, setCoursePriceReais] = useState(
    (course.priceCents / 100).toFixed(2).replace(".", ",")
  );
  const [allowAffiliates, setAllowAffiliates] = useState(course.allowAffiliates);

  // Edição inline e confirmação inline de exclusão
  const [editingItem, setEditingItem] = useState<{
    type: "MODULE" | "LESSON";
    id: string;
    title: string;
    durationMinutes?: number;
  } | null>(null);
  const [pendingDelete, setPendingDelete] = useState<{
    type: "MODULE" | "LESSON" | "RESOURCE" | "QUIZ_QUESTION";
    id: string;
    label: string;
  } | null>(null);

  // Novo módulo
  const [newModTitle, setNewModTitle] = useState("");
  // Nova aula
  const [lessonModId, setLessonModId] = useState(modules[0]?.id || "");
  const [lessonTitle, setLessonTitle] = useState("");
  const [lessonSummary, setLessonSummary] = useState("");
  const [lessonDuration, setLessonDuration] = useState(25);
  // Novo PDF
  const [pdfLessonId, setPdfLessonId] = useState(
    modules[0]?.lessons[0]?.id || ""
  );
  const [pdfTitle, setPdfTitle] = useState("");
  const [pdfContent, setPdfContent] = useState("");
  // Nova questão de quiz
  const [quizModId, setQuizModId] = useState(modules[0]?.id || "");
  const [quizTitle, setQuizTitle] = useState("Avaliação do Módulo");
  const [quizPrompt, setQuizPrompt] = useState("");
  const [optCorrect, setOptCorrect] = useState("");
  const [optWrong, setOptWrong] = useState("");

  // Certificado personalizado pelo professor
  const [certAccentColor, setCertAccentColor] = useState(course.certAccentColor);
  const [certTitleOverride, setCertTitleOverride] = useState(
    course.certTitleOverride
  );
  const [certDescriptionText, setCertDescriptionText] = useState(
    course.certDescriptionText
  );
  const [certSignatureName, setCertSignatureName] = useState(
    course.certSignatureName
  );
  const [certSignatureRole, setCertSignatureRole] = useState(
    course.certSignatureRole
  );
  const [minQuizScore, setMinQuizScore] = useState(course.minQuizScore);

  const meta = COURSE_STATUS_META[course.status as CourseStatus] ?? {
    label: course.status,
    tone: "neutral" as const,
  };

  async function postContent(payload: Record<string, unknown>, okMsg: string) {
    setBusy(true);
    setMessage(null);
    const res = await fetch(`/api/instructor/courses/${course.id}/content`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) {
      setMessage(data.error || "Erro ao salvar conteúdo.");
      return false;
    }
    setMessage(okMsg);
    router.refresh();
    return true;
  }

  async function saveCertificateSettings(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    const res = await fetch("/api/instructor/courses", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        courseId: course.id,
        certAccentColor,
        certTitleOverride,
        certDescriptionText,
        certSignatureName,
        certSignatureRole,
        minQuizScore: Number(minQuizScore),
      }),
    });
    const data = await res.json();
    setBusy(false);
    if (res.ok) {
      setMessage(
        data.message || "Personalização do certificado salva com sucesso!"
      );
      router.refresh();
    } else {
      setMessage(data.error || "Erro ao salvar personalização.");
    }
  }

  async function saveGeneralSettings(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    const parsedPrice = Math.round(
      Number(coursePriceReais.replace(/\./g, "").replace(",", ".")) * 100
    );
    const res = await fetch("/api/instructor/courses", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        courseId: course.id,
        title: courseTitle,
        subtitle: courseSubtitle,
        description: courseDescription,
        syllabusSummary: courseSyllabus,
        workloadHours: Number(courseWorkload),
        priceCents: Number.isFinite(parsedPrice) ? parsedPrice : course.priceCents,
        allowAffiliates,
      }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) {
      setMessage(data.error || "Erro ao atualizar dados do curso.");
      return;
    }
    setMessage(data.message || "Dados gerais do curso atualizados!");
    router.refresh();
  }

  async function saveInlineEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingItem) return;
    setBusy(true);
    setMessage(null);
    const res = await fetch(`/api/instructor/courses/${course.id}/content`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(editingItem),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) {
      setMessage(data.error || "Erro ao salvar edição.");
      return;
    }
    setEditingItem(null);
    setMessage("Item atualizado com sucesso!");
    router.refresh();
  }

  async function confirmDeleteItem() {
    if (!pendingDelete) return;
    setBusy(true);
    setMessage(null);
    const res = await fetch(`/api/instructor/courses/${course.id}/content`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: pendingDelete.type, id: pendingDelete.id }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) {
      setMessage(data.error || "Erro ao remover item.");
      return;
    }
    setPendingDelete(null);
    setMessage("Item removido com sucesso!");
    router.refresh();
  }

  async function submitCuration() {
    setBusy(true);
    const res = await fetch("/api/instructor/courses", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        courseId: course.id,
        action: "SUBMIT_FOR_REVIEW",
      }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) {
      setMessage(data.error || "Erro ao enviar para curadoria.");
      return;
    }
    setMessage("Curso enviado para avaliação da curadoria acadêmica!");
    router.refresh();
  }

  const allLessons = modules.flatMap((m) =>
    m.lessons.map((l) => ({ id: l.id, label: `${m.title} — ${l.title}` }))
  );

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border-warm pb-6">
        <div>
          <div className="flex items-center gap-2">
            <Badge tone={meta.tone}>{meta.label}</Badge>
            <span className="text-xs text-[#5A6577]">
              {course.workloadHours}h certificadas
            </span>
          </div>
          <h1 className="mt-2 text-3xl font-semibold">{course.title}</h1>
        </div>
        {(course.status === "DRAFT" ||
          course.status === "CHANGES_REQUESTED" ||
          course.status === "REJECTED") && (
          <button
            type="button"
            disabled={busy}
            onClick={submitCuration}
            className="inline-flex items-center gap-2 rounded-md bg-oxford px-4 py-2.5 text-xs font-semibold text-white hover:bg-navy"
          >
            <Send className="h-3.5 w-3.5" />
            Enviar para Curadoria
          </button>
        )}
      </div>

      {message && (
        <div className="mt-5 rounded-lg border border-[#E3CFA9] bg-gold-soft px-4 py-3 text-sm text-[#7A5B22]">
          {message}
        </div>
      )}

      <div className="mt-6 flex flex-wrap gap-2 border-b border-border-warm">
        {[
          { id: "CURRICULUM" as const, label: "Módulos, Aulas, PDFs & Quizzes" },
          { id: "GENERAL" as const, label: "Dados Gerais & Preço" },
          { id: "CERTIFICATE" as const, label: "Personalizar Certificado" },
          {
            id: "CURATION" as const,
            label: `Histórico de Curadoria (${reviewLogs.length})`,
          },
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

      {/* ABA 1: CONTEÚDO */}
      {tab === "CURRICULUM" && (
        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            <h2 className="text-xl font-semibold">Estrutura atual</h2>
            {pendingDelete && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#F3C6C6] bg-[#FDF2F2] px-4 py-3 text-xs text-[#991B1B]">
                <span>
                  Confirmar exclusão de <strong>{pendingDelete.label}</strong>?
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={confirmDeleteItem}
                    className="rounded bg-[#991B1B] px-3 py-1 font-semibold text-white hover:bg-[#7F1D1D] disabled:opacity-50"
                  >
                    {busy ? "Removendo..." : "Sim, excluir"}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setPendingDelete(null)}
                    className="rounded border border-[#F3C6C6] bg-white px-3 py-1 font-medium text-[#5A6577]"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            )}
            {editingItem && (
              <form
                onSubmit={saveInlineEdit}
                className="rounded-xl border border-gold bg-gold-soft/60 p-4 space-y-3"
              >
                <p className="text-xs font-semibold uppercase tracking-wider text-gold-dark">
                  Editando {editingItem.type === "MODULE" ? "Módulo" : "Aula"}
                </p>
                <input
                  required
                  value={editingItem.title}
                  onChange={(e) =>
                    setEditingItem({ ...editingItem, title: e.target.value })
                  }
                  className="w-full rounded-md border border-border-warm bg-white px-3 py-2 text-sm text-oxford"
                />
                {editingItem.type === "LESSON" && (
                  <div className="flex items-center gap-2">
                    <label className="text-xs text-[#5A6577]">Duração (min):</label>
                    <input
                      type="number"
                      min={1}
                      max={360}
                      value={editingItem.durationMinutes ?? 20}
                      onChange={(e) =>
                        setEditingItem({
                          ...editingItem,
                          durationMinutes: Number(e.target.value),
                        })
                      }
                      className="w-24 rounded-md border border-border-warm bg-white px-2.5 py-1.5 text-xs"
                    />
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <button
                    type="submit"
                    disabled={busy}
                    className="rounded-md bg-oxford px-3.5 py-1.5 text-xs font-semibold text-white"
                  >
                    Salvar alteração
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingItem(null)}
                    className="rounded-md border border-border-warm bg-white px-3.5 py-1.5 text-xs font-medium text-[#5A6577]"
                  >
                    Cancelar
                  </button>
                </div>
              </form>
            )}
            {modules.map((m) => (
              <div key={m.id} className="academic-card rounded-xl p-5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-serif text-lg font-semibold text-oxford">
                    {m.title}
                  </h3>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      title="Renomear módulo"
                      onClick={() =>
                        setEditingItem({
                          type: "MODULE",
                          id: m.id,
                          title: m.title,
                        })
                      }
                      className="rounded p-1 text-[#5A6577] hover:bg-ivory hover:text-oxford"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      title="Excluir módulo"
                      disabled={busy}
                      onClick={() =>
                        setPendingDelete({
                          type: "MODULE",
                          id: m.id,
                          label: m.title,
                        })
                      }
                      className="rounded p-1 text-[#5A6577] hover:bg-[#FDF2F2] hover:text-[#991B1B]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <ul className="mt-3 space-y-2 text-sm">
                  {m.lessons.map((l) => (
                    <li
                      key={l.id}
                      className="rounded-md bg-ivory px-3 py-2 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-2 text-oxford">
                          <BookOpen className="h-3.5 w-3.5 shrink-0 text-gold-dark" />
                          {l.title}
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-[#5A6577]">
                            {l.durationMinutes} min · {l.resourcesCount} PDF(s)
                          </span>
                          <button
                            type="button"
                            title="Editar aula"
                            onClick={() =>
                              setEditingItem({
                                type: "LESSON",
                                id: l.id,
                                title: l.title,
                                durationMinutes: l.durationMinutes,
                              })
                            }
                            className="rounded p-1 text-[#5A6577] hover:bg-white hover:text-oxford"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            title="Excluir aula"
                            disabled={busy}
                            onClick={() =>
                              setPendingDelete({
                                type: "LESSON",
                                id: l.id,
                                label: l.title,
                              })
                            }
                            className="rounded p-1 text-[#5A6577] hover:bg-[#FDF2F2] hover:text-[#991B1B]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                      {l.resources.length > 0 && (
                        <ul className="space-y-1 pl-5">
                          {l.resources.map((res) => (
                            <li
                              key={res.id}
                              className="flex items-center justify-between gap-2 text-xs text-[#5A6577]"
                            >
                              <span className="inline-flex items-center gap-1.5 truncate">
                                <FileText className="h-3 w-3 shrink-0 text-gold-dark" />
                                {res.title}
                              </span>
                              <button
                                type="button"
                                title="Excluir PDF"
                                disabled={busy}
                                onClick={() =>
                                  setPendingDelete({
                                    type: "RESOURCE",
                                    id: res.id,
                                    label: `PDF "${res.title}"`,
                                  })
                                }
                                className="rounded p-0.5 text-[#5A6577] hover:text-[#991B1B]"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </li>
                  ))}
                </ul>
                {m.quiz && (
                  <div className="mt-3 rounded-md border border-border-warm bg-[#FAF8F3] p-3">
                    <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-gold-dark">
                      <ClipboardCheck className="h-4 w-4" />
                      {m.quiz.title} ({m.quiz.questionsCount} questões · mínima{" "}
                      {m.quiz.passingScore}%)
                    </p>
                    {m.quiz.questions.length > 0 && (
                      <ul className="mt-2 space-y-1.5 text-xs text-[#475569]">
                        {m.quiz.questions.map((q, idx) => (
                          <li
                            key={q.id}
                            className="flex items-start justify-between gap-2"
                          >
                            <span className="line-clamp-2">
                              {idx + 1}. {q.prompt}
                            </span>
                            <button
                              type="button"
                              title="Excluir questão"
                              disabled={busy}
                              onClick={() =>
                                setPendingDelete({
                                  type: "QUIZ_QUESTION",
                                  id: q.id,
                                  label: `Questão ${idx + 1}`,
                                })
                              }
                              className="shrink-0 rounded p-0.5 text-[#5A6577] hover:text-[#991B1B]"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="space-y-5 lg:col-span-5">
            {/* Novo módulo */}
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const ok = await postContent(
                  { type: "MODULE", title: newModTitle },
                  "Módulo adicionado!"
                );
                if (ok) setNewModTitle("");
              }}
              className="academic-card space-y-3 rounded-xl p-5"
            >
              <h3 className="flex items-center gap-1.5 font-sans text-sm font-semibold text-oxford">
                <Plus className="h-4 w-4 text-gold-dark" />
                Adicionar Módulo
              </h3>
              <input
                required
                value={newModTitle}
                onChange={(e) => setNewModTitle(e.target.value)}
                placeholder="Ex.: Módulo 2 — Estudos de Caso"
                className="w-full rounded-md border border-border-warm bg-ivory/60 px-3 py-2 text-sm"
              />
              <button
                type="submit"
                disabled={busy}
                className="rounded-md bg-oxford px-4 py-2 text-xs font-semibold text-white"
              >
                Salvar módulo
              </button>
            </form>

            {/* Nova aula */}
            {modules.length > 0 && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const ok = await postContent(
                    {
                      type: "LESSON",
                      moduleId: lessonModId || modules[0].id,
                      title: lessonTitle,
                      summary: lessonSummary,
                      durationMinutes: Number(lessonDuration),
                    },
                    "Aula publicada! Alunos matriculados receberam notificação por e-mail."
                  );
                  if (ok) {
                    setLessonTitle("");
                    setLessonSummary("");
                  }
                }}
                className="academic-card space-y-3 rounded-xl p-5"
              >
                <h3 className="flex items-center gap-1.5 font-sans text-sm font-semibold text-oxford">
                  <Plus className="h-4 w-4 text-gold-dark" />
                  Adicionar Videoaula Protegida
                </h3>
                <select
                  value={lessonModId || modules[0].id}
                  onChange={(e) => setLessonModId(e.target.value)}
                  className="w-full rounded-md border border-border-warm bg-ivory/60 px-3 py-2 text-xs"
                >
                  {modules.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.title}
                    </option>
                  ))}
                </select>
                <input
                  required
                  value={lessonTitle}
                  onChange={(e) => setLessonTitle(e.target.value)}
                  placeholder="Título da aula"
                  className="w-full rounded-md border border-border-warm bg-ivory/60 px-3 py-2 text-sm"
                />
                <input
                  value={lessonSummary}
                  onChange={(e) => setLessonSummary(e.target.value)}
                  placeholder="Resumo da aula"
                  className="w-full rounded-md border border-border-warm bg-ivory/60 px-3 py-2 text-sm"
                />
                <input
                  type="number"
                  min={5}
                  value={lessonDuration}
                  onChange={(e) => setLessonDuration(Number(e.target.value))}
                  className="w-full rounded-md border border-border-warm bg-ivory/60 px-3 py-2 text-sm"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-md bg-oxford px-4 py-2 text-xs font-semibold text-white"
                >
                  Publicar aula
                </button>
              </form>
            )}

            {/* Material PDF */}
            {allLessons.length > 0 && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const ok = await postContent(
                    {
                      type: "RESOURCE",
                      lessonId: pdfLessonId || allLessons[0].id,
                      title: pdfTitle,
                      content: pdfContent,
                    },
                    "Material complementar PDF adicionado à aula!"
                  );
                  if (ok) {
                    setPdfTitle("");
                    setPdfContent("");
                  }
                }}
                className="academic-card space-y-3 rounded-xl p-5"
              >
                <h3 className="flex items-center gap-1.5 font-sans text-sm font-semibold text-oxford">
                  <FileText className="h-4 w-4 text-gold-dark" />
                  Anexar Material Complementar (PDF)
                </h3>
                <select
                  value={pdfLessonId || allLessons[0].id}
                  onChange={(e) => setPdfLessonId(e.target.value)}
                  className="w-full rounded-md border border-border-warm bg-ivory/60 px-3 py-2 text-xs"
                >
                  {allLessons.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.label}
                    </option>
                  ))}
                </select>
                <input
                  required
                  value={pdfTitle}
                  onChange={(e) => setPdfTitle(e.target.value)}
                  placeholder="Título da apostila / PDF"
                  className="w-full rounded-md border border-border-warm bg-ivory/60 px-3 py-2 text-sm"
                />
                <textarea
                  required
                  rows={3}
                  value={pdfContent}
                  onChange={(e) => setPdfContent(e.target.value)}
                  placeholder="Conteúdo da apostila ou referências bibliográficas..."
                  className="w-full rounded-md border border-border-warm bg-ivory/60 px-3 py-2 text-sm"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-md bg-oxford px-4 py-2 text-xs font-semibold text-white"
                >
                  Anexar PDF
                </button>
              </form>
            )}

            {/* Questionário */}
            {modules.length > 0 && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const ok = await postContent(
                    {
                      type: "QUIZ",
                      moduleId: quizModId || modules[0].id,
                      title: quizTitle,
                      prompt: quizPrompt,
                      options: [
                        { label: optCorrect, isCorrect: true },
                        { label: optWrong, isCorrect: false },
                      ],
                    },
                    "Questão avaliativa adicionada ao módulo!"
                  );
                  if (ok) {
                    setQuizPrompt("");
                    setOptCorrect("");
                    setOptWrong("");
                  }
                }}
                className="academic-card space-y-3 rounded-xl p-5"
              >
                <h3 className="flex items-center gap-1.5 font-sans text-sm font-semibold text-oxford">
                  <ClipboardCheck className="h-4 w-4 text-gold-dark" />
                  Adicionar Questão ao Quiz do Módulo
                </h3>
                <select
                  value={quizModId || modules[0].id}
                  onChange={(e) => setQuizModId(e.target.value)}
                  className="w-full rounded-md border border-border-warm bg-ivory/60 px-3 py-2 text-xs"
                >
                  {modules.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.title}
                    </option>
                  ))}
                </select>
                <input
                  required
                  value={quizTitle}
                  onChange={(e) => setQuizTitle(e.target.value)}
                  placeholder="Título da avaliação"
                  className="w-full rounded-md border border-border-warm bg-ivory/60 px-3 py-2 text-sm"
                />
                <input
                  required
                  value={quizPrompt}
                  onChange={(e) => setQuizPrompt(e.target.value)}
                  placeholder="Enunciado da questão"
                  className="w-full rounded-md border border-border-warm bg-ivory/60 px-3 py-2 text-sm"
                />
                <input
                  required
                  value={optCorrect}
                  onChange={(e) => setOptCorrect(e.target.value)}
                  placeholder="Alternativa correta"
                  className="w-full rounded-md border border-[#BBE0C8] bg-[#ECF7F0]/40 px-3 py-2 text-sm"
                />
                <input
                  required
                  value={optWrong}
                  onChange={(e) => setOptWrong(e.target.value)}
                  placeholder="Alternativa distratora (incorreta)"
                  className="w-full rounded-md border border-border-warm bg-ivory/60 px-3 py-2 text-sm"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-md bg-oxford px-4 py-2 text-xs font-semibold text-white"
                >
                  Adicionar questão
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* ABA: DADOS GERAIS & PREÇO */}
      {tab === "GENERAL" && (
        <form
          onSubmit={saveGeneralSettings}
          className="academic-card mt-6 max-w-3xl space-y-4 rounded-xl p-6"
        >
          <div>
            <h2 className="text-xl font-semibold">Dados Gerais, Ementa & Preço</h2>
            {course.status === "PUBLISHED" && (
              <p className="mt-1 rounded-md border border-[#F0D7A7] bg-[#FEF7E6] px-3 py-2 text-xs text-[#92540B]">
                Este curso está publicado: alterações em <strong>preço</strong>,{" "}
                <strong>carga horária</strong> ou <strong>ementa</strong> serão
                encaminhadas para re-curadoria sem tirar o curso do ar.
              </p>
            )}
          </div>

          <div>
            <label className="text-xs font-semibold text-oxford">Título do curso</label>
            <input
              required
              minLength={5}
              value={courseTitle}
              onChange={(e) => setCourseTitle(e.target.value)}
              className="mt-1 w-full rounded-md border border-border-warm bg-ivory/60 px-3 py-2 text-sm text-oxford"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-oxford">Subtítulo</label>
            <input
              required
              minLength={10}
              value={courseSubtitle}
              onChange={(e) => setCourseSubtitle(e.target.value)}
              className="mt-1 w-full rounded-md border border-border-warm bg-ivory/60 px-3 py-2 text-sm text-oxford"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-oxford">Descrição completa</label>
            <textarea
              required
              minLength={20}
              rows={4}
              value={courseDescription}
              onChange={(e) => setCourseDescription(e.target.value)}
              className="mt-1 w-full rounded-md border border-border-warm bg-ivory/60 px-3 py-2 text-sm text-oxford"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-oxford">
              Ementa resumida / objetivos de aprendizagem
            </label>
            <textarea
              required
              minLength={10}
              rows={3}
              value={courseSyllabus}
              onChange={(e) => setCourseSyllabus(e.target.value)}
              className="mt-1 w-full rounded-md border border-border-warm bg-ivory/60 px-3 py-2 text-sm text-oxford"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="text-xs font-semibold text-oxford">
                Preço (R$)
              </label>
              <input
                required
                value={coursePriceReais}
                onChange={(e) => setCoursePriceReais(e.target.value)}
                placeholder="497,00"
                className="mt-1 w-full rounded-md border border-border-warm bg-ivory/60 px-3 py-2 text-sm text-oxford"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-oxford">
                Carga horária certificada (horas)
              </label>
              <input
                type="number"
                required
                min={1}
                max={600}
                value={courseWorkload}
                onChange={(e) => setCourseWorkload(Number(e.target.value))}
                className="mt-1 w-full rounded-md border border-border-warm bg-ivory/60 px-3 py-2 text-sm text-oxford"
              />
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-sm text-oxford">
            <input
              type="checkbox"
              checked={allowAffiliates}
              onChange={(e) => setAllowAffiliates(e.target.checked)}
              className="h-4 w-4 accent-oxford"
            />
            Permitir solicitações de revendedores (afiliados) para este curso
          </label>

          <button
            type="submit"
            disabled={busy}
            className="rounded-md bg-oxford px-5 py-2.5 text-xs font-semibold text-white hover:bg-navy disabled:opacity-60"
          >
            {busy ? "Salvando..." : "Salvar dados gerais"}
          </button>
        </form>
      )}

      {/* ABA 2: PERSONALIZAÇÃO DO CERTIFICADO */}
      {tab === "CERTIFICATE" && (
        <div className="mt-6 grid gap-8 lg:grid-cols-12">
          <form
            onSubmit={saveCertificateSettings}
            className="academic-card space-y-4 rounded-xl p-6 lg:col-span-5"
          >
            <h2 className="flex items-center gap-2 text-xl font-semibold">
              <Award className="h-5 w-5 text-gold-dark" />
              Personalizar Certificado
            </h2>
            <div>
              <label className="block text-xs font-semibold uppercase text-oxford">
                Cor institucional da moldura
              </label>
              <div className="mt-2 flex items-center gap-2">
                {["#B08942", "#0F1E36", "#166534", "#7C2D12", "#334155"].map(
                  (hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setCertAccentColor(hex)}
                      style={{ backgroundColor: hex }}
                      className={`h-8 w-8 rounded-full border-2 ${
                        certAccentColor === hex
                          ? "border-oxford scale-110"
                          : "border-white"
                      }`}
                    />
                  )
                )}
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase text-oxford">
                Nota mínima nas avaliações (%)
              </label>
              <input
                type="number"
                min={0}
                max={100}
                value={minQuizScore}
                onChange={(e) => setMinQuizScore(Number(e.target.value))}
                className="mt-1 w-full rounded-md border border-border-warm bg-ivory/60 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase text-oxford">
                Título exibido no certificado (opcional)
              </label>
              <input
                value={certTitleOverride}
                onChange={(e) => setCertTitleOverride(e.target.value)}
                placeholder={course.title}
                className="mt-1 w-full rounded-md border border-border-warm bg-ivory/60 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase text-oxford">
                Texto complementar de certificação
              </label>
              <textarea
                rows={3}
                value={certDescriptionText}
                onChange={(e) => setCertDescriptionText(e.target.value)}
                placeholder="por concluir com aproveitamento o curso de formação continuada..."
                className="mt-1 w-full rounded-md border border-border-warm bg-ivory/60 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase text-oxford">
                Nome na assinatura
              </label>
              <input
                value={certSignatureName}
                onChange={(e) => setCertSignatureName(e.target.value)}
                className="mt-1 w-full rounded-md border border-border-warm bg-ivory/60 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase text-oxford">
                Cargo / Titulação abaixo da assinatura
              </label>
              <input
                value={certSignatureRole}
                onChange={(e) => setCertSignatureRole(e.target.value)}
                className="mt-1 w-full rounded-md border border-border-warm bg-ivory/60 px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-md bg-oxford px-4 py-2.5 text-sm font-semibold text-white hover:bg-navy"
            >
              Salvar personalização
            </button>
          </form>

          {/* Pré-visualização ao vivo do Certificado */}
          <div className="lg:col-span-7">
            <div
              className="rounded-xl bg-white p-8 shadow-md border-4"
              style={{ borderColor: certAccentColor }}
            >
              <div className="border border-border-warm p-6 text-center">
                <p
                  className="text-xs font-semibold uppercase tracking-[0.22em]"
                  style={{ color: certAccentColor }}
                >
                  {BRAND.name} · Certificado Digital
                </p>
                <h3 className="mt-3 font-serif text-3xl font-semibold text-oxford">
                  Certificado de Conclusão
                </h3>
                <p className="mt-4 text-xs uppercase tracking-widest text-[#5A6577]">
                  Certificamos que
                </p>
                <p className="mt-1 font-serif text-2xl italic text-oxford">
                  Nome do Aluno Concluinte
                </p>
                <p className="mx-auto mt-3 max-w-lg text-xs leading-relaxed text-[#475569]">
                  {certDescriptionText ||
                    `concluiu com aproveitamento integral o curso "${
                      certTitleOverride || course.title
                    }", com carga horária total de ${
                      course.workloadHours
                    } horas e aprovação mínima de ${minQuizScore}%.`}
                </p>

                <div className="mt-8 flex items-end justify-between border-t border-border-warm pt-5 text-left">
                  <div>
                    <p className="font-serif text-base font-semibold text-oxford">
                      {certSignatureName}
                    </p>
                    <p className="text-[11px] text-[#5A6577]">
                      {certSignatureRole}
                    </p>
                  </div>
                  <div className="text-right text-[10px] text-[#5A6577]">
                    <p className="font-mono font-semibold text-oxford">
                      VER-2026-PREVIEW
                    </p>
                    <p>Validável via QR Code</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ABA 3: HISTÓRICO DE CURADORIA */}
      {tab === "CURATION" && (
        <div className="mt-6 space-y-3">
          {reviewLogs.length === 0 ? (
            <div className="academic-card rounded-xl p-8 text-sm text-[#5A6577]">
              Nenhum registro de curadoria ainda. Envie o curso quando estiver
              pronto para revisão.
            </div>
          ) : (
            reviewLogs.map((log) => (
              <div key={log.id} className="academic-card rounded-xl p-5">
                <div className="flex items-center justify-between text-xs text-[#5A6577]">
                  <span className="font-semibold text-oxford">
                    {log.decision} · {log.reviewerName}
                  </span>
                  <span>{formatDateBR(log.createdAt)}</span>
                </div>
                <p className="mt-2 text-sm text-[#2D3748]">{log.feedback}</p>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
