import Link from "next/link";
import { GraduationCap } from "lucide-react";
import { BRAND } from "@/config/brand";

export function SiteFooter() {
  return (
    <footer className="no-print mt-20 border-t border-[#1D3252] bg-oxford text-[#CBD5E1]">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-md bg-[#1B3154] border border-[#2D476E]">
                <GraduationCap className="h-5 w-5 text-[#D8B878]" />
              </div>
              <div>
                <p className="font-serif text-lg font-semibold text-white">
                  {BRAND.name}
                </p>
                <p className="text-[11px] uppercase tracking-[0.14em] text-[#94A3B8]">
                  {BRAND.tagline}
                </p>
              </div>
            </div>
            <p className="text-sm leading-relaxed text-[#94A3B8]">
              {BRAND.subtitle}
            </p>
            <p className="text-xs text-[#64748B]">
              {BRAND.legalName} — CNPJ {BRAND.cnpj} · {BRAND.cityState}
            </p>
          </div>

          <div>
            <h3 className="font-sans text-xs font-semibold uppercase tracking-[0.14em] text-[#D8B878]">
              Acadêmico
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <Link href="/cursos" className="hover:text-white transition-colors">
                  Catálogo de Cursos
                </Link>
              </li>
              <li>
                <Link href="/professores" className="hover:text-white transition-colors">
                  Corpo Docente
                </Link>
              </li>
              <li>
                <Link href="/trilhas" className="hover:text-white transition-colors">
                  Trilhas & Especializações
                </Link>
              </li>
              <li>
                <Link
                  href="/certificados/validar"
                  className="hover:text-white transition-colors"
                >
                  Validar Certificado Digital
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-sans text-xs font-semibold uppercase tracking-[0.14em] text-[#D8B878]">
              Parcerias
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <Link
                  href="/cadastro?perfil=INSTRUCTOR"
                  className="hover:text-white transition-colors"
                >
                  Publique seu Curso (Professor)
                </Link>
              </li>
              <li>
                <Link
                  href="/cadastro?perfil=AFFILIATE"
                  className="hover:text-white transition-colors"
                >
                  Programa de Revendedores
                </Link>
              </li>
              <li>
                <Link href="/entrar" className="hover:text-white transition-colors">
                  Acesso aos Painéis
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-sans text-xs font-semibold uppercase tracking-[0.14em] text-[#D8B878]">
              Conformidade & Suporte
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <Link href="/lgpd" className="hover:text-white transition-colors">
                  Privacidade e LGPD
                </Link>
              </li>
              <li>
                <Link href="/reembolso" className="hover:text-white transition-colors">
                  Política de Reembolso ({BRAND.defaultRefundDays} dias)
                </Link>
              </li>
              <li className="text-xs text-[#94A3B8] pt-1">
                Secretaria: {BRAND.supportEmail}
              </li>
              <li className="text-xs text-[#94A3B8]">
                Encarregado (DPO): {BRAND.dpoEmail}
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-start justify-between gap-3 border-t border-[#1D3252] pt-6 text-xs text-[#64748B] sm:flex-row sm:items-center">
          <p>
            © {new Date().getFullYear()} {BRAND.name}. Todos os direitos reservados.
          </p>
          <p>Ambiente em conformidade com a Lei nº 13.709/2018 (LGPD).</p>
        </div>
      </div>
    </footer>
  );
}
