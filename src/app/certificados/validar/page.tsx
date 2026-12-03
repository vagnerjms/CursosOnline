import type { Metadata } from "next";
import Link from "next/link";
import { ShieldCheck, Search, XCircle, Award } from "lucide-react";
import { prisma } from "@/lib/db";
import { BRAND } from "@/config/brand";
import { formatDateLongBR } from "@/lib/domain/constants";

export const metadata: Metadata = {
  title: "Validar Certificado Digital",
  description: `Verifique a autenticidade de certificados digitais emitidos pelo ${BRAND.name}.`,
};

export const dynamic = "force-dynamic";

export default async function ValidateCertificatePage({
  searchParams,
}: {
  searchParams: Promise<{ codigo?: string }>;
}) {
  const params = await searchParams;
  const rawCode = params.codigo?.trim().toUpperCase() || "";

  const certificate = rawCode
    ? await prisma.certificate.findUnique({
        where: { verificationCode: rawCode },
        include: {
          course: { select: { slug: true, area: true } },
        },
      })
    : null;

  return (
    <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6 lg:px-8">
      <div className="text-center">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gold-dark">
          Autenticidade Pública · {BRAND.name}
        </p>
        <h1 className="mt-2 text-3xl font-semibold sm:text-4xl">
          Validar Certificado Digital
        </h1>
        <p className="mx-auto mt-2 max-w-xl text-sm text-[#5A6577]">
          Informe o código impresso no certificado (ou escaneie o QR Code) para
          confirmar sua autenticidade diretamente em nossa base acadêmica.
        </p>
      </div>

      {/* Formulário de busca */}
      <form
        method="GET"
        action="/certificados/validar"
        className="academic-card mt-8 flex flex-col gap-3 rounded-xl p-5 sm:flex-row"
      >
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#64748B]" />
          <input
            type="text"
            name="codigo"
            defaultValue={rawCode}
            placeholder="Ex.: VER-2026-DIR001"
            className="w-full rounded-md border border-border-warm bg-ivory/60 py-2.5 pl-10 pr-3.5 font-mono text-sm uppercase text-oxford outline-none focus:border-oxford focus:bg-white"
          />
        </div>
        <button
          type="submit"
          className="rounded-md bg-oxford px-6 py-2.5 text-sm font-semibold text-white hover:bg-navy transition-colors"
        >
          Verificar autenticidade
        </button>
      </form>

      {(process.env.NEXT_PUBLIC_DEMO_MODE === "true" ||
        process.env.NODE_ENV !== "production") && (
        <p className="mt-3 text-center text-xs text-[#5A6577]">
          Exemplo válido de demonstração:{" "}
          <Link
            href="/certificados/validar?codigo=VER-2026-DIR001"
            className="font-mono font-semibold text-oxford underline decoration-gold underline-offset-4"
          >
            VER-2026-DIR001
          </Link>
        </p>
      )}

      {/* Resultado */}
      {rawCode && certificate && (
        <div className="academic-card mt-8 overflow-hidden rounded-xl border-[#BBE0C8]">
          <div className="flex items-center gap-3 bg-[#ECF7F0] px-6 py-4 text-[#166534] border-b border-[#BBE0C8]">
            <ShieldCheck className="h-6 w-6 shrink-0" />
            <div>
              <p className="text-sm font-bold uppercase tracking-wider">
                Certificado Autêntico e Válido
              </p>
              <p className="text-xs">
                Registro verificado na base oficial do {BRAND.name}.
              </p>
            </div>
          </div>

          <dl className="grid gap-4 p-6 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs uppercase tracking-wider text-[#5A6577]">
                Concluinte
              </dt>
              <dd className="mt-1 font-serif text-lg font-semibold text-oxford">
                {certificate.studentName}
              </dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wider text-[#5A6577]">
                Código de Autenticidade
              </dt>
              <dd className="mt-1 font-mono text-sm font-bold text-oxford">
                {certificate.verificationCode}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs uppercase tracking-wider text-[#5A6577]">
                Curso Concluído
              </dt>
              <dd className="mt-1 font-serif text-lg font-semibold text-oxford">
                {certificate.courseTitle}
              </dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wider text-[#5A6577]">
                Carga Horária Certificada
              </dt>
              <dd className="mt-1 font-semibold text-oxford">
                {certificate.workloadHours} horas
              </dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wider text-[#5A6577]">
                Data de Emissão
              </dt>
              <dd className="mt-1 font-semibold text-oxford">
                {formatDateLongBR(certificate.issuedAt)}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs uppercase tracking-wider text-[#5A6577]">
                Docente Responsável
              </dt>
              <dd className="mt-1 font-semibold text-oxford">
                {certificate.signatureName} —{" "}
                <span className="font-normal text-[#5A6577]">
                  {certificate.signatureRole}
                </span>
              </dd>
            </div>
          </dl>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-warm bg-ivory px-6 py-4">
            <span className="text-[11px] text-[#5A6577]">
              Dados pessoais sensíveis (CPF/e-mail) são preservados em
              conformidade com a LGPD.
            </span>
            <Link
              href={`/certificados/${certificate.verificationCode}`}
              className="inline-flex items-center gap-1.5 rounded-md bg-oxford px-4 py-2 text-xs font-semibold text-white hover:bg-navy"
            >
              <Award className="h-3.5 w-3.5" />
              Visualizar diploma completo
            </Link>
          </div>
        </div>
      )}

      {rawCode && !certificate && (
        <div className="mt-8 flex items-start gap-3 rounded-xl border border-[#F3C6C6] bg-[#FDF2F2] p-6 text-sm text-[#991B1B]">
          <XCircle className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <p className="font-semibold">
              Nenhum certificado encontrado para o código &ldquo;{rawCode}&rdquo;
            </p>
            <p className="mt-1 text-xs">
              Verifique se o código foi digitado corretamente (incluindo hifens)
              ou entre em contato com a secretaria acadêmica ({BRAND.supportEmail}
              ).
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
