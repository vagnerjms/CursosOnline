import type { Metadata } from "next";
import Link from "next/link";
import { ShieldCheck, Lock, FileText, Mail } from "lucide-react";
import { BRAND } from "@/config/brand";

export const metadata: Metadata = {
  title: "Privacidade e Conformidade LGPD",
  description: `Política de Privacidade, bases legais e direitos do titular conforme a LGPD no ${BRAND.name}.`,
};

export default function LgpdPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8">
      <div className="border-b border-border-warm pb-8">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gold-dark">
          Conformidade Regulatória · Versão {BRAND.lgpdPolicyVersion}
        </p>
        <h1 className="mt-2 text-3xl font-semibold sm:text-4xl">
          Política de Privacidade e Proteção de Dados (LGPD)
        </h1>
        <p className="mt-3 text-base text-[#5A6577]">
          Em conformidade com a Lei nº 13.709/2018 (Lei Geral de Proteção de Dados
          Pessoais), detalhamos como o {BRAND.name} coleta, trata, protege e permite o
          controle dos seus dados pessoais.
        </p>
      </div>

      <div className="mt-10 grid gap-5 sm:grid-cols-3">
        <div className="academic-card rounded-lg p-5">
          <ShieldCheck className="h-5 w-5 text-gold-dark" />
          <h2 className="mt-3 font-sans text-sm font-semibold text-oxford">
            Finalidade & Necessidade
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-[#5A6577]">
            Coletamos estritamente os dados necessários para matrícula, emissão de
            certificados, pagamento com split e cumprimento fiscal.
          </p>
        </div>
        <div className="academic-card rounded-lg p-5">
          <Lock className="h-5 w-5 text-gold-dark" />
          <h2 className="mt-3 font-sans text-sm font-semibold text-oxford">
            Segurança & Auditoria
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-[#5A6577]">
            Senhas armazenadas com hash criptográfico, sessões HttpOnly e registro
            auditável de consentimentos.
          </p>
        </div>
        <div className="academic-card rounded-lg p-5">
          <FileText className="h-5 w-5 text-gold-dark" />
          <h2 className="mt-3 font-sans text-sm font-semibold text-oxford">
            Portabilidade & Exclusão
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-[#5A6577]">
            Titulares autenticados podem exportar seus dados em JSON diretamente na
            Área do Aluno ou acionar o DPO.
          </p>
        </div>
      </div>

      <article className="academic-card mt-8 space-y-6 rounded-xl p-8 text-sm leading-relaxed text-[#2D3748]">
        <section>
          <h2 className="text-xl font-semibold">1. Controlador e Encarregado (DPO)</h2>
          <p className="mt-2">
            O controlador dos dados pessoais tratados nesta plataforma é{" "}
            <strong>{BRAND.legalName}</strong> (CNPJ {BRAND.cnpj}), com sede em{" "}
            {BRAND.cityState}. Para solicitações relativas aos direitos do titular,
            entre em contato com nosso Encarregado de Proteção de Dados (DPO) pelo
            e-mail <strong>{BRAND.dpoEmail}</strong>.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold">2. Dados Tratados e Bases Legais</h2>
          <ul className="mt-2 list-disc space-y-1.5 pl-5">
            <li>
              <strong>Execução de contrato (Art. 7º, V):</strong> nome completo,
              e-mail, CPF, histórico de matrículas, progresso nas aulas, notas em
              avaliações e emissão de certificados digitais verificáveis.
            </li>
            <li>
              <strong>Cumprimento de obrigação legal (Art. 7º, II):</strong> registros
              financeiros, comprovantes de pagamento, notas fiscais e repasses a
              professores e revendedores.
            </li>
            <li>
              <strong>Consentimento (Art. 7º, I):</strong> comunicações acadêmicas e
              informativos opcionais, com registro auditável de versão e data.
            </li>
          </ul>
        </section>

        <section>
          <h2 className="text-xl font-semibold">3. Validação Pública de Certificados</h2>
          <p className="mt-2">
            Ao concluir um curso, o certificado recebe um código único e QR Code. Na
            página pública de validação, são exibidos exclusivamente o nome do
            concluinte, o título do curso, a carga horária, o docente responsável e a
            data de emissão — jamais CPF, e-mail ou telefone.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold">4. Direitos do Titular (Art. 18 da LGPD)</h2>
          <p className="mt-2">
            Você tem direito a confirmar a existência de tratamento, acessar e corrigir
            dados incompletos, solicitar anonimização ou eliminação de dados
            desnecessários e requisitar a portabilidade dos seus dados. Alunos
            autenticados podem baixar o relatório completo de dados pessoais na{" "}
            <Link href="/aluno" className="font-medium text-oxford underline">
              Área do Aluno
            </Link>
            .
          </p>
        </section>

        <div className="flex items-center gap-3 rounded-lg border border-border-warm bg-ivory p-4 text-xs text-[#475569]">
          <Mail className="h-4 w-4 shrink-0 text-gold-dark" />
          <span>
            Canal direto do Encarregado (DPO): <strong>{BRAND.dpoEmail}</strong> ·
            Prazo médio de resposta: até 5 dias úteis.
          </span>
        </div>
      </article>
    </div>
  );
}
