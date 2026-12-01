import type { Metadata } from "next";
import Link from "next/link";
import { Search } from "lucide-react";
import { prisma } from "@/lib/db";
import { COURSE_AREAS, COURSE_LEVELS } from "@/config/brand";
import { CourseCard } from "@/components/catalog/CourseCard";

export const metadata: Metadata = {
  title: "Catálogo de Cursos",
  description:
    "Explore cursos online avaliados pela curadoria acadêmica, com aulas protegidas e certificado verificável.",
};

export const dynamic = "force-dynamic";

export default async function CursosCatalogPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; area?: string; level?: string }>;
}) {
  const params = await searchParams;
  const q = params.q?.trim() || "";
  const area = params.area?.trim() || "";
  const level = params.level?.trim() || "";

  const courses = await prisma.course.findMany({
    where: {
      status: "PUBLISHED",
      ...(area ? { area } : {}),
      ...(level ? { level } : {}),
      ...(q
        ? {
            OR: [
              { title: { contains: q, mode: "insensitive" } },
              { subtitle: { contains: q, mode: "insensitive" } },
              { area: { contains: q, mode: "insensitive" } },
            ],
          }
        : {}),
    },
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
  });

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="border-b border-border-warm pb-8">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gold-dark">
          Formação Continuada
        </p>
        <h1 className="mt-2 text-3xl font-semibold sm:text-4xl">
          Catálogo de Cursos
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-[#5A6577]">
          Todos os cursos publicados passaram por revisão editorial e pedagógica
          da nossa equipe acadêmica.
        </p>

        {/* Barra de busca e filtros */}
        <form
          method="GET"
          action="/cursos"
          className="mt-6 grid gap-3 sm:grid-cols-12"
        >
          <div className="relative sm:col-span-5">
            <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#64748B]" />
            <input
              type="text"
              name="q"
              defaultValue={q}
              placeholder="Buscar por tema, título ou palavra-chave..."
              className="w-full rounded-md border border-border-warm bg-paper py-2.5 pl-10 pr-3.5 text-sm text-oxford outline-none focus:border-oxford"
            />
          </div>
          <div className="sm:col-span-3">
            <select
              name="area"
              defaultValue={area}
              className="w-full rounded-md border border-border-warm bg-paper px-3 py-2.5 text-sm text-oxford outline-none focus:border-oxford"
            >
              <option value="">Todas as áreas</option>
              {COURSE_AREAS.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <select
              name="level"
              defaultValue={level}
              className="w-full rounded-md border border-border-warm bg-paper px-3 py-2.5 text-sm text-oxford outline-none focus:border-oxford"
            >
              <option value="">Todos os níveis</option>
              {COURSE_LEVELS.map((lv) => (
                <option key={lv.value} value={lv.value}>
                  {lv.label}
                </option>
              ))}
            </select>
          </div>
          <div className="flex gap-2 sm:col-span-2">
            <button
              type="submit"
              className="flex-1 rounded-md bg-oxford px-4 py-2.5 text-sm font-medium text-white hover:bg-navy transition-colors"
            >
              Filtrar
            </button>
            {(q || area || level) && (
              <Link
                href="/cursos"
                className="rounded-md border border-border-warm bg-paper px-3 py-2.5 text-sm text-[#5A6577] hover:text-oxford"
              >
                Limpar
              </Link>
            )}
          </div>
        </form>
      </div>

      {courses.length === 0 ? (
        <div className="academic-card mt-10 rounded-xl p-12 text-center">
          <h2 className="text-2xl font-semibold">Nenhum curso encontrado</h2>
          <p className="mt-2 text-sm text-[#5A6577]">
            Tente ajustar os filtros ou explorar todo o catálogo disponível.
          </p>
          <Link
            href="/cursos"
            className="mt-5 inline-flex rounded-md bg-oxford px-4 py-2 text-sm font-medium text-white"
          >
            Ver todos os cursos
          </Link>
        </div>
      ) : (
        <div className="mt-8 grid gap-7 md:grid-cols-2 lg:grid-cols-3">
          {courses.map((course) => (
            <CourseCard key={course.id} course={course} />
          ))}
        </div>
      )}
    </div>
  );
}
