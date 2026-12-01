import type { Metadata } from "next";
import Link from "next/link";
import { RotateCcw, Clock, CheckCircle2 } from "lucide-react";
import { BRAND } from "@/config/brand";

export const metadata: Metadata = {
  title: "Política de Reembolso",
  description: `Condições transparentes de garantia e reembolso de cursos no ${BRAND.name}.`,
};

export default function ReembolsoPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8">
      <div className="border-b border-border-warm pb-8">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gold-dark">
          Transparência Contratual · Art. 49 do CDC
        </p>
        <h1 className="mt-2 text-3xl font-semibold sm:text-4xl">
          Política de Reembolso e Cancelamento
        </h1>
        <p className="mt-3 text-base text-[#5A6577]">
          Garantimos processo claro, objetivo e auditável para pedidos de reembolso em
          todos os cursos oferecidos no {BRAND.name}.
        </p>
      </div>

      <div className="mt-8 grid gap-5 sm:grid-cols-3">
        <div className="academic-card rounded-lg p-5">
          <Clock className="h-5 w-5 text-gold-dark" />
          <h2 className="mt-3 font-sans text-sm font-semibold text-oxford">
            Garantia de {BRAND.defaultRefundDays} dias
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-[#5A6577]">
            Direito de arrependimento incondicional em até {BRAND.defaultRefundDays}{" "}
            dias corridos após a confirmação da compra.
          </p>
        </div>
        <div className="academic-card rounded-lg p-5">
          <RotateCcw className="h-5 w-5 text-gold-dark" />
          <h2 className="mt-3 font-sans text-sm font-semibold text-oxford">
            Estorno Automático do Split
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-[#5A6577]">
            Ao aprovar o reembolso, a plataforma estorna integralmente os lançamentos
            no livro-razão (Plataforma, Professor e Revendedor).
          </p>
        </div>
        <div className="academic-card rounded-lg p-5">
          <CheckCircle2 className="h-5 w-5 text-gold-dark" />
          <h2 className="mt-3 font-sans text-sm font-semibold text-oxford">
            Solicitação Direta
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-[#5A6577]">
            O aluno acompanha todos os pedidos e pode solicitar cancelamento diretamente
            na Área do Aluno ou pela Secretaria.
          </p>
        </div>
      </div>

      <article className="academic-card mt-8 space-y-6 rounded-xl p-8 text-sm leading-relaxed text-[#2D3748]">
        <section>
          <h2 className="text-xl font-semibold">1. Prazo de Garantia Incondicional</h2>
          <p className="mt-2">
            Conforme o Art. 49 do Código de Defesa do Consumidor, o aluno pode solicitar
            o cancelamento e reembolso integral de 100% do valor pago em até{" "}
            <strong>{BRAND.defaultRefundDays} dias corridos</strong> contados da data de
            confirmação do pagamento, desde que o certificado de conclusão ainda não
            tenha sido emitido.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold">2. Forma de Restituição por Meio de Pagamento</h2>
          <ul className="mt-2 list-disc space-y-1.5 pl-5">
            <li>
              <strong>Pix:</strong> devolução para a mesma chave/conta de origem em até
              2 dias úteis após confirmação.
            </li>
            <li>
              <strong>Cartão de Crédito:</strong> estorno enviado imediatamente à
              operadora do cartão, podendo constar na fatura vigente ou subsequente.
            </li>
            <li>
              <strong>Boleto Bancário:</strong> restituição via Pix para a conta de
              titularidade do aluno em até 5 dias úteis.
            </li>
          </ul>
        </section>

        <section>
          <h2 className="text-xl font-semibold">3. Efeitos do Reembolso</h2>
          <p className="mt-2">
            Confirmado o reembolso, a matrícula do curso é encerrada, o acesso às
            videoaulas protegidas é revogado e eventuais comissões e repasses vinculados
            ao pedido são estornados automaticamente no painel financeiro.
          </p>
        </section>

        <div className="pt-2">
          <Link
            href="/cursos"
            className="inline-flex items-center rounded-md bg-oxford px-4 py-2.5 text-sm font-medium text-white hover:bg-navy transition-colors"
          >
            Explorar catálogo de cursos
          </Link>
        </div>
      </article>
    </div>
  );
}
