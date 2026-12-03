import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  Clock,
  Award,
  ShieldCheck,
  FileText,
  PlayCircle,
  CheckCircle2,
  Star,
  BookOpen,
  RotateCcw,
  ClipboardCheck,
  Lock,
} from "lucide-react";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/session";
import { getPlatformSettings } from "@/lib/services/order";
import { BRAND } from "@/config/brand";
import { formatBRL, formatDateBR, isEnrollmentAccessible } from "@/lib/domain/constants";
import { Badge } from "@/components/ui/Badge";
import { AffiliateRefTracker } from "@/components/catalog/AffiliateRefTracker";
import { FreePreviewButton } from "@/components/catalog/FreePreviewModal";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const course = await prisma.course.findUnique({
    where: { slug },
    select: { title: true, subtitle: true },
  });
  if (!course) return { title: "Curso não encontrado" };
  return {
    title: course.title,
    description: course.subtitle,
  };
}

export default async function CourseSalesPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ ref?: string }>;
}) {
  const { slug } = await params;
  const { ref } = await searchParams;

  const [course, sessionUser, settings] = await Promise.all([
    prisma.course.findUnique({
      where: { slug },
      include: {
        instructor: {
          include: { user: { select: { name: true } } },
        },
        programTrack: { select: { title: true, slug: true } },
        modules: {
          orderBy: { position: "asc" },
          include: {
            lessons: {
              orderBy: { position: "asc" },
              include: {
                resources: { select: { id: true, title: true, fileSize: true } },
              },
            },
            quiz: {
              select: {
                id: true,
                title: true,
                passingScore: true,
                required: true,
                _count: { select: { questions: true } },
              },
            },
          },
        },
        ratings: {
          where: { visible: true },
          include: { student: { select: { name: true } } },
          orderBy: { createdAt: "desc" },
        },
      },
    }),
    getSessionUser(),
    getPlatformSettings(),
  ]);
  const showDemoCouponHint =
    process.env.NEXT_PUBLIC_DEMO_MODE === "true" ||
    process.env.NODE_ENV !== "production";

  if (!course || course.status !== "PUBLISHED") {
    notFound();
  }

  // Rastreamento de link de afiliado autorizado (?ref=CODIGO) — clique e cookie registrados via Client Tracker
  let validRefCode: string | null = null;
  let validAffiliateName: string | null = null;
  if (ref && course.allowAffiliates) {
    const affiliation = await prisma.affiliation.findUnique({
      where: { trackingCode: ref.trim() },
      include: {
        affiliate: { include: { user: { select: { name: true } } } },
      },
    });
    if (
      affiliation &&
      affiliation.status === "APPROVED" &&
      affiliation.courseId === course.id
    ) {
      validRefCode = affiliation.trackingCode;
      validAffiliateName = affiliation.affiliate.user.name;
    }
  }

  // Verifica se aluno autenticado já está matriculado
  const existingEnrollment = sessionUser
    ? await prisma.enrollment.findUnique({
        where: {
          studentId_courseId: {
            studentId: sessionUser.id,
            courseId: course.id,
          },
        },
      })
    : null;

  const isEnrolled = isEnrollmentAccessible(existingEnrollment?.status);

  const totalLessons = course.modules.reduce(
    (sum, m) => sum + m.lessons.length,
    0
  );
  const totalResources = course.modules.reduce(
    (sum, m) =>
      sum + m.lessons.reduce((s2, l) => s2 + l.resources.length, 0),
    0
  );
  const totalQuizzes = course.modules.filter((m) => m.quiz).length;

  const avgRating =
    course.ratings.length > 0
      ? course.ratings.reduce((acc, r) => acc + r.rating, 0) /
        course.ratings.length
      : null;

  const interestFreeInstallments = Math.min(course.maxInstallments, 6);
  const installmentCents = Math.round(
    course.priceCents / interestFreeInstallments
  );

  const checkoutHref = validRefCode
    ? `/checkout/${course.slug}?ref=${encodeURIComponent(validRefCode)}`
    : `/checkout/${course.slug}`;

  return (
    <div>
      {validRefCode && (
        <AffiliateRefTracker
          courseId={course.id}
          trackingCode={validRefCode}
        />
      )}
      {/* Cabeçalho do curso */}
      <section className="border-b border-border-warm bg-oxford text-white">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
          <div className="grid gap-10 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <div className="flex flex-wrap items-center gap-2.5 text-xs">
                <span className="rounded bg-[#1B3154] px-2.5 py-1 font-medium text-[#E5D3AD] border border-[#2D476E]">
                  {course.area}
                </span>
                <span className="inline-flex items-center gap-1.5 text-[#CBD5E1]">
                  <ShieldCheck className="h-4 w-4 text-[#D8B878]" />
                  {BRAND.academicSeal}
                </span>
                {course.programTrack && (
                  <Link
                    href="/trilhas"
                    className="text-[#D8B878] underline underline-offset-4 hover:text-white"
                  >
                    Integra: {course.programTrack.title}
                  </Link>
                )}
              </div>

              <h1 className="mt-4 font-serif text-3xl font-semibold leading-tight text-white sm:text-4xl lg:text-[42px]">
                {course.title}
              </h1>
              <p className="mt-4 text-base leading-relaxed text-[#CBD5E1] sm:text-lg">
                {course.subtitle}
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-5 text-sm text-[#E2E8F0]">
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="h-4 w-4 text-[#D8B878]" />
                  {course.workloadHours}h certificadas
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <PlayCircle className="h-4 w-4 text-[#D8B878]" />
                  {totalLessons} videoaulas protegidas
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <FileText className="h-4 w-4 text-[#D8B878]" />
                  {totalResources} materiais em PDF
                </span>
                {avgRating !== null && (
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#E5D3AD]">
                    <Star className="h-4 w-4 fill-[#D8B878] text-[#D8B878]" />
                    {avgRating.toFixed(1)} ({course.ratings.length}{" "}
                    {course.ratings.length === 1 ? "avaliação" : "avaliações"})
                  </span>
                )}
              </div>

              {/* Docente no Hero */}
              <div className="mt-7 flex items-center gap-3.5 border-t border-[#1D3252] pt-5">
                {course.instructor.photoUrl ? (
                  <img
                    src={course.instructor.photoUrl}
                    alt={course.instructor.user.name}
                    className="h-12 w-12 rounded-full object-cover border border-[#3B557D]"
                  />
                ) : (
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#1B3154] text-sm font-semibold text-[#D8B878]">
                    {course.instructor.user.name.slice(0, 2).toUpperCase()}
                  </div>
                )}
                <div>
                  <p className="text-xs uppercase tracking-wider text-[#94A3B8]">
                    Docente Responsável
                  </p>
                  <Link
                    href={`/professores/${course.instructor.slug}`}
                    className="font-serif text-base font-semibold text-white hover:text-[#D8B878] transition-colors"
                  >
                    {course.instructor.academicTitle}{" "}
                    {course.instructor.user.name}
                  </Link>
                  <p className="text-xs text-[#CBD5E1]">
                    {course.instructor.headline}
                  </p>
                </div>
              </div>
            </div>

            {/* Imagem capa no topo em mobile/desktop */}
            <div className="lg:col-span-4">
              {course.coverImageUrl && (
                <div className="overflow-hidden rounded-xl border border-[#2D476E] shadow-2xl">
                  <img
                    src={course.coverImageUrl}
                    alt={course.title}
                    className="aspect-[16/10] w-full object-cover"
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Conteúdo principal + Caixa de matrícula */}
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        {validRefCode && validAffiliateName && (
          <div className="mb-8 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E3CFA9] bg-gold-soft px-4 py-3 text-xs text-[#7A5B22]">
            <span>
              Indicação oficial do parceiro autorizado{" "}
              <strong>{validAffiliateName}</strong> (código{" "}
              <code className="font-mono font-semibold">{validRefCode}</code>).
            </span>
            <span>Benefício de atendimento parceiro ativo.</span>
          </div>
        )}

        <div className="grid gap-10 lg:grid-cols-12">
          {/* Coluna Esquerda: Sobre, Ementa, Docente e Avaliações */}
          <div className="space-y-10 lg:col-span-8">
            <section className="academic-card rounded-xl p-7">
              <h2 className="text-2xl font-semibold">Sobre o programa</h2>
              <p className="mt-3 text-sm leading-relaxed text-[#2D3748]">
                {course.description}
              </p>

              <div className="mt-6 grid gap-5 border-t border-border-warm pt-6 sm:grid-cols-2">
                <div>
                  <h3 className="font-sans text-xs font-semibold uppercase tracking-wider text-gold-dark">
                    Ementa e Objetivos
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#475569]">
                    {course.syllabusSummary}
                  </p>
                </div>
                {course.targetAudience && (
                  <div>
                    <h3 className="font-sans text-xs font-semibold uppercase tracking-wider text-gold-dark">
                      Público-Alvo
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#475569]">
                      {course.targetAudience}
                    </p>
                  </div>
                )}
              </div>
            </section>

            {/* Conteúdo Programático */}
            <section className="academic-card rounded-xl p-7">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-2xl font-semibold">
                    Conteúdo Programático
                  </h2>
                  <p className="mt-1 text-xs text-[#5A6577]">
                    {course.modules.length}{" "}
                    {course.modules.length === 1 ? "módulo" : "módulos"} ·{" "}
                    {totalLessons} aulas · {totalQuizzes}{" "}
                    {totalQuizzes === 1
                      ? "avaliação de módulo"
                      : "avaliações de módulo"}
                  </p>
                </div>
                <Badge tone="gold">
                  Aproveitamento mínimo: {course.minQuizScore}%
                </Badge>
              </div>

              <div className="mt-6 space-y-4">
                {course.modules.map((mod) => (
                  <div
                    key={mod.id}
                    className="overflow-hidden rounded-lg border border-border-warm"
                  >
                    <div className="bg-ivory px-5 py-3.5 border-b border-border-warm">
                      <h3 className="font-serif text-lg font-semibold text-oxford">
                        {mod.title}
                      </h3>
                      {mod.description && (
                        <p className="mt-0.5 text-xs text-[#5A6577]">
                          {mod.description}
                        </p>
                      )}
                    </div>
                    <ul className="divide-y divide-border-warm bg-paper">
                      {mod.lessons.map((lesson) => (
                        <li
                          key={lesson.id}
                          className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-sm"
                        >
                          <div className="flex items-start gap-3">
                            {lesson.isFreePreview ? (
                              <PlayCircle className="mt-0.5 h-4 w-4 shrink-0 text-gold-dark" />
                            ) : (
                              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#94A3B8]" />
                            )}
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <p className="font-medium text-oxford">
                                  {lesson.title}
                                </p>
                                {lesson.isFreePreview && (
                                  <FreePreviewButton
                                    lessonTitle={lesson.title}
                                    moduleTitle={mod.title}
                                    summary={lesson.summary}
                                    contentMarkdown={lesson.contentMarkdown}
                                    durationMinutes={lesson.durationMinutes}
                                    checkoutHref={checkoutHref}
                                    isEnrolled={isEnrolled}
                                    courseSlug={course.slug}
                                  />
                                )}
                              </div>
                              {lesson.summary && (
                                <p className="mt-0.5 text-xs text-[#5A6577]">
                                  {lesson.summary}
                                </p>
                              )}
                              {lesson.resources.length > 0 && (
                                <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-gold-dark">
                                  <FileText className="h-3 w-3" />
                                  {lesson.resources.length} PDF complementar
                                </p>
                              )}
                            </div>
                          </div>
                          <span className="text-xs text-[#5A6577]">
                            {lesson.durationMinutes} min
                          </span>
                        </li>
                      ))}
                      {mod.quiz && (
                        <li className="flex items-center justify-between gap-3 bg-[#FAF8F3] px-5 py-3 text-xs">
                          <span className="inline-flex items-center gap-2 font-semibold text-oxford">
                            <ClipboardCheck className="h-4 w-4 text-gold-dark" />
                            {mod.quiz.title} ({mod.quiz._count.questions}{" "}
                            {mod.quiz._count.questions === 1
                              ? "questão"
                              : "questões"}
                            )
                          </span>
                          <span className="text-[#5A6577]">
                            Nota mínima: {mod.quiz.passingScore}%
                          </span>
                        </li>
                      )}
                    </ul>
                  </div>
                ))}
              </div>
            </section>

            {/* Perfil resumido do Professor */}
            <section className="academic-card rounded-xl p-7">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-gold-dark">
                Docente Responsável
              </p>
              <div className="mt-4 flex flex-col gap-5 sm:flex-row">
                {course.instructor.photoUrl ? (
                  <img
                    src={course.instructor.photoUrl}
                    alt={course.instructor.user.name}
                    className="h-24 w-24 shrink-0 rounded-xl object-cover border border-border-warm"
                  />
                ) : (
                  <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-xl bg-oxford text-2xl font-semibold text-[#D8B878]">
                    {course.instructor.user.name.slice(0, 2).toUpperCase()}
                  </div>
                )}
                <div>
                  <h2 className="text-2xl font-semibold">
                    {course.instructor.academicTitle}{" "}
                    {course.instructor.user.name}
                  </h2>
                  <p className="text-sm font-medium text-[#5A6577]">
                    {course.instructor.headline}
                  </p>
                  <p className="mt-3 text-sm leading-relaxed text-[#2D3748]">
                    {course.instructor.bio}
                  </p>
                  <Link
                    href={`/professores/${course.instructor.slug}`}
                    className="mt-4 inline-flex text-sm font-semibold text-oxford underline decoration-gold underline-offset-4 hover:text-navy"
                  >
                    Ver formação completa e outros cursos →
                  </Link>
                </div>
              </div>
            </section>

            {/* Avaliações dos Alunos */}
            <section className="academic-card rounded-xl p-7">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-2xl font-semibold">
                  Avaliações dos Alunos
                </h2>
                {avgRating !== null && (
                  <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-oxford">
                    <Star className="h-4 w-4 fill-gold text-gold" />
                    {avgRating.toFixed(1)} de 5,0
                  </span>
                )}
              </div>

              {course.ratings.length === 0 ? (
                <p className="mt-3 text-sm text-[#5A6577]">
                  Este programa ainda aguarda as primeiras avaliações de alunos
                  matriculados.
                </p>
              ) : (
                <div className="mt-5 space-y-4">
                  {course.ratings.map((rev) => (
                    <div
                      key={rev.id}
                      className="rounded-lg border border-border-warm bg-ivory/70 p-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-oxford">
                          {rev.student.name}
                        </p>
                        <span className="text-xs text-[#5A6577]">
                          {formatDateBR(rev.createdAt)}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center gap-0.5">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star
                            key={i}
                            className={`h-3.5 w-3.5 ${
                              i < rev.rating
                                ? "fill-gold text-gold"
                                : "text-[#CBD5E1]"
                            }`}
                          />
                        ))}
                      </div>
                      <p className="mt-2 text-sm leading-relaxed text-[#2D3748]">
                        {rev.comment}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Coluna Direita: Card de Matrícula Sticky */}
          <aside className="lg:col-span-4">
            <div className="academic-card sticky top-24 rounded-xl p-6">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-gold-dark">
                Investimento
              </p>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="font-serif text-4xl font-semibold text-oxford">
                  {formatBRL(course.priceCents)}
                </span>
                <span className="text-xs text-[#5A6577]">à vista no Pix</span>
              </div>
              <p className="mt-1 text-sm text-[#5A6577]">
                ou até <strong>{interestFreeInstallments}x de {formatBRL(installmentCents)}</strong>{" "}
                sem juros no cartão (até {course.maxInstallments}x)
              </p>

              <div className="mt-6">
                {isEnrolled ? (
                  <Link
                    href={`/aluno/cursos/${course.slug}`}
                    className="flex w-full items-center justify-center gap-2 rounded-md bg-[#166534] px-5 py-3 text-sm font-semibold text-white hover:bg-[#14532D] transition-colors"
                  >
                    <BookOpen className="h-4 w-4" />
                    Acessar Sala de Aula
                  </Link>
                ) : (
                  <Link
                    href={checkoutHref}
                    className="flex w-full items-center justify-center gap-2 rounded-md bg-oxford px-5 py-3 text-sm font-semibold text-white hover:bg-navy transition-colors"
                  >
                    Garantir minha matrícula
                  </Link>
                )}
              </div>

              <p className="mt-3 text-center text-xs text-[#5A6577]">
                Aceita Pix, Cartão de Crédito e Boleto
                {showDemoCouponHint && (
                  <>
                    {" "}
                    · Cupom{" "}
                    <code className="rounded bg-stone-warm px-1.5 py-0.5 font-semibold text-oxford">
                      VERITAS15
                    </code>
                  </>
                )}
              </p>

              <ul className="mt-6 space-y-3 border-t border-border-warm pt-5 text-xs text-[#2D3748]">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-gold-dark" />
                  <span>
                    Acesso completo em computador e celular (layout responsivo)
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Award className="mt-0.5 h-4 w-4 shrink-0 text-gold-dark" />
                  <span>
                    Certificado digital ({course.workloadHours}h) com QR Code de
                    autenticidade verificável
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <FileText className="mt-0.5 h-4 w-4 shrink-0 text-gold-dark" />
                  <span>
                    Apostilas e materiais complementares em PDF incluídos
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <RotateCcw className="mt-0.5 h-4 w-4 shrink-0 text-gold-dark" />
                  <span>
                    Garantia integral de {settings.refundWindowDays} dias conforme{" "}
                    <Link href="/reembolso" className="underline">
                      Política de Reembolso
                    </Link>
                  </span>
                </li>
              </ul>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
