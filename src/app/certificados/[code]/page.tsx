import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { GraduationCap, ShieldCheck } from "lucide-react";
import { prisma } from "@/lib/db";
import { BRAND } from "@/config/brand";
import { formatDateLongBR } from "@/lib/domain/constants";
import { generateCertificateQrDataUrl } from "@/lib/services/certificate";
import { PrintCertificateButton } from "@/components/certificate/PrintCertificateButton";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ code: string }>;
}): Promise<Metadata> {
  const { code } = await params;
  return {
    title: `Certificado ${code}`,
    description: `Certificado digital verificável emitido pelo ${BRAND.name}.`,
  };
}

export default async function CertificateDetailPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const cert = await prisma.certificate.findUnique({
    where: { verificationCode: code.toUpperCase() },
  });

  if (!cert) notFound();

  const baseUrl =
    process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const verificationUrl = `${baseUrl}/certificados/validar?codigo=${encodeURIComponent(
    cert.verificationCode
  )}`;
  const qrDataUrl = await generateCertificateQrDataUrl(verificationUrl);

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Ações no topo (ocultas na impressão) */}
      <div className="no-print mb-6 flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/certificados/validar"
          className="text-sm font-medium text-[#5A6577] hover:text-oxford"
        >
          ← Portal de Validação de Certificados
        </Link>
        <div className="flex items-center gap-3">
          <Link
            href={`/certificados/validar?codigo=${cert.verificationCode}`}
            className="inline-flex items-center gap-1.5 rounded-md border border-border-warm bg-paper px-3.5 py-2 text-xs font-semibold text-oxford hover:border-oxford"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-[#166534]" />
            Ver registro público
          </Link>
          <PrintCertificateButton />
        </div>
      </div>

      {/* Folha do Certificado (A4 Paisagem na impressão) */}
      <section
        className="certificate-sheet rounded-xl bg-white p-6 shadow-xl sm:p-10 border-[6px]"
        style={{ borderColor: cert.accentColor || "#B08942" }}
      >
        <div className="border border-border-warm p-6 sm:p-10">
          {/* Cabeçalho institucional */}
          <div className="flex flex-col items-center text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-oxford text-[#D8B878]">
              <GraduationCap className="h-6 w-6" />
            </div>
            <p
              className="mt-3 text-xs font-semibold uppercase tracking-[0.26em]"
              style={{ color: cert.accentColor || "#B08942" }}
            >
              {BRAND.name} · {BRAND.tagline}
            </p>
            <h1 className="mt-3 font-serif text-3xl font-semibold tracking-tight text-oxford sm:text-5xl">
              Certificado de Conclusão
            </h1>
          </div>

          {/* Corpo do diploma */}
          <div className="mx-auto mt-8 max-w-3xl text-center">
            <p className="text-xs uppercase tracking-[0.22em] text-[#5A6577]">
              Certificamos para os devidos fins que
            </p>
            <p className="mt-3 font-serif text-3xl font-semibold italic text-oxford sm:text-4xl">
              {cert.studentName}
            </p>

            <p className="mt-5 text-sm leading-relaxed text-[#2D3748] sm:text-base">
              {cert.customDescription ? (
                cert.customDescription
              ) : (
                <>
                  concluiu com aproveitamento integral o curso{" "}
                  <strong className="text-oxford">{cert.courseTitle}</strong>,
                  cumprindo todas as atividades e avaliações exigidas pela
                  curadoria acadêmica.
                </>
              )}
            </p>

            <div className="mt-5 inline-flex flex-wrap items-center justify-center gap-4 rounded-lg border border-border-warm bg-ivory px-5 py-2.5 text-xs text-oxford">
              <span>
                <strong>Curso:</strong> {cert.courseTitle}
              </span>
              <span>·</span>
              <span>
                <strong>Carga Horária:</strong> {cert.workloadHours} horas
              </span>
              <span>·</span>
              <span>
                <strong>Emissão:</strong> {formatDateLongBR(cert.issuedAt)}
              </span>
            </div>
          </div>

          {/* Assinatura + QR Code de Autenticidade */}
          <div className="mt-10 grid items-end gap-8 border-t border-border-warm pt-7 sm:grid-cols-12">
            <div className="sm:col-span-5">
              <div className="w-64 border-b border-oxford/40 pb-1">
                <p className="font-serif text-lg italic text-oxford">
                  {cert.signatureName}
                </p>
              </div>
              <p className="mt-1.5 text-xs font-semibold text-oxford">
                {cert.signatureName}
              </p>
              <p className="text-[11px] text-[#5A6577]">{cert.signatureRole}</p>
            </div>

            <div className="sm:col-span-4 text-left sm:text-center">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-oxford">
                {BRAND.legalName}
              </p>
              <p className="text-[11px] text-[#5A6577]">
                CNPJ {BRAND.cnpj} · {BRAND.cityState}
              </p>
              <p className="mt-1 text-[11px] text-[#5A6577]">
                Autenticidade verificável em{" "}
                <span className="font-mono text-oxford">
                  /certificados/validar
                </span>
              </p>
            </div>

            <div className="flex items-center gap-3 sm:col-span-3 sm:justify-end">
              <div className="text-right">
                <p className="text-[10px] uppercase tracking-wider text-[#5A6577]">
                  Código de Validação
                </p>
                <p className="font-mono text-xs font-bold text-oxford">
                  {cert.verificationCode}
                </p>
              </div>
              <img
                src={qrDataUrl}
                alt={`QR Code de validação do certificado ${cert.verificationCode}`}
                className="h-20 w-20 rounded border border-border-warm p-1 bg-white"
              />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
