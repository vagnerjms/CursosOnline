import Link from "next/link";
import { Clock, Star, Award, BookOpen } from "lucide-react";
import { formatBRL } from "@/lib/domain/constants";

export interface CourseCardData {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  area: string;
  level: string;
  workloadHours: number;
  coverImageUrl: string | null;
  priceCents: number;
  maxInstallments: number;
  instructor: {
    slug: string;
    academicTitle: string;
    photoUrl: string | null;
    user: { name: string };
  };
  ratings: Array<{ rating: number }>;
  _count?: {
    modules?: number;
    enrollments?: number;
  };
}

const LEVEL_LABELS: Record<string, string> = {
  EXTENSAO: "Extensão",
  APERFEICOAMENTO: "Aperfeiçoamento",
  ATUALIZACAO: "Atualização",
  ESPECIALIZACAO: "Especialização",
};

export function CourseCard({ course }: { course: CourseCardData }) {
  const avgRating =
    course.ratings.length > 0
      ? course.ratings.reduce((acc, r) => acc + r.rating, 0) /
        course.ratings.length
      : null;

  const installmentValue = Math.round(
    course.priceCents / Math.min(course.maxInstallments, 6)
  );

  return (
    <article className="academic-card academic-card-hover group flex flex-col overflow-hidden rounded-xl">
      <Link href={`/cursos/${course.slug}`} className="relative block aspect-[16/10] overflow-hidden bg-stone-warm">
        {course.coverImageUrl ? (
          <img
            src={course.coverImageUrl}
            alt={course.title}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-oxford text-[#D8B878]">
            <BookOpen className="h-10 w-10" />
          </div>
        )}
        <div className="absolute left-3 top-3 flex items-center gap-1.5">
          <span className="rounded bg-oxford/90 px-2.5 py-1 text-[11px] font-medium tracking-wide text-[#F8F7F4] backdrop-blur-sm">
            {course.area}
          </span>
          <span className="rounded bg-paper/95 px-2 py-1 text-[11px] font-medium text-oxford backdrop-blur-sm">
            {LEVEL_LABELS[course.level] || course.level}
          </span>
        </div>
      </Link>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-center justify-between gap-2 text-xs text-[#5A6577]">
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3.5 w-3.5 text-gold-dark" />
            {course.workloadHours}h certificadas
          </span>
          {avgRating !== null ? (
            <span className="inline-flex items-center gap-1 font-medium text-oxford">
              <Star className="h-3.5 w-3.5 fill-gold text-gold" />
              {avgRating.toFixed(1)} ({course.ratings.length})
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-gold-dark">
              <Award className="h-3.5 w-3.5" />
              Curadoria verificada
            </span>
          )}
        </div>

        <Link href={`/cursos/${course.slug}`} className="mt-2.5 block">
          <h3 className="font-serif text-xl font-semibold leading-snug text-oxford group-hover:text-navy">
            {course.title}
          </h3>
        </Link>

        <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-[#5A6577]">
          {course.subtitle}
        </p>

        {/* Docente */}
        <Link
          href={`/professores/${course.instructor.slug}`}
          className="mt-4 flex items-center gap-2.5 pt-3 border-t border-border-warm/80 group/prof"
        >
          {course.instructor.photoUrl ? (
            <img
              src={course.instructor.photoUrl}
              alt={course.instructor.user.name}
              className="h-8 w-8 rounded-full object-cover border border-border-warm"
            />
          ) : (
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-stone-warm text-xs font-semibold text-oxford">
              {course.instructor.user.name.slice(0, 2).toUpperCase()}
            </div>
          )}
          <span className="text-xs font-medium text-[#475569] group-hover/prof:text-oxford truncate">
            {course.instructor.academicTitle} {course.instructor.user.name}
          </span>
        </Link>

        {/* Preço e CTA */}
        <div className="mt-auto flex items-end justify-between gap-3 pt-4">
          <div>
            <p className="text-lg font-semibold text-oxford">
              {formatBRL(course.priceCents)}
            </p>
            <p className="text-[11px] text-[#5A6577]">
              ou até {Math.min(course.maxInstallments, 6)}x de{" "}
              {formatBRL(installmentValue)} sem juros
            </p>
          </div>
          <Link
            href={`/cursos/${course.slug}`}
            className="rounded-md border border-oxford px-3.5 py-2 text-xs font-semibold text-oxford hover:bg-oxford hover:text-white transition-colors"
          >
            Ver programa
          </Link>
        </div>
      </div>
    </article>
  );
}
