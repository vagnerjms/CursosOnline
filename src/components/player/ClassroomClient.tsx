"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Play,
  Pause,
  CheckCircle2,
  Circle,
  FileText,
  Download,
  ClipboardCheck,
  Award,
  Shield,
  Star,
  Volume2,
  Maximize2,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";

interface ClassroomLesson {
  id: string;
  title: string;
  summary: string | null;
  contentMarkdown: string | null;
  durationMinutes: number;
  streamUrl: string;
  protectionMode: string;
  resources: Array<{
    id: string;
    title: string;
    fileName: string;
    fileSize: string | null;
  }>;
}

interface ClassroomQuiz {
  id: string;
  title: string;
  description: string | null;
  passingScore: number;
  required: boolean;
  questions: Array<{
    id: string;
    prompt: string;
    options: Array<{ id: string; label: string }>;
  }>;
}

interface ClassroomModule {
  id: string;
  title: string;
  description: string | null;
  lessons: ClassroomLesson[];
  quiz: ClassroomQuiz | null;
}

interface ClassroomProps {
  enrollmentId: string;
  course: {
    id: string;
    slug: string;
    title: string;
    area: string;
    minQuizScore: number;
  };
  student: { name: string; email: string };
  modules: ClassroomModule[];
  initialCompletedLessonIds: string[];
  initialBestQuizScores: Record<string, number>;
  initialProgressPercent: number;
  initialCertificateCode: string | null;
  initialRating: { rating: number; comment: string } | null;
}

