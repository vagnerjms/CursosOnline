import Link from "next/link";
import {
  ArrowRight,
  Award,
  ShieldCheck,
  BookOpen,
  Users,
  CheckCircle2,
  Layers,
} from "lucide-react";
import { prisma } from "@/lib/db";
import { BRAND } from "@/config/brand";
import { CourseCard } from "@/components/catalog/CourseCard";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [courses, instructors, tracks, stats] = await Promise.all([
    prisma.course.findMany({
      where: { status: "PUBLISHED" },
      include: {
        instructor: {
          include: { user: { select: { name: true } } },
        },
        ratings: {
          where: { visible: true },
          select: { rating: true },
        },
      },
      orderBy: [{ featured: "desc" }, { publishedAt: "desc" }],
      take: 6,
    }),
    prisma.instructorProfile.findMany({
      include: {
        user: { select: { name: true } },
        _count: {
          select: {
            courses: { where: { status: "PUBLISHED" } },
          },
        },
      },
      take: 3,
    }),
    prisma.programTrack.findMany({
      where: { active: true },
      include: {
        cohorts: { orderBy: { startsAt: "asc" }, take: 1 },
        _count: { select: { courses: { where: { status: "PUBLISHED" } } } },
      },
      take: 2,
    }),
    Promise.all([
      prisma.course.count({ where: { status: "PUBLISHED" } }),
      prisma.instructorProfile.count(),
      prisma.certificate.count(),
    ]),
  ]);

  const [publishedCoursesCount, instructorsCount, certificatesCount] = stats;

  return (
    <div>
      {/* Hero Editorial */}
      <section className="border-b border-border-warm bg-paper">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gold-dark">
                {BRAND.name} · {BRAND.tagline}
              </p>
              <h1 className="mt-4 text-4xl font-semibold leading-[1.12] text-oxford sm:text-5xl">
                Formação online com rigor acadêmico e curadoria verificada.
              </h1>
              <p className="mt-5 text-base leading-relaxed text-[#475569] sm:text-lg">
                Cursos ministrados por mestres, doutores e especialistas de
                referência. Cada programa passa por validação editorial rigorosa,
                oferece avaliações estruturadas e emite certificado digital com
                autenticidade verificável por QR Code.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <Link
                  href="/cursos"
                  className="inline-flex items-center gap-2 rounded-md bg-oxford px-6 py-3 text-sm font-semibold text-white hover:bg-navy transition-colors"
                >
                  Explorar cursos
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/cadastro?perfil=INSTRUCTOR"
                  className="inline-flex items-center gap-2 rounded-md border border-border-strong bg-ivory px-5 py-3 text-sm font-semibold text-oxford hover:bg-stone-warm transition-colors"
                >
                  Publique seu curso
                </Link>
              </div>

              <dl className="mt-10 grid grid-cols-3 gap-6 border-t border-border-warm pt-7">
                <div>
                  <dt className="text-xs uppercase tracking-wider text-[#5A6577]">
                    Programas ativos
                  </dt>
                  <dd className="mt-1 font-serif text-2xl font-semibold text-oxford">
                    {publishedCoursesCount}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs uppercase tracking-wider text-[#5A6577]">
                    Corpo docente
                  </dt>
                  <dd className="mt-1 font-serif text-2xl font-semibold text-oxford">
                    {instructorsCount}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs uppercase tracking-wider text-[#5A6577]">
                    Certificados
                  </dt>
                  <dd className="mt-1 font-serif text-2xl font-semibold text-oxford">
                    {certificatesCount}+
                  </dd>
                </div>
              </dl>
            </div>

            <div className="lg:col-span-6">
              <div className="relative overflow-hidden rounded-2xl border border-border-warm shadow-xl">
                <img
                  src="/images/hero-academic-hall.jpg"
                  alt="Biblioteca e auditório acadêmico do Instituto Veritas"
                  className="aspect-[16/11] w-full object-cover"
                />
                <div className="border-t border-border-warm bg-oxford px-6 py-4 text-white">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-2 font-medium text-[#E5D3AD]">
                      <ShieldCheck className="h-4 w-4" />
                      {BRAND.academicSeal}
                    </span>
                    <span className="text-[#CBD5E1]">
                      Pix, Cartão até 12x e Boleto · Garantia de {BRAND.defaultRefundDays} dias
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Vitrine de Cursos */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="flex flex-col items-start justify-between gap-4 border-b border-border-warm pb-6 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gold-dark">
              Vitrine Acadêmica
            </p>
            <h2 className="mt-1.5 text-3xl font-semibold text-oxford">
              Cursos selecionados pela curadoria
            </h2>
          </div>
          <Link
            href="/cursos"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-oxford hover:text-gold-dark transition-colors"
          >
            Ver catálogo completo
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-8 grid gap-7 md:grid-cols-2 lg:grid-cols-3">
          {courses.map((course) => (
            <CourseCard key={course.id} course={course} />
          ))}
        </div>
      </section>

      {/* Pilares de Autoridade */}
      <section className="border-y border-border-warm bg-paper py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gold-dark">
              Padrão Institucional
            </p>
            <h2 className="mt-2 text-3xl font-semibold text-oxford">
              Qualidade verificada em cada etapa do aprendizado
            </h2>
          </div>

          <div className="mt-10 grid gap-8 md:grid-cols-3">
            <div className="border-t-2 border-oxford pt-5">
              <ShieldCheck className="h-6 w-6 text-gold-dark" />
              <h3 className="mt-3 text-xl font-semibold">
                Curadoria Editorial Obrigatória
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#5A6577]">
                Nenhum curso é publicado sem revisão prévia de ementa, didática,
                materiais complementares e avaliações pela direção acadêmica.
              </p>
            </div>

            <div className="border-t-2 border-oxford pt-5">
              <BookOpen className="h-6 w-6 text-gold-dark" />
              <h3 className="mt-3 text-xl font-semibold">
                Ambiente Protegido e Avaliativo
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#5A6577]">
                Videoaulas hospedadas com proteção contra download e marca
                d&apos;água personalizada, apostilas em PDF, progresso por aula e
                questionários por módulo.
              </p>
            </div>

            <div className="border-t-2 border-oxford pt-5">
              <Award className="h-6 w-6 text-gold-dark" />
              <h3 className="mt-3 text-xl font-semibold">
                Certificado Digital com QR Code
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#5A6577]">
                Emitido automaticamente ao concluir 100% do curso com aprovação
                mínima, com código público verificável por empresas e
                instituições.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Corpo Docente */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="flex flex-col items-start justify-between gap-4 border-b border-border-warm pb-6 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gold-dark">
              Professores Parceiros
            </p>
            <h2 className="mt-1.5 text-3xl font-semibold text-oxford">
              Conheça o corpo docente
            </h2>
          </div>
          <Link
            href="/professores"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-oxford hover:text-gold-dark"
          >
            Todos os professores
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-8 grid gap-7 md:grid-cols-3">
          {instructors.map((inst) => (
            <Link
              key={inst.id}
              href={`/professores/${inst.slug}`}
              className="academic-card academic-card-hover flex flex-col rounded-xl p-6"
            >
              <div className="flex items-center gap-4">
                {inst.photoUrl ? (
                  <img
                    src={inst.photoUrl}
                    alt={inst.user.name}
                    className="h-16 w-16 rounded-full object-cover border border-border-warm"
                  />
                ) : (
                  <div className="flex h-16 w-16 items-center justify-center rounded-full bg-oxford text-lg font-semibold text-[#D8B878]">
                    {inst.user.name.slice(0, 2).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-xs font-semibold uppercase tracking-wider text-gold-dark">
                    {inst.academicTitle}
                  </p>
                  <h3 className="font-serif text-xl font-semibold text-oxford truncate">
                    {inst.user.name}
                  </h3>
                  {inst.institution && (
                    <p className="text-xs text-[#5A6577] truncate">
                      {inst.institution}
                    </p>
                  )}
                </div>
              </div>
              <p className="mt-4 line-clamp-3 text-sm leading-relaxed text-[#475569]">
                {inst.bio}
              </p>
              <div className="mt-auto flex items-center justify-between pt-5 text-xs font-medium text-oxford">
                <span>
                  {inst._count.courses}{" "}
                  {inst._count.courses === 1 ? "curso publicado" : "cursos publicados"}
                </span>
                <span className="text-gold-dark">Ver perfil acadêmico →</span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Trilhas & Ecossistema de Parceiros */}
      <section className="mx-auto max-w-7xl px-4 pb-6 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-12">
          {/* Trilhas futuras */}
          <div className="academic-card rounded-2xl p-8 lg:col-span-7">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-gold-dark">
              <Layers className="h-4 w-4" />
              Estrutura Escalável
            </div>
            <h2 className="mt-2 text-2xl font-semibold sm:text-3xl">
              Trilhas de Aprendizagem, Turmas & Especializações
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#475569]">
              A arquitetura do {BRAND.name} foi projetada para combinar cursos
              livres e de extensão em percursos formativos mais longos — como
              especializações e futuras pós-graduações com turmas dedicadas.
            </p>
            <div className="mt-6 space-y-3">
              {tracks.map((track) => (
                <div
                  key={track.id}
                  className="rounded-lg border border-border-warm bg-ivory p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-serif text-lg font-semibold text-oxford">
                      {track.title}
                    </h3>
                    <span className="text-xs font-semibold text-gold-dark">
                      {track.workloadHours}h · {track._count.courses} módulos
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#5A6577]">{track.subtitle}</p>
                  {track.cohorts[0] && (
                    <p className="mt-2 text-xs font-medium text-oxford">
                      Próxima turma: {track.cohorts[0].name}
                    </p>
                  )}
                </div>
              ))}
            </div>
            <div className="mt-5">
              <Link
                href="/trilhas"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-oxford hover:text-gold-dark"
              >
                Conhecer trilhas e turmas
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          {/* CTA Professores & Revendedores */}
          <div className="rounded-2xl bg-oxford p-8 text-white lg:col-span-5 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#D8B878]">
                <Users className="h-4 w-4" />
                Ecossistema com Split Automático
              </div>
              <h2 className="mt-2 font-serif text-2xl font-semibold text-white sm:text-3xl">
                Ensine ou divulgue cursos de excelência
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#CBD5E1]">
                Divisão financeira automática a cada venda entre professor,
                plataforma e revendedor autorizado, com extrato detalhado em
                tempo real.
              </p>

              <ul className="mt-5 space-y-2.5 text-sm text-[#E2E8F0]">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#D8B878]" />
                  <span>
                    Professores parceiros publicam sob curadoria e personalizam
                    seus certificados.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#D8B878]" />
                  <span>
                    Revendedores autorizados recebem link rastreável e comissão
                    automática.
                  </span>
                </li>
              </ul>
            </div>

            <div className="mt-8 grid gap-3 sm:grid-cols-2">
              <Link
                href="/cadastro?perfil=INSTRUCTOR"
                className="rounded-md bg-[#D8B878] px-4 py-2.5 text-center text-xs font-semibold text-oxford hover:bg-[#E5C98E] transition-colors"
              >
                Cadastrar como Professor
              </Link>
              <Link
                href="/cadastro?perfil=AFFILIATE"
                className="rounded-md border border-[#3B557D] px-4 py-2.5 text-center text-xs font-semibold text-white hover:bg-navy transition-colors"
              >
                Ser Revendedor
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
