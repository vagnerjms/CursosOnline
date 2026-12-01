import type { Metadata } from "next";
import Link from "next/link";
import { Award, ArrowRight } from "lucide-react";
import { prisma } from "@/lib/db";

export const metadata: Metadata = {
  title: "Corpo Docente",
  description:
    "Conheça os professores, pesquisadores e especialistas parceiros da plataforma.",
};

export const dynamic = "force-dynamic";

export default async function ProfessoresPage() {
  const instructors = await prisma.instructorProfile.findMany({
    include: {
      user: { select: { name: true } },
      courses: {
        where: { status: "PUBLISHED" },
        select: { id: true, title: true, slug: true, area: true },
      },
    },
    orderBy: { createdAt: "asc" },
  });

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="border-b border-border-warm pb-8">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gold-dark">
          Autoridade Acadêmica
        </p>
        <h1 className="mt-2 text-3xl font-semibold sm:text-4xl">
          Corpo Docente & Professores Parceiros
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-[#5A6577]">
          Mestres, doutores e líderes de mercado responsáveis pela concepção
          pedagógica e certificação de cada curso.
        </p>
      </div>

      <div className="mt-10 grid gap-8 md:grid-cols-2 lg:grid-cols-3">
        {instructors.map((inst) => (
          <article
            key={inst.id}
            className="academic-card academic-card-hover flex flex-col rounded-xl p-6"
          >
            <div className="flex items-center gap-4">
              {inst.photoUrl ? (
                <img
                  src={inst.photoUrl}
                  alt={inst.user.name}
                  className="h-20 w-20 rounded-xl object-cover border border-border-warm"
                />
              ) : (
                <div className="flex h-20 w-20 items-center justify-center rounded-xl bg-oxford text-xl font-semibold text-[#D8B878]">
                  {inst.user.name.slice(0, 2).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wider text-gold-dark">
                  {inst.academicTitle}
                </p>
                <h2 className="font-serif text-xl font-semibold text-oxford">
                  {inst.user.name}
                </h2>
                {inst.institution && (
                  <p className="text-xs text-[#5A6577]">{inst.institution}</p>
                )}
              </div>
            </div>

            <p className="mt-4 text-xs font-medium text-oxford">
              {inst.headline}
            </p>
            <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-[#475569]">
              {inst.bio}
            </p>

            <div className="mt-5 border-t border-border-warm pt-4">
              <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5A6577]">
                <Award className="h-3.5 w-3.5 text-gold-dark" />
                {inst.courses.length}{" "}
                {inst.courses.length === 1
                  ? "curso publicado"
                  : "cursos publicados"}
              </p>
            </div>

            <Link
              href={`/professores/${inst.slug}`}
              className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-oxford hover:text-gold-dark"
            >
              Ver perfil e cursos
              <ArrowRight className="h-4 w-4" />
            </Link>
          </article>
        ))}
      </div>
    </div>
  );
}
