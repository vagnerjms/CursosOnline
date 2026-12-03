"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { User, Lock, ShieldCheck } from "lucide-react";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { maskCpf, maskPhoneBR } from "@/lib/ui/masks";

interface AccountProfileProps {
  user: {
    name: string;
    email: string;
    cpf: string;
    phone: string;
    avatarUrl: string;
  };
  instructor: {
    academicTitle: string;
    headline: string;
    institution: string;
    bio: string;
    education: string;
    lattesUrl: string;
    linkedinUrl: string;
    pixKey: string;
  } | null;
  affiliate: {
    code: string;
    bio: string;
    channels: string;
    pixKey: string;
  } | null;
}

export function AccountProfileClient({
  user,
  instructor,
  affiliate,
}: AccountProfileProps) {
  const router = useRouter();
  const [name, setName] = useState(user.name);
  const [cpf, setCpf] = useState(user.cpf);
  const [phone, setPhone] = useState(user.phone);
  const [avatarUrl, setAvatarUrl] = useState(user.avatarUrl);

  const [academicTitle, setAcademicTitle] = useState(
    instructor?.academicTitle || ""
  );
  const [headline, setHeadline] = useState(instructor?.headline || "");
  const [institution, setInstitution] = useState(instructor?.institution || "");
  const [bio, setBio] = useState(instructor?.bio || "");
  const [education, setEducation] = useState(instructor?.education || "");
  const [lattesUrl, setLattesUrl] = useState(instructor?.lattesUrl || "");
  const [linkedinUrl, setLinkedinUrl] = useState(instructor?.linkedinUrl || "");
  const [instructorPixKey, setInstructorPixKey] = useState(
    instructor?.pixKey || ""
  );

  const [affiliateBio, setAffiliateBio] = useState(affiliate?.bio || "");
  const [channels, setChannels] = useState(affiliate?.channels || "");
  const [affiliatePixKey, setAffiliatePixKey] = useState(
    affiliate?.pixKey || ""
  );

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");

  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    setError(null);

    try {
      const res = await fetch("/api/account/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          cpf: cpf || null,
          phone: phone || null,
          avatarUrl: avatarUrl || null,
          ...(instructor
            ? {
                academicTitle,
                headline,
                institution: institution || null,
                bio,
                education,
                lattesUrl: lattesUrl || null,
                linkedinUrl: linkedinUrl || null,
                instructorPixKey: instructorPixKey || null,
              }
            : {}),
          ...(affiliate
            ? {
                affiliateBio: affiliateBio || null,
                channels: channels || null,
                affiliatePixKey: affiliatePixKey || null,
              }
            : {}),
          ...(newPassword
            ? { currentPassword, newPassword }
            : {}),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Falha ao salvar alterações.");
      } else {
        setMessage(data.message || "Alterações salvas com sucesso!");
        setCurrentPassword("");
        setNewPassword("");
        router.refresh();
      }
    } catch {
      setError("Erro de conexão ao salvar perfil.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {message && (
        <div className="rounded-lg border border-[#BBE0C8] bg-[#ECF7F0] px-4 py-3 text-sm text-[#166534]">
          {message}
        </div>
      )}
      {error && (
        <div className="rounded-lg border border-[#F3C6C6] bg-[#FDF2F2] px-4 py-3 text-sm text-[#991B1B]">
          {error}
        </div>
      )}

      {/* Dados pessoais */}
      <section className="academic-card rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2 border-b border-border-warm pb-3">
          <User className="h-4 w-4 text-gold-dark" />
          <h2 className="text-xl font-semibold">Dados Pessoais</h2>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="text-xs font-semibold text-oxford">
              Nome completo
            </label>
            <input
              type="text"
              required
              minLength={3}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 w-full rounded-md border border-border-warm bg-ivory/60 px-3 py-2 text-sm text-oxford"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-oxford">
              E-mail (identificador de acesso)
            </label>
            <input
              type="email"
              disabled
              value={user.email}
              className="mt-1 w-full rounded-md border border-border-warm bg-stone-warm/60 px-3 py-2 text-sm text-[#5A6577]"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-oxford">CPF</label>
            <input
              type="text"
              inputMode="numeric"
              value={cpf}
              onChange={(e) => setCpf(maskCpf(e.target.value))}
              placeholder="000.000.000-00"
              className="mt-1 w-full rounded-md border border-border-warm bg-ivory/60 px-3 py-2 text-sm text-oxford"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-oxford">
              Telefone / WhatsApp
            </label>
            <input
              type="text"
              inputMode="tel"
              value={phone}
              onChange={(e) => setPhone(maskPhoneBR(e.target.value))}
              placeholder="(11) 99999-0000"
              className="mt-1 w-full rounded-md border border-border-warm bg-ivory/60 px-3 py-2 text-sm text-oxford"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="text-xs font-semibold text-oxford">
              URL da foto de perfil (opcional)
            </label>
            <input
              type="text"
              value={avatarUrl}
              onChange={(e) => setAvatarUrl(e.target.value)}
              placeholder="/images/prof-henrique.jpg ou https://..."
              className="mt-1 w-full rounded-md border border-border-warm bg-ivory/60 px-3 py-2 text-sm text-oxford"
            />
          </div>
        </div>
      </section>

      {/* Perfil Docente */}
      {instructor && (
        <section className="academic-card rounded-xl p-6 space-y-4">
          <h2 className="border-b border-border-warm pb-3 text-xl font-semibold">
            Perfil Docente & Chave Pix de Repasse
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="text-xs font-semibold text-oxford">
                Titulação acadêmica
              </label>
              <input
                type="text"
                value={academicTitle}
                onChange={(e) => setAcademicTitle(e.target.value)}
                className="mt-1 w-full rounded-md border border-border-warm bg-ivory/60 px-3 py-2 text-sm text-oxford"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-oxford">
                Instituição de vínculo / formação
              </label>
              <input
                type="text"
                value={institution}
                onChange={(e) => setInstitution(e.target.value)}
                className="mt-1 w-full rounded-md border border-border-warm bg-ivory/60 px-3 py-2 text-sm text-oxford"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="text-xs font-semibold text-oxford">
                Título profissional (headline)
              </label>
              <input
                type="text"
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
                className="mt-1 w-full rounded-md border border-border-warm bg-ivory/60 px-3 py-2 text-sm text-oxford"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="text-xs font-semibold text-oxford">
                Biografia acadêmica
              </label>
              <textarea
                rows={3}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="mt-1 w-full rounded-md border border-border-warm bg-ivory/60 px-3 py-2 text-sm text-oxford"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="text-xs font-semibold text-oxford">
                Formação detalhada (uma linha por título)
              </label>
              <textarea
                rows={3}
                value={education}
                onChange={(e) => setEducation(e.target.value)}
                className="mt-1 w-full rounded-md border border-border-warm bg-ivory/60 px-3 py-2 text-sm text-oxford"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-oxford">
                Currículo Lattes (URL)
              </label>
              <input
                type="text"
                value={lattesUrl}
                onChange={(e) => setLattesUrl(e.target.value)}
                className="mt-1 w-full rounded-md border border-border-warm bg-ivory/60 px-3 py-2 text-sm text-oxford"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-oxford">
                LinkedIn (URL)
              </label>
              <input
                type="text"
                value={linkedinUrl}
                onChange={(e) => setLinkedinUrl(e.target.value)}
                className="mt-1 w-full rounded-md border border-border-warm bg-ivory/60 px-3 py-2 text-sm text-oxford"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="text-xs font-semibold text-oxford">
                Chave Pix padrão para repasses docentes
              </label>
              <input
                type="text"
                value={instructorPixKey}
                onChange={(e) => setInstructorPixKey(e.target.value)}
                className="mt-1 w-full rounded-md border border-border-warm bg-ivory/60 px-3 py-2 text-sm text-oxford"
              />
            </div>
          </div>
        </section>
      )}

      {/* Perfil Revendedor / Afiliado */}
      {affiliate && (
        <section className="academic-card rounded-xl p-6 space-y-4">
          <h2 className="border-b border-border-warm pb-3 text-xl font-semibold">
            Perfil de Revendedor ({affiliate.code})
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="text-xs font-semibold text-oxford">
                Canais de divulgação
              </label>
              <input
                type="text"
                value={channels}
                onChange={(e) => setChannels(e.target.value)}
                className="mt-1 w-full rounded-md border border-border-warm bg-ivory/60 px-3 py-2 text-sm text-oxford"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-oxford">
                Chave Pix para comissões
              </label>
              <input
                type="text"
                value={affiliatePixKey}
                onChange={(e) => setAffiliatePixKey(e.target.value)}
                className="mt-1 w-full rounded-md border border-border-warm bg-ivory/60 px-3 py-2 text-sm text-oxford"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="text-xs font-semibold text-oxford">
                Apresentação do revendedor
              </label>
              <textarea
                rows={2}
                value={affiliateBio}
                onChange={(e) => setAffiliateBio(e.target.value)}
                className="mt-1 w-full rounded-md border border-border-warm bg-ivory/60 px-3 py-2 text-sm text-oxford"
              />
            </div>
          </div>
        </section>
      )}

      {/* Alteração de senha */}
      <section className="academic-card rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2 border-b border-border-warm pb-3">
          <Lock className="h-4 w-4 text-gold-dark" />
          <h2 className="text-xl font-semibold">Segurança & Alteração de Senha</h2>
        </div>
        <p className="text-xs text-[#5A6577]">
          Preencha os campos abaixo apenas se desejar alterar sua senha atual.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="text-xs font-semibold text-oxford">
              Senha atual
            </label>
            <PasswordInput
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="mt-1 w-full rounded-md border border-border-warm bg-ivory/60 px-3 py-2 text-sm text-oxford"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-oxford">
              Nova senha (mínimo 6 caracteres)
            </label>
            <PasswordInput
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="mt-1 w-full rounded-md border border-border-warm bg-ivory/60 px-3 py-2 text-sm text-oxford"
            />
          </div>
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <a
          href="/api/lgpd/export"
          className="inline-flex items-center gap-1.5 rounded-md border border-border-warm bg-paper px-4 py-2.5 text-xs font-semibold text-oxford hover:border-oxford"
        >
          <ShieldCheck className="h-4 w-4 text-gold-dark" />
          Exportar meus dados (LGPD)
        </a>
        <button
          type="submit"
          disabled={saving}
          className="rounded-md bg-oxford px-6 py-2.5 text-sm font-semibold text-white hover:bg-navy disabled:opacity-60"
        >
          {saving ? "Salvando..." : "Salvar alterações"}
        </button>
      </div>
    </form>
  );
}
