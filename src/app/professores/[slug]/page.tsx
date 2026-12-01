import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GraduationCap, ExternalLink, ShieldCheck } from "lucide-react";
import { prisma } from "@/lib/db";
import { CourseCard } from "@/components/catalog/CourseCard";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const inst = await prisma.instructorProfile.findUnique({
    where: { slug },
    include: { user: { select: { name: true } } },
  });
  if (!inst) return { title: "Professor não encontrado" };
  return {
    title: `${inst.academicTitle} ${inst.user.name}`,
    description: inst.headline,
  };
}

export default async function ProfessorProfilePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const instructor = await prisma.instructorProfile.findUnique({
    where: { slug },
    include: {
      user: { select: { name: true } },
      courses: {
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
        orderBy: { publishedAt: "desc" },
      },
    },
  });

  if (!instructor) notFound();

  const educationLines = instructor.education
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  return (
    <div>
      {/* Cabeçalho do perfil docente */}
      <section className="border-b border-border-warm bg-paper">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid items-start gap-8 lg:grid-cols-12">
            <div className="lg:col-span-3">
              {instructor.photoUrl ? (
                <img
                  src={instructor.photoUrl}
                  alt={instructor.user.name}
                  className="aspect-square w-full max-w-[260px] rounded-2xl object-cover border border-border-warm shadow-md"
                />
              ) : (
                <div className="flex aspect-square w-full max-w-[260px] items-center justify-center rounded-2xl bg-oxford text-5xl font-serif font-semibold text-[#D8B878]">
                  {instructor.user.name.slice(0, 2).toUpperCase()}
                </div>
              )}
            </div>

            <div className="lg:col-span-9">
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-xs font-semibold uppercase tracking-[0.16em] text-gold-dark">
                  {instructor.academicTitle}
                </span>
                {instructor.verified && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#ECF7F0] px-2.5 py-0.5 text-xs font-medium text-[#166534] border border-[#BBE0C8]">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Docente Verificado
                  </span>
                )}
              </div>

              <h1 className="mt-2 text-3xl font-semibold sm:text-4xl">
                {instructor.academicTitle} {instructor.user.name}
              </h1>
              <p className="mt-2 text-base font-medium text-[#475569]">
                {instructor.headline}
              </p>

              <p className="mt-5 max-w-3xl text-sm leading-relaxed text-[#2D3748]">
                {instructor.bio}
              </p>

              {/* Formação Acadêmica */}
              {educationLines.length > 0 && (
                <div className="mt-6 rounded-xl border border-border-warm bg-ivory p-5">
                  <h2 className="flex items-center gap-2 font-sans text-xs font-semibold uppercase tracking-wider text-oxford">
                    <GraduationCap className="h-4 w-4 text-gold-dark" />
                    Formação Acadêmica & Titulação
                  </h2>
                  <ul className="mt-3 space-y-1.5 text-sm text-[#2D3748]">
                    {educationLines.map((line, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-gold" />
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Links externos */}
              <div className="mt-5 flex flex-wrap gap-3 text-xs font-semibold">
                {instructor.lattesUrl && (
                  <a
                    href={instructor.lattesUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-md border border-border-warm bg-paper px-3.5 py-2 text-oxford hover:border-oxford"
                  >
                    Currículo Lattes
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
                {instructor.linkedinUrl && (
                  <a
                    href={instructor.linkedinUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-md border border-border-warm bg-paper px-3.5 py-2 text-oxford hover:border-oxford"
                  >
                    LinkedIn Acadêmico
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Cursos ministrados */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="border-b border-border-warm pb-4">
          <h2 className="text-2xl font-semibold">
            Cursos ministrados por {instructor.academicTitle}{" "}
            {instructor.user.name}
          </h2>
        </div>

        {instructor.courses.length === 0 ? (
          <p className="mt-6 text-sm text-[#5A6577]">
            Este professor ainda não possui cursos publicados no catálogo.
          </p>
        ) : (
          <div className="mt-7 grid gap-7 md:grid-cols-2 lg:grid-cols-3">
            {instructor.courses.map((course) => (
              <CourseCard key={course.id} course={course} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
