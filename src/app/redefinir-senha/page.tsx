"use client";

import { useState, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { KeyRound, ArrowRight } from "lucide-react";
import { PasswordInput } from "@/components/ui/PasswordInput";

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "";

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (password !== confirm) {
      setError("A confirmação de senha não confere.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Não foi possível redefinir a senha.");
      } else {
        setDone(true);
      }
    } catch {
      setError("Erro de conexão ao redefinir senha.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-lg px-4 py-16 sm:px-6">
      <div className="academic-card rounded-xl p-8">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-gold-dark">
          <KeyRound className="h-3.5 w-3.5" />
          Nova Senha
        </div>
        <h1 className="mt-2 text-3xl font-semibold">Redefinir senha</h1>

        {!token ? (
          <div className="mt-5 space-y-4">
            <p className="text-sm text-[#991B1B]">
              Token de redefinição ausente ou inválido. Solicite um novo link.
            </p>
            <Link
              href="/esqueci-senha"
              className="inline-flex rounded-md bg-oxford px-4 py-2 text-sm font-semibold text-white"
            >
              Solicitar novo link
            </Link>
          </div>
        ) : done ? (
          <div className="mt-5 space-y-4">
            <div className="rounded-md border border-[#BBE0C8] bg-[#ECF7F0] p-4 text-sm text-[#166534]">
              Senha redefinida com sucesso! Você já pode acessar sua conta com a
              nova senha.
            </div>
            <Link
              href="/entrar"
              className="inline-flex items-center gap-2 rounded-md bg-oxford px-5 py-2.5 text-sm font-semibold text-white hover:bg-navy"
            >
              Ir para o login
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="new-password"
                className="block text-xs font-semibold uppercase tracking-wider text-oxford"
              >
                Nova senha (mínimo 6 caracteres)
              </label>
              <PasswordInput
                id="new-password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1.5 w-full rounded-md border border-border-warm bg-ivory/60 px-3.5 py-2.5 text-sm text-oxford"
              />
            </div>

            <div>
              <label
                htmlFor="confirm-password"
                className="block text-xs font-semibold uppercase tracking-wider text-oxford"
              >
                Confirmar nova senha
              </label>
              <PasswordInput
                id="confirm-password"
                required
                minLength={6}
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                className="mt-1.5 w-full rounded-md border border-border-warm bg-ivory/60 px-3.5 py-2.5 text-sm text-oxford"
              />
            </div>

            {error && (
              <div className="rounded-md border border-[#F3C6C6] bg-[#FDF2F2] px-3.5 py-2.5 text-sm text-[#991B1B]">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-md bg-oxford px-4 py-2.5 text-sm font-semibold text-white hover:bg-navy disabled:opacity-60"
            >
              {loading ? "Salvando..." : "Salvar nova senha"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export default function RedefinirSenhaPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-lg px-4 py-16 text-sm text-[#5A6577]">
          Carregando...
        </div>
      }
    >
      <ResetPasswordForm />
    </Suspense>
  );
}
