import Link from "next/link";
import { BookOpen, Home, SearchX } from "lucide-react";

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[70vh] max-w-2xl items-center justify-center px-4 py-16">
      <div className="academic-card w-full rounded-xl p-8 text-center sm:p-12">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-gold-soft text-gold-dark">
          <SearchX className="h-6 w-6" />
        </div>
        <p className="mt-5 text-xs font-semibold uppercase tracking-[0.18em] text-gold-dark">
          Erro 404 · Página não encontrada
        </p>
        <h1 className="mt-2 font-serif text-3xl font-semibold text-oxford sm:text-4xl">
          O endereço solicitado não está disponível
        </h1>
        <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-[#5A6577]">
          O curso, aula ou página que você tentou acessar pode ter sido movido,
          arquivado pela curadoria ou conter um endereço incorreto.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-md bg-oxford px-5 py-2.5 text-sm font-medium text-white hover:bg-navy transition-colors"
          >
            <Home className="h-4 w-4" />
            Voltar ao início
          </Link>
          <Link
            href="/cursos"
            className="inline-flex items-center gap-2 rounded-md border border-border-warm bg-ivory px-5 py-2.5 text-sm font-medium text-oxford hover:border-oxford transition-colors"
          >
            <BookOpen className="h-4 w-4" />
            Explorar catálogo
          </Link>
        </div>
      </div>
    </div>
  );
}
