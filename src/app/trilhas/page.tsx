import type { Metadata } from "next";
import Link from "next/link";
import { Layers, Calendar, Clock, ArrowRight } from "lucide-react";
import { prisma } from "@/lib/db";
import { formatDateBR } from "@/lib/domain/constants";
import { Badge } from "@/components/ui/Badge";

export const metadata: Metadata = {
  title: "Trilhas de Aprendizagem & Especializações",
  description:
    "Estrutura modular preparada para trilhas formativas, turmas e cursos de especialização e pós-graduação.",
};

export const dynamic = "force-dynamic";

export default async function TrilhasPage() {
  const tracks = await prisma.programTrack.findMany({
    where: { active: true },
    include: {
      cohorts: { orderBy: { startsAt: "asc" } },
      courses: {
        where: { status: "PUBLISHED" },
        include: {
          instructor: { include: { user: { select: { name: true } } } },
        },
      },
    },
  });

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="border-b border-border-warm pb-8">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gold-dark">
          Arquitetura Acadêmica Escalável
        </p>
        <h1 className="mt-2 text-3xl font-semibold sm:text-4xl">
          Trilhas de Aprendizagem, Turmas & Especializações
        </h1>
        <p className="mt-2 max-w-3xl text-sm text-[#5A6577]">
          Além dos cursos individuais de extensão e aperfeiçoamento, a plataforma
          já opera sobre uma estrutura modular pronta para formações de longa
          duração, turmas fechadas e programas de pós-graduação.
        </p>
      </div>

      <div className="mt-10 space-y-8">
        {tracks.map((track) => (
          <section key={track.id} className="academic-card rounded-2xl p-8">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <Badge tone="oxford">{track.programType}</Badge>
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-[#5A6577]">
                    <Clock className="h-3.5 w-3.5 text-gold-dark" />
                    {track.workloadHours}h totais previstas
                  </span>
                </div>
                <h2 className="mt-3 text-2xl font-semibold sm:text-3xl">
                  {track.title}
                </h2>
                <p className="mt-1.5 max-w-3xl text-sm text-[#475569]">
                  {track.description}
                </p>
              </div>
              <Layers className="h-8 w-8 text-gold-dark shrink-0" />
            </div>

            {track.cohorts.length > 0 && (
              <div className="mt-6 rounded-xl border border-border-warm bg-ivory p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-oxford">
                  Turmas Programadas
                </p>
                <div className="mt-2.5 flex flex-wrap gap-3">
                  {track.cohorts.map((cohort) => (
                    <div
                      key={cohort.id}
                      className="flex items-center gap-2 rounded-lg border border-border-warm bg-paper px-3.5 py-2 text-xs"
                    >
                      <Calendar className="h-3.5 w-3.5 text-gold-dark" />
                      <span className="font-semibold text-oxford">
                        {cohort.name}
                      </span>
                      <span className="text-[#5A6577]">
                        · Início {formatDateBR(cohort.startsAt)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-6">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#5A6577]">
                Disciplinas / Cursos Integrantes ({track.courses.length})
              </p>
              <div className="mt-3 grid gap-4 md:grid-cols-3">
                {track.courses.map((course, idx) => (
                  <Link
                    key={course.id}
                    href={`/cursos/${course.slug}`}
                    className="rounded-lg border border-border-warm bg-paper p-4 hover:border-oxford transition-colors"
                  >
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-gold-dark">
                      Etapa {idx + 1} · {course.workloadHours}h
                    </span>
                    <h3 className="mt-1 font-serif text-lg font-semibold text-oxford">
                      {course.title}
                    </h3>
                    <p className="mt-1 text-xs text-[#5A6577]">
                      {course.instructor.academicTitle}{" "}
                      {course.instructor.user.name}
                    </p>
                    <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-oxford">
                      Ver disciplina
                      <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