export function ClassroomClient({
  enrollmentId,
  course,
  student,
  modules,
  initialCompletedLessonIds,
  initialBestQuizScores,
  initialProgressPercent,
  initialCertificateCode,
  initialRating,
}: ClassroomProps) {
  const router = useRouter();
  const playerContainerRef = useRef<HTMLDivElement>(null);

  type TimelineItem =
    | { type: "LESSON"; lesson: ClassroomLesson; moduleTitle: string }
    | { type: "QUIZ"; quiz: ClassroomQuiz; moduleTitle: string };

  const timelineItems = useMemo<TimelineItem[]>(() => {
    const items: TimelineItem[] = [];
    for (const mod of modules) {
      for (const lesson of mod.lessons) {
        items.push({ type: "LESSON", lesson, moduleTitle: mod.title });
      }
      if (mod.quiz) {
        items.push({ type: "QUIZ", quiz: mod.quiz, moduleTitle: mod.title });
      }
    }
    return items;
  }, [modules]);

  const totalLessons = useMemo(
    () => modules.reduce((sum, m) => sum + m.lessons.length, 0),
    [modules]
  );
  const requiredQuizzes = useMemo(
    () =>
      modules
        .map((m) => m.quiz)
        .filter((q): q is ClassroomQuiz => Boolean(q && q.required)),
    [modules]
  );

  const [activeView, setActiveView] = useState<TimelineItem | null>(
    timelineItems[0] ?? null
  );

  const [completedIds, setCompletedIds] = useState<string[]>(
    initialCompletedLessonIds
  );
  const [bestQuizScores, setBestQuizScores] = useState<Record<string, number>>(
    initialBestQuizScores
  );
  const [progressPercent, setProgressPercent] = useState(
    initialProgressPercent
  );
  const [certificateCode, setCertificateCode] = useState<string | null>(
    initialCertificateCode
  );
  const [certAlert, setCertAlert] = useState<string | null>(null);

  // Estado do player protegido
  const [playing, setPlaying] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [streamVerified, setStreamVerified] = useState(false);
  const [watermarkText, setWatermarkText] = useState(
    `${student.name} · ${student.email}`
  );
  const [watermarkPos, setWatermarkPos] = useState({ top: 14, left: 8 });

  // Estado do Espaço de Dúvidas (Q&A) da aula ativa
  interface LessonQuestionItem {
    id: string;
    title: string;
    body: string;
    resolved: boolean;
    studentName: string;
    createdAt: string;
    answers: Array<{
      id: string;
      body: string;
      isInstructor: boolean;
      authorName: string;
      createdAt: string;
    }>;
  }
  const [lessonQuestions, setLessonQuestions] = useState<LessonQuestionItem[]>([]);
  const [questionTitle, setQuestionTitle] = useState("");
  const [questionBody, setQuestionBody] = useState("");
  const [questionFeedback, setQuestionFeedback] = useState<string | null>(null);
  const [submittingQuestion, setSubmittingQuestion] = useState(false);

  // Estado do Quiz
  const [quizAnswers, setQuizAnswers] = useState<Record<string, string>>({});
  const [quizResult, setQuizResult] = useState<{
    scorePercent: number;
    passed: boolean;
    passingScore: number;
    feedback: Array<{
      questionId: string;
      isCorrect: boolean;
      explanation: string | null;
    }>;
  } | null>(null);
  const [submittingQuiz, setSubmittingQuiz] = useState(false);

  // Estado da avaliação do curso
  const [ratingStars, setRatingStars] = useState(initialRating?.rating ?? 5);
  const [ratingComment, setRatingComment] = useState(
    initialRating?.comment ?? ""
  );
  const [ratingSaved, setRatingSaved] = useState(false);

  // Valida sessão assinada HMAC e carrega dúvidas (Q&A) ao trocar de aula
  useEffect(() => {
    if (!activeView || activeView.type !== "LESSON") return;
    let cancelled = false;

    fetch(activeView.lesson.streamUrl)
      .then((res) => res.json())
      .then((data) => {
        if (!cancelled && data.authorized) {
          setStreamVerified(true);
          if (data.protection?.watermarkText) {
            setWatermarkText(data.protection.watermarkText);
          }
        }
      })
      .catch(() => {});

    fetch(`/api/lessons/${activeView.lesson.id}/questions`)
      .then((res) => res.json())
      .then((data) => {
        if (!cancelled && Array.isArray(data.questions)) {
          setLessonQuestions(data.questions);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [activeView]);

  // Avança linha do tempo da aula e reposiciona marca d'água anti-pirataria
  useEffect(() => {
    if (!playing || !activeView || activeView.type !== "LESSON") return;
    const totalSec = activeView.lesson.durationMinutes * 60;
    const timer = setInterval(() => {
      setElapsedSec((prev) => {
        const next = prev + speed;
        if (next >= totalSec) {
          setPlaying(false);
          return totalSec;
        }
        return next;
      });
    }, 1000);

    const wmTimer = setInterval(() => {
      setWatermarkPos({
        top: 10 + Math.floor(Math.random() * 68),
        left: 6 + Math.floor(Math.random() * 52),
      });
    }, 6000);

    return () => {
      clearInterval(timer);
      clearInterval(wmTimer);
    };
  }, [playing, speed, activeView]);

  async function toggleLessonComplete(lessonId: string) {
    const alreadyDone = completedIds.includes(lessonId);
    const nextDone = !alreadyDone;

    const res = await fetch("/api/student/progress", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        enrollmentId,
        lessonId,
        completed: nextDone,
        watchedSeconds: Math.round(elapsedSec),
      }),
    });

    const data = await res.json();
    if (!res.ok) return;

    setCompletedIds((prev) =>
      nextDone ? [...new Set([...prev, lessonId])] : prev.filter((id) => id !== lessonId)
    );

    if (data.eligibility) {
      setProgressPercent(data.eligibility.progressPercent);
    }

    if (data.certificate?.verificationCode) {
      setCertificateCode(data.certificate.verificationCode);
      setCertAlert(
        `Parabéns! Seu certificado digital foi emitido automaticamente (${data.certificate.verificationCode}).`
      );
      router.refresh();
    }
  }

  async function submitQuiz(e: React.FormEvent) {
    e.preventDefault();
    if (!activeView || activeView.type !== "QUIZ") return;
    setSubmittingQuiz(true);
    const res = await fetch("/api/student/quiz", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        enrollmentId,
        quizId: activeView.quiz.id,
        answers: quizAnswers,
      }),
    });
    const data = await res.json();
    setSubmittingQuiz(false);
    if (!res.ok) return;

    setQuizResult({
      scorePercent: data.scorePercent,
      passed: data.passed,
      passingScore: data.passingScore,
      feedback: data.feedback,
    });

    setBestQuizScores((prev) => ({
      ...prev,
      [activeView.quiz.id]: Math.max(
        prev[activeView.quiz.id] ?? 0,
        data.scorePercent
      ),
    }));

    if (data.certificate?.verificationCode) {
      setCertificateCode(data.certificate.verificationCode);
      setCertAlert(
        `Aprovação confirmada! Seu certificado digital foi emitido automaticamente (${data.certificate.verificationCode}).`
      );
      router.refresh();
    }
  }

  async function submitQuestion(e: React.FormEvent) {
    e.preventDefault();
    if (!activeView || activeView.type !== "LESSON") return;
    setSubmittingQuestion(true);
    setQuestionFeedback(null);
    const res = await fetch(`/api/lessons/${activeView.lesson.id}/questions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: questionTitle,
        body: questionBody,
      }),
    });
    const data = await res.json();
    setSubmittingQuestion(false);
    if (!res.ok) {
      setQuestionFeedback(data.error || "Não foi possível enviar sua dúvida.");
      return;
    }
    setLessonQuestions((prev) => [data.question, ...prev]);
    setQuestionTitle("");
    setQuestionBody("");
    setQuestionFeedback(
      "Dúvida publicada! O professor foi notificado para responder."
    );
  }

  async function submitRating(e: React.FormEvent) {
    e.preventDefault();
    setRatingSaved(false);
    const res = await fetch("/api/student/rating", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        courseId: course.id,
        rating: ratingStars,
        comment: ratingComment,
      }),
    });
    if (res.ok) {
      setRatingSaved(true);
      router.refresh();
    }
  }

  function selectTimelineItem(item: TimelineItem) {
    setQuizResult(null);
    setPlaying(false);
    setElapsedSec(0);
    if (item.type === "LESSON") {
      setStreamVerified(false);
    } else {
      setQuizAnswers({});
    }
    setActiveView(item);
  }

  function toggleFullscreen() {
    if (typeof document === "undefined") return;
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else {
      playerContainerRef.current?.requestFullscreen?.().catch(() => {});
    }
  }

  const currentTimelineIndex = useMemo(() => {
    if (!activeView) return -1;
    return timelineItems.findIndex((item) =>
      activeView.type === "LESSON"
        ? item.type === "LESSON" && item.lesson.id === activeView.lesson.id
        : item.type === "QUIZ" && item.quiz.id === activeView.quiz.id
    );
  }, [activeView, timelineItems]);

  const prevItem =
    currentTimelineIndex > 0 ? timelineItems[currentTimelineIndex - 1] : null;
  const nextItem =
    currentTimelineIndex >= 0 && currentTimelineIndex < timelineItems.length - 1
      ? timelineItems[currentTimelineIndex + 1]
      : null;

  const passedRequiredQuizzesCount = requiredQuizzes.filter(
    (q) => (bestQuizScores[q.id] ?? -1) >= q.passingScore
  ).length;

  function formatTime(seconds: number) {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }

  return (
    <div className="space-y-6">
      {/* Cabeçalho da sala de aula + Barra de progresso */}
      <div className="academic-card rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-gold-dark">
              {course.area}
            </span>
            <h1 className="mt-0.5 text-2xl font-semibold sm:text-3xl">
              {course.title}
            </h1>
          </div>

          <div className="w-full sm:w-72">
            <div className="flex items-center justify-between text-xs font-semibold text-oxford">
              <span>Progresso do curso</span>
              <span>{progressPercent}%</span>
            </div>
            <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-stone-warm">
              <div
                className="h-full rounded-full bg-oxford transition-all duration-300"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        </div>

        {(certificateCode || certAlert) && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#BBE0C8] bg-[#ECF7F0] px-4 py-3 text-sm text-[#166534]">
            <span className="inline-flex items-center gap-2 font-medium">
              <Award className="h-4 w-4 shrink-0" />
              {certAlert ||
                `Certificado digital emitido (${certificateCode}) — pronto para download e validação pública.`}
            </span>
            {certificateCode && (
              <Link
                href={`/certificados/${certificateCode}`}
                className="rounded-md bg-[#166534] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#14532D]"
              >
                Abrir Certificado
              </Link>
            )}
          </div>
        )}
      </div>

      {/* Grade principal: Player / Quiz à esquerda + Roteiro de Módulos à direita */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          {!activeView ? (
            <div className="academic-card rounded-xl p-10 text-center text-sm text-[#5A6577]">
              Este curso ainda não possui aulas ou avaliações publicadas.
            </div>
          ) : activeView.type === "LESSON" ? (
            <>
              {/* Player Protegido Anti-Download */}
              <div
                ref={playerContainerRef}
                onContextMenu={(e) => e.preventDefault()}
                className="relative overflow-hidden rounded-xl border border-[#1D3252] bg-[#0B1628] text-white shadow-xl select-none"
              >
                <div className="relative flex aspect-video flex-col justify-between p-6 sm:p-8">
                  {/* Marca d'água dinâmica anti-pirataria */}
                  <div
                    className="pointer-events-none absolute z-20 rounded bg-black/30 px-2.5 py-1 font-mono text-[10px] text-white/45 transition-all duration-1000"
                    style={{
                      top: `${watermarkPos.top}%`,
                      left: `${watermarkPos.left}%`,
                    }}
                  >
                    {watermarkText}
                  </div>

                  {/* Barra superior do player */}
                  <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#CBD5E1]">
                    <span className="inline-flex items-center gap-1.5 rounded bg-white/10 px-2.5 py-1 font-medium text-[#E5D3AD]">
                      <Shield className="h-3.5 w-3.5" />
                      {streamVerified
                        ? "Stream Protegido (Token HMAC · Download Bloqueado)"
                        : "Validando sessão segura..."}
                    </span>
                    <span className="font-mono text-white/70">
                      {activeView.moduleTitle}
                    </span>
                  </div>

                  {/* Palco acadêmico central da aula */}
                  <div className="relative z-10 my-auto max-w-2xl py-4">
                    <p className="text-xs uppercase tracking-[0.18em] text-[#D8B878]">
                      Videoaula Protegida
                    </p>
                    <h2 className="mt-2 font-serif text-2xl font-semibold text-white sm:text-3xl">
                      {activeView.lesson.title}
                    </h2>
                    {activeView.lesson.summary && (
                      <p className="mt-2 text-sm text-[#CBD5E1] line-clamp-2">
                        {activeView.lesson.summary}
                      </p>
                    )}

                    <div className="mt-5 flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setPlaying((p) => !p)}
                        className="inline-flex items-center gap-2 rounded-full bg-[#D8B878] px-5 py-2.5 text-xs font-semibold text-oxford hover:bg-[#E5C98E] transition-colors"
                      >
                        {playing ? (
                          <>
                            <Pause className="h-4 w-4" />
                            Pausar aula
                          </>
                        ) : (
                          <>
                            <Play className="h-4 w-4 fill-oxford" />
                            {elapsedSec > 0 ? "Continuar aula" : "Reproduzir aula"}
                          </>
                        )}
                      </button>
                      <span className="text-xs text-[#94A3B8]">
                        {playing ? "Reproduzindo em alta definição..." : "Clique para iniciar"}
                      </span>
                    </div>
                  </div>

                  {/* Controles inferiores (sem botão de download) */}
                  <div className="relative z-10 space-y-2 border-t border-white/10 pt-3">
                    <input
                      type="range"
                      min={0}
                      max={activeView.lesson.durationMinutes * 60}
                      value={elapsedSec}
                      onChange={(e) => setElapsedSec(Number(e.target.value))}
                      className="h-1.5 w-full cursor-pointer accent-[#D8B878]"
                      aria-label="Linha do tempo da aula"
                    />
                    <div className="flex items-center justify-between text-xs text-[#CBD5E1]">
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => setPlaying((p) => !p)}
                          className="hover:text-white"
                        >
                          {playing ? "Pausar" : "Play"}
                        </button>
                        <span className="font-mono">
                          {formatTime(elapsedSec)} /{" "}
                          {formatTime(activeView.lesson.durationMinutes * 60)}
                        </span>
                      </div>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() =>
                            setSpeed((s) =>
                              s === 1 ? 1.25 : s === 1.25 ? 1.5 : s === 1.5 ? 2 : 1
                            )
                          }
                          className="rounded bg-white/10 px-2 py-0.5 font-mono text-[11px] hover:bg-white/20"
                        >
                          {speed}x
                        </button>
                        <Volume2 className="h-4 w-4 text-white/70" />
                        <button
                          type="button"
                          onClick={toggleFullscreen}
                          aria-label="Alternar tela cheia"
                          title="Alternar tela cheia"
                          className="rounded p-1 text-white/70 hover:bg-white/10 hover:text-white"
                        >
                          <Maximize2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Detalhes da aula + Marcar como concluída + Materiais PDF */}
              <div className="academic-card rounded-xl p-6">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border-warm pb-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-gold-dark">
                      {activeView.moduleTitle}
                    </p>
                    <h2 className="mt-1 text-2xl font-semibold">
                      {activeView.lesson.title}
                    </h2>
                  </div>

                  <button
                    type="button"
                    onClick={() => toggleLessonComplete(activeView.lesson.id)}
                    className={`inline-flex items-center gap-2 rounded-md px-4 py-2 text-xs font-semibold transition-colors ${
                      completedIds.includes(activeView.lesson.id)
                        ? "bg-[#ECF7F0] text-[#166534] border border-[#BBE0C8]"
                        : "bg-oxford text-white hover:bg-navy"
                    }`}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    {completedIds.includes(activeView.lesson.id)
                      ? "Aula concluída"
                      : "Marcar aula como concluída"}
                  </button>
                </div>

                {activeView.lesson.contentMarkdown && (
                  <p className="mt-4 text-sm leading-relaxed text-[#2D3748]">
                    {activeView.lesson.contentMarkdown}
                  </p>
                )}

                {activeView.lesson.resources.length > 0 && (
                  <div className="mt-6 border-t border-border-warm pt-5">
                    <h3 className="font-sans text-xs font-semibold uppercase tracking-wider text-oxford">
                      Materiais Complementares (PDF)
                    </h3>
                    <div className="mt-3 space-y-2.5">
                      {activeView.lesson.resources.map((res) => (
                        <a
                          key={res.id}
                          href={`/api/resources/${res.id}/download`}
                          className="flex items-center justify-between gap-3 rounded-lg border border-border-warm bg-ivory px-4 py-3 text-sm hover:border-oxford transition-colors"
                        >
                          <span className="inline-flex items-center gap-2.5 font-medium text-oxford">
                            <FileText className="h-4 w-4 shrink-0 text-gold-dark" />
                            {res.title}
                          </span>
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-oxford">
                            <Download className="h-3.5 w-3.5" />
                            Baixar PDF
                          </span>
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Espaço de Dúvidas (Q&A) da Aula */}
              <div className="academic-card rounded-xl p-6 space-y-5">
                <div>
                  <h3 className="text-lg font-semibold text-oxford">
                    Dúvidas sobre esta aula ({lessonQuestions.length})
                  </h3>
                  <p className="mt-1 text-xs text-[#5A6577]">
                    Envie perguntas pedagógicas diretamente ao docente responsável.
                  </p>
                </div>

                <form onSubmit={submitQuestion} className="space-y-3">
                  <input
                    type="text"
                    required
                    minLength={5}
                    value={questionTitle}
                    onChange={(e) => setQuestionTitle(e.target.value)}
                    placeholder="Resumo da sua dúvida (ex.: Como aplicar a base legal no caso prático?)"
                    className="w-full rounded-md border border-border-warm bg-ivory/60 px-3.5 py-2 text-sm text-oxford"
                  />
                  <textarea
                    rows={2}
                    required
                    minLength={10}
                    value={questionBody}
                    onChange={(e) => setQuestionBody(e.target.value)}
                    placeholder="Descreva sua dúvida com o contexto ou minuto da aula..."
                    className="w-full rounded-md border border-border-warm bg-ivory/60 px-3.5 py-2 text-sm text-oxford"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    {questionFeedback ? (
                      <span className="text-xs font-medium text-[#166534]">
                        {questionFeedback}
                      </span>
                    ) : (
                      <span className="text-xs text-[#5A6577]">
                        Você receberá aviso por e-mail quando o docente responder.
                      </span>
                    )}
                    <button
                      type="submit"
                      disabled={submittingQuestion}
                      className="rounded-md bg-oxford px-4 py-2 text-xs font-semibold text-white hover:bg-navy disabled:opacity-60"
                    >
                      {submittingQuestion ? "Enviando..." : "Enviar dúvida"}
                    </button>
                  </div>
                </form>

                {lessonQuestions.length > 0 && (
                  <div className="space-y-3 border-t border-border-warm pt-4">
                    {lessonQuestions.map((q) => (
                      <div
                        key={q.id}
                        className="rounded-lg border border-border-warm bg-ivory/70 p-4 space-y-2.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-sm font-semibold text-oxford">
                            {q.title}
                          </p>
                          <Badge tone={q.resolved ? "emerald" : "amber"}>
                            {q.resolved ? "Respondida" : "Aberta"}
                          </Badge>
                        </div>
                        <p className="text-xs leading-relaxed text-[#2D3748]">
                          {q.body}
                        </p>
                        <p className="text-[11px] text-[#5A6577]">
                          Pergunta de <strong>{q.studentName}</strong>
                        </p>
                        {q.answers.length > 0 && (
                          <div className="space-y-2 border-l-2 border-gold pl-3 pt-1">
                            {q.answers.map((ans) => (
                              <div
                                key={ans.id}
                                className="rounded bg-paper p-3 text-xs text-[#2D3748]"
                              >
                                <p className="font-semibold text-oxford">
                                  {ans.authorName}{" "}
                                  {ans.isInstructor ? "· Resposta Docente" : ""}
                                </p>
                                <p className="mt-1 leading-relaxed">
                                  {ans.body}
                                </p>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          ) : (
            /* AVALIAÇÃO / QUESTIONÁRIO DO MÓDULO */
            <div className="academic-card rounded-xl p-7">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-warm pb-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-gold-dark">
                    {activeView.moduleTitle}
                  </p>
                  <h2 className="mt-1 text-2xl font-semibold">
                    {activeView.quiz.title}
                  </h2>
                </div>
                <Badge tone="gold">
                  Nota mínima: {activeView.quiz.passingScore}%
                </Badge>
              </div>

              {activeView.quiz.description && (
                <p className="mt-3 text-sm text-[#5A6577]">
                  {activeView.quiz.description}
                </p>
              )}

              <form onSubmit={submitQuiz} className="mt-6 space-y-6">
                {activeView.quiz.questions.map((q, idx) => {
                  const qFeedback = quizResult?.feedback.find(
                    (f) => f.questionId === q.id
                  );
                  return (
                    <div
                      key={q.id}
                      className="rounded-lg border border-border-warm bg-ivory/70 p-5"
                    >
                      <p className="text-sm font-semibold text-oxford">
                        {idx + 1}. {q.prompt}
                      </p>
                      <div className="mt-3 space-y-2">
                        {q.options.map((opt) => (
                          <label
                            key={opt.id}
                            className="flex cursor-pointer items-start gap-2.5 rounded-md border border-border-warm bg-paper px-3.5 py-2.5 text-sm hover:border-oxford"
                          >
                            <input
                              type="radio"
                              name={q.id}
                              value={opt.id}
                              checked={quizAnswers[q.id] === opt.id}
                              onChange={() =>
                                setQuizAnswers((prev) => ({
                                  ...prev,
                                  [q.id]: opt.id,
                                }))
                              }
                              className="mt-1 accent-oxford"
                            />
                            <span>{opt.label}</span>
                          </label>
                        ))}
                      </div>
                      {qFeedback && (
                        <p
                          className={`mt-3 text-xs font-medium ${
                            qFeedback.isCorrect
                              ? "text-[#166534]"
                              : "text-[#991B1B]"
                          }`}
                        >
                          {qFeedback.isCorrect
                            ? "✓ Resposta correta."
                            : "✗ Resposta incorreta."}{" "}
                          {qFeedback.explanation || ""}
                        </p>
                      )}
                    </div>
                  );
                })}

                {quizResult && (
                  <div
                    className={`rounded-lg border p-4 text-sm font-semibold ${
                      quizResult.passed
                        ? "border-[#BBE0C8] bg-[#ECF7F0] text-[#166534]"
                        : "border-[#F3C6C6] bg-[#FDF2F2] text-[#991B1B]"
                    }`}
                  >
                    Resultado: {quizResult.scorePercent}% —{" "}
                    {quizResult.passed
                      ? "Aprovado na avaliação!"
                      : `Abaixo da nota mínima (${quizResult.passingScore}%). Revise o módulo e tente novamente.`}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submittingQuiz}
                  className="rounded-md bg-oxford px-6 py-2.5 text-sm font-semibold text-white hover:bg-navy disabled:opacity-60"
                >
                  {submittingQuiz ? "Corrigindo..." : "Enviar respostas"}
                </button>
              </form>
            </div>
          )}

          {/* Navegação contínua Anterior / Próximo */}
          {activeView && (prevItem || nextItem) && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-warm bg-paper px-5 py-3.5">
              {prevItem ? (
                <button
                  type="button"
                  onClick={() => selectTimelineItem(prevItem)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-oxford hover:text-gold-dark"
                >
                  <ChevronLeft className="h-4 w-4" />
                  Anterior:{" "}
                  <span className="max-w-[200px] truncate font-normal text-[#5A6577]">
                    {prevItem.type === "LESSON"
                      ? prevItem.lesson.title
                      : prevItem.quiz.title}
                  </span>
                </button>
              ) : (
                <span />
              )}
              {nextItem && (
                <button
                  type="button"
                  onClick={() => selectTimelineItem(nextItem)}
                  className="inline-flex items-center gap-1.5 rounded-md bg-oxford px-4 py-2 text-xs font-semibold text-white hover:bg-navy"
                >
                  Próximo:{" "}
                  <span className="max-w-[200px] truncate font-normal text-[#E5D3AD]">
                    {nextItem.type === "LESSON"
                      ? nextItem.lesson.title
                      : nextItem.quiz.title}
                  </span>
                  <ChevronRight className="h-4 w-4" />
                </button>
              )}
            </div>
          )}

          {/* Avaliar o curso */}
          <form
            onSubmit={submitRating}
            className="academic-card rounded-xl p-6 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-lg font-semibold">
                Avalie este curso
              </h3>
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setRatingStars(n)}
                    aria-label={`${n} estrelas`}
                  >
                    <Star
                      className={`h-5 w-5 ${
                        n <= ratingStars
                          ? "fill-gold text-gold"
                          : "text-[#CBD5E1]"
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>
            <textarea
              rows={2}
              required
              minLength={8}
              value={ratingComment}
              onChange={(e) => setRatingComment(e.target.value)}
              placeholder="Compartilhe seu parecer sobre a didática, profundidade e aplicabilidade do curso..."
              className="w-full rounded-md border border-border-warm bg-ivory/60 px-3.5 py-2.5 text-sm"
            />
            <div className="flex items-center justify-between">
              {ratingSaved ? (
                <span className="text-xs font-medium text-[#166534]">
                  ✓ Avaliação publicada na página do curso!
                </span>
              ) : (
                <span className="text-xs text-[#5A6577]">
                  Sua avaliação ajuda outros alunos a escolherem sua formação.
                </span>
              )}
              <button
                type="submit"
                className="rounded-md border border-oxford px-4 py-2 text-xs font-semibold text-oxford hover:bg-oxford hover:text-white transition-colors"
              >
                Publicar avaliação
              </button>
            </div>
          </form>
        </div>

        {/* Coluna Direita: Checklist do Certificado + Roteiro de Módulos */}
        <aside className="space-y-4 lg:col-span-4">
          <div className="academic-card rounded-xl p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-gold-dark">
                <Award className="h-4 w-4" />
                Critérios do Certificado
              </p>
              {certificateCode && <Badge tone="emerald">Emitido</Badge>}
            </div>
            <ul className="space-y-1.5 text-xs text-[#2D3748]">
              <li className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5">
                  {completedIds.length >= totalLessons && totalLessons > 0 ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#166534]" />
                  ) : (
                    <Circle className="h-3.5 w-3.5 text-[#94A3B8]" />
                  )}
                  Aulas concluídas
                </span>
                <strong className="text-oxford">
                  {completedIds.length}/{totalLessons}
                </strong>
              </li>
              {requiredQuizzes.length > 0 && (
                <li className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5">
                    {passedRequiredQuizzesCount >= requiredQuizzes.length ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#166534]" />
                    ) : (
                      <Circle className="h-3.5 w-3.5 text-[#94A3B8]" />
                    )}
                    Avaliações aprovadas (≥ {course.minQuizScore}%)
                  </span>
                  <strong className="text-oxford">
                    {passedRequiredQuizzesCount}/{requiredQuizzes.length}
                  </strong>
                </li>
              )}
            </ul>
            {certificateCode && (
              <Link
                href={`/certificados/${certificateCode}`}
                className="mt-1 flex w-full items-center justify-center gap-1.5 rounded-md bg-[#166534] px-3 py-2 text-xs font-semibold text-white hover:bg-[#14532D]"
              >
                <Award className="h-3.5 w-3.5" />
                Abrir meu certificado
              </Link>
            )}
          </div>

          {modules.map((mod) => (
            <div
              key={mod.id}
              className="academic-card overflow-hidden rounded-xl"
            >
              <div className="border-b border-border-warm bg-ivory px-4 py-3">
                <h3 className="font-serif text-base font-semibold text-oxford">
                  {mod.title}
                </h3>
              </div>
              <div className="divide-y divide-border-warm">
                {mod.lessons.map((lesson) => {
                  const done = completedIds.includes(lesson.id);
                  const isCurrent =
                    activeView?.type === "LESSON" &&
                    activeView.lesson.id === lesson.id;
                  return (
                    <button
                      key={lesson.id}
                      type="button"
                      onClick={() => {
                        setQuizResult(null);
                        setStreamVerified(false);
                        setPlaying(false);
                        setElapsedSec(0);
                        setActiveView({
                          type: "LESSON",
                          lesson,
                          moduleTitle: mod.title,
                        });
                      }}
                      className={`flex w-full items-start gap-2.5 px-4 py-3 text-left text-xs transition-colors ${
                        isCurrent
                          ? "bg-gold-soft/70 font-semibold text-oxford"
                          : "hover:bg-ivory text-[#2D3748]"
                      }`}
                    >
                      {done ? (
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#166534]" />
                      ) : (
                        <Circle className="mt-0.5 h-4 w-4 shrink-0 text-[#94A3B8]" />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="leading-snug">{lesson.title}</p>
                        <p className="mt-0.5 text-[11px] font-normal text-[#5A6577]">
                          {lesson.durationMinutes} min
                          {lesson.resources.length > 0
                            ? ` · ${lesson.resources.length} PDF`
                            : ""}
                        </p>
                      </div>
                    </button>
                  );
                })}

                {mod.quiz && (
                  <button
                    type="button"
                    onClick={() => {
                      setQuizResult(null);
                      setQuizAnswers({});
                      setActiveView({
                        type: "QUIZ",
                        quiz: mod.quiz!,
                        moduleTitle: mod.title,
                      });
                    }}
                    className={`flex w-full items-center justify-between gap-2 px-4 py-3 text-left text-xs transition-colors ${
                      activeView?.type === "QUIZ" &&
                      activeView.quiz.id === mod.quiz.id
                        ? "bg-gold-soft font-semibold text-oxford"
                        : "bg-[#FAF8F3] hover:bg-ivory text-oxford"
                    }`}
                  >
                    <span className="inline-flex items-center gap-2 font-semibold">
                      <ClipboardCheck className="h-4 w-4 text-gold-dark" />
                      {mod.quiz.title}
                    </span>
                    {bestQuizScores[mod.quiz.id] !== undefined && (
                      <Badge
                        tone={
                          bestQuizScores[mod.quiz.id] >= mod.quiz.passingScore
                            ? "emerald"
                            : "amber"
                        }
                      >
                        {bestQuizScores[mod.quiz.id]}%
                      </Badge>
                    )}
                  </button>
                )}
              </div>
            </div>
          ))}
        </aside>
      </div>
    </div>
  );
}
