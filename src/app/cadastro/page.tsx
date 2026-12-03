"use client";

import { useState, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { BookOpen, Briefcase, Share2, ArrowRight } from "lucide-react";
import { BRAND } from "@/config/brand";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { maskCpf, maskPhoneBR } from "@/lib/ui/masks";

type ProfileType = "STUDENT" | "INSTRUCTOR" | "AFFILIATE";

const PROFILE_OPTIONS: Array<{
  type: ProfileType;
  label: string;
  desc: string;
  icon: typeof BookOpen;
}> = [
  {
    type: "STUDENT",
    label: "Aluno",
    desc: "Matricule-se em cursos, acompanhe seu progresso e emita certificados verificáveis.",
    icon: BookOpen,
  },
  {
    type: "INSTRUCTOR",
    label: "Professor (Produtor)",
    desc: "Publique cursos com curadoria acadêmica, personalize certificados e receba via split.",
    icon: Briefcase,
  },
  {
    type: "AFFILIATE",
    label: "Revendedor (Afiliado)",
    desc: "Solicite afiliação a cursos selecionados, divulgue seu link rastreável e ganhe comissão.",
    icon: Share2,
  },
];

function RegisterContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextUrl = searchParams.get("next");
  const safeNextUrl =
    nextUrl && nextUrl.startsWith("/") && !nextUrl.startsWith("//")
      ? nextUrl
      : null;
  const initialParam = searchParams.get("perfil")?.toUpperCase();
  const initialProfile: ProfileType =
    initialParam === "INSTRUCTOR" || initialParam === "AFFILIATE"
      ? initialParam
      : "STUDENT";

  const [profileType, setProfileType] = useState<ProfileType>(initialProfile);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [cpf, setCpf] = useState("");
  const [phone, setPhone] = useState("");
  const [academicTitle, setAcademicTitle] = useState("Prof. Me.");
  const [headline, setHeadline] = useState("");
  const [institution, setInstitution] = useState("");
  const [education, setEducation] = useState("");
  const [bio, setBio] = useState("");
  const [channels, setChannels] = useState("");
  const [pixKey, setPixKey] = useState("");
  const [acceptLgpd, setAcceptLgpd] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          password,
          cpf,
          phone,
          profileType,
          acceptLgpd,
          academicTitle,
          headline,
          institution,
          education,
          bio,
          channels,
          pixKey,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Não foi possível concluir o cadastro.");
        setLoading(false);
        return;
      }
      router.push(safeNextUrl || data.redirectTo || "/aluno");
      router.refresh();
    } catch {
      setError("Erro de comunicação ao criar conta.");
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="text-center">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gold-dark">
          Cadastro Institucional · {BRAND.name}
        </p>
        <h1 className="mt-2 text-3xl font-semibold sm:text-4xl">
          Crie sua conta na plataforma
        </h1>
        <p className="mx-auto mt-2 max-w-2xl text-sm text-[#5A6577]">
          Escolha o perfil desejado para começar. Professores e revendedores também
          mantêm acesso completo como alunos.
        </p>
      </div>

      {/* Seletor de perfil */}
      <div className="mt-8 grid gap-4 md:grid-cols-3">
        {PROFILE_OPTIONS.map((opt) => {
          const Icon = opt.icon;
          const active = profileType === opt.type;
          return (
            <button
              key={opt.type}
              type="button"
              onClick={() => setProfileType(opt.type)}
              className={`rounded-xl border p-5 text-left transition-all ${
                active
                  ? "border-oxford bg-paper shadow-md ring-1 ring-oxford"
                  : "border-border-warm bg-paper/70 hover:border-[#CFC7B8]"
              }`}
            >
              <div className="flex items-center justify-between">
                <Icon
                  className={`h-5 w-5 ${
                    active ? "text-oxford" : "text-gold-dark"
                  }`}
                />
                {active && (
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-gold-dark">
                    Selecionado
                  </span>
                )}
              </div>
              <p className="mt-3 font-serif text-lg font-semibold text-oxford">
                {opt.label}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[#5A6577]">
                {opt.desc}
              </p>
            </button>
          );
        })}
      </div>

      <form
        onSubmit={handleSubmit}
        className="academic-card mt-8 space-y-6 rounded-xl p-8"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label
              htmlFor="reg-name"
              className="block text-xs font-semibold uppercase tracking-wider text-oxford"
            >
              Nome completo *
            </label>
            <input
              id="reg-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nome como aparecerá nos certificados ou perfil docente"
              className="mt-1.5 w-full rounded-md border border-border-warm bg-ivory/60 px-3.5 py-2.5 text-sm text-oxford outline-none focus:border-oxford focus:bg-white"
            />
          </div>

          <div>
            <label
              htmlFor="reg-email"
              className="block text-xs font-semibold uppercase tracking-wider text-oxford"
            >
              E-mail *
            </label>
            <input
              id="reg-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="voce@dominio.com.br"
              className="mt-1.5 w-full rounded-md border border-border-warm bg-ivory/60 px-3.5 py-2.5 text-sm text-oxford outline-none focus:border-oxford focus:bg-white"
            />
          </div>

          <div>
            <label
              htmlFor="reg-password"
              className="block text-xs font-semibold uppercase tracking-wider text-oxford"
            >
              Senha (mín. 6 caracteres) *
            </label>
            <PasswordInput
              id="reg-password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1.5 w-full rounded-md border border-border-warm bg-ivory/60 px-3.5 py-2.5 text-sm text-oxford outline-none focus:border-oxford focus:bg-white"
            />
          </div>

          <div>
            <label
              htmlFor="reg-cpf"
              className="block text-xs font-semibold uppercase tracking-wider text-oxford"
            >
              CPF (para nota fiscal e certificados)
            </label>
            <input
              id="reg-cpf"
              type="text"
              inputMode="numeric"
              value={cpf}
              onChange={(e) => setCpf(maskCpf(e.target.value))}
              placeholder="000.000.000-00"
              className="mt-1.5 w-full rounded-md border border-border-warm bg-ivory/60 px-3.5 py-2.5 text-sm text-oxford outline-none focus:border-oxford focus:bg-white"
            />
          </div>

          <div>
            <label
              htmlFor="reg-phone"
              className="block text-xs font-semibold uppercase tracking-wider text-oxford"
            >
              Telefone / WhatsApp
            </label>
            <input
              id="reg-phone"
              type="text"
              inputMode="tel"
              value={phone}
              onChange={(e) => setPhone(maskPhoneBR(e.target.value))}
              placeholder="(11) 99999-0000"
              className="mt-1.5 w-full rounded-md border border-border-warm bg-ivory/60 px-3.5 py-2.5 text-sm text-oxford outline-none focus:border-oxford focus:bg-white"
            />
          </div>
        </div>

        {/* Campos específicos de Professor */}
        {profileType === "INSTRUCTOR" && (
          <div className="space-y-4 border-t border-border-warm pt-6">
            <h2 className="text-xl font-semibold">Dados Acadêmicos & Repasse</h2>
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-oxford">
                  Titulação
                </label>
                <select
                  value={academicTitle}
                  onChange={(e) => setAcademicTitle(e.target.value)}
                  className="mt-1.5 w-full rounded-md border border-border-warm bg-ivory/60 px-3 py-2.5 text-sm text-oxford outline-none focus:border-oxford focus:bg-white"
                >
                  <option value="Prof. Dr.">Prof. Dr.</option>
                  <option value="Profa. Dra.">Profa. Dra.</option>
                  <option value="Prof. Me.">Prof. Me.</option>
                  <option value="Profa. Ma.">Profa. Ma.</option>
                  <option value="Prof. Esp.">Prof. Esp.</option>
                  <option value="Prof.">Prof.</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold uppercase tracking-wider text-oxford">
                  Especialidade / Título Profissional
                </label>
                <input
                  type="text"
                  value={headline}
                  onChange={(e) => setHeadline(e.target.value)}
                  placeholder="Ex.: Doutor em Direito Tributário pela UFMG"
                  className="mt-1.5 w-full rounded-md border border-border-warm bg-ivory/60 px-3.5 py-2.5 text-sm text-oxford outline-none focus:border-oxford focus:bg-white"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-oxford">
                  Instituição de Formação / Vínculo
                </label>
                <input
                  type="text"
                  value={institution}
                  onChange={(e) => setInstitution(e.target.value)}
                  placeholder="Ex.: USP, FGV, UNICAMP"
                  className="mt-1.5 w-full rounded-md border border-border-warm bg-ivory/60 px-3.5 py-2.5 text-sm text-oxford outline-none focus:border-oxford focus:bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-oxford">
                  Chave Pix para repasses (Split)
                </label>
                <input
                  type="text"
                  value={pixKey}
                  onChange={(e) => setPixKey(e.target.value)}
                  placeholder="E-mail, CPF, CNPJ ou chave aleatória"
                  className="mt-1.5 w-full rounded-md border border-border-warm bg-ivory/60 px-3.5 py-2.5 text-sm text-oxford outline-none focus:border-oxford focus:bg-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-oxford">
                Formação acadêmica (uma por linha)
              </label>
              <textarea
                rows={3}
                value={education}
                onChange={(e) => setEducation(e.target.value)}
                placeholder={"Doutorado em ...\nMestrado em ..."}
                className="mt-1.5 w-full rounded-md border border-border-warm bg-ivory/60 px-3.5 py-2.5 text-sm text-oxford outline-none focus:border-oxford focus:bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-oxford">
                Biografia acadêmica resumida
              </label>
              <textarea
                rows={3}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Apresente sua experiência docente, pesquisas e atuação profissional..."
                className="mt-1.5 w-full rounded-md border border-border-warm bg-ivory/60 px-3.5 py-2.5 text-sm text-oxford outline-none focus:border-oxford focus:bg-white"
              />
            </div>
          </div>
        )}

        {/* Campos específicos de Revendedor */}
        {profileType === "AFFILIATE" && (
          <div className="space-y-4 border-t border-border-warm pt-6">
            <h2 className="text-xl font-semibold">
              Programa de Revendedores (Afiliados)
            </h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-oxford">
                  Canais de divulgação
                </label>
                <input
                  type="text"
                  value={channels}
                  onChange={(e) => setChannels(e.target.value)}
                  placeholder="Ex.: LinkedIn, Newsletter, Instagram, Comunidades"
                  className="mt-1.5 w-full rounded-md border border-border-warm bg-ivory/60 px-3.5 py-2.5 text-sm text-oxford outline-none focus:border-oxford focus:bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-oxford">
                  Chave Pix para comissões
                </label>
                <input
                  type="text"
                  value={pixKey}
                  onChange={(e) => setPixKey(e.target.value)}
                  placeholder="Chave Pix para recebimento automático"
                  className="mt-1.5 w-full rounded-md border border-border-warm bg-ivory/60 px-3.5 py-2.5 text-sm text-oxford outline-none focus:border-oxford focus:bg-white"
                />
              </div>
            </div>
          </div>
        )}

        {/* Consentimento LGPD */}
        <div className="rounded-lg border border-border-warm bg-ivory p-4">
          <label className="flex items-start gap-3 text-xs leading-relaxed text-[#475569] cursor-pointer">
            <input
              type="checkbox"
              required
              checked={acceptLgpd}
              onChange={(e) => setAcceptLgpd(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-border-strong accent-oxford"
            />
            <span>
              Li e concordo com a{" "}
              <Link href="/lgpd" className="font-semibold text-oxford underline">
                Política de Privacidade e LGPD (v{BRAND.lgpdPolicyVersion})
              </Link>{" "}
              e com a{" "}
              <Link
                href="/reembolso"
                className="font-semibold text-oxford underline"
              >
                Política de Reembolso ({BRAND.defaultRefundDays} dias)
              </Link>
              , autorizando o tratamento dos meus dados estritamente para fins
              acadêmicos, contratuais e de certificação.
            </span>
          </label>
        </div>

        {error && (
          <div className="rounded-md border border-[#F3C6C6] bg-[#FDF2F2] px-4 py-3 text-sm text-[#991B1B]">
            {error}
          </div>
        )}

        <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">
          <p className="text-sm text-[#5A6577]">
            Já possui cadastro?{" "}
            <Link
              href={
                safeNextUrl
                  ? `/entrar?next=${encodeURIComponent(safeNextUrl)}`
                  : "/entrar"
              }
              className="font-semibold text-oxford underline"
            >
              Entrar agora
            </Link>
          </p>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-md bg-oxford px-6 py-2.5 text-sm font-medium text-white hover:bg-navy disabled:opacity-60 transition-colors"
          >
            {loading ? "Criando conta..." : "Concluir cadastro"}
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </form>
    </div>
  );
}

export default function CadastroPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-4xl px-4 py-16 text-sm text-[#5A6577]">Carregando...</div>}>
      <RegisterContent />
    </Suspense>
  );
}
