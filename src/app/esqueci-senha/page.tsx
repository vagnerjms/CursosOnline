"use client";

import { useState } from "react";
import Link from "next/link";
import { Mail, ArrowLeft } from "lucide-react";
import { BRAND } from "@/config/brand";

export default function EsqueciSenhaPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Não foi possível enviar o link.");
      } else {
        setMessage(
          data.message ||
            "Se o e-mail estiver cadastrado, enviaremos o link de redefinição."
        );
      }
    } catch {
      setError("Erro de conexão ao processar solicitação.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-lg px-4 py-16 sm:px-6">
      <div className="academic-card rounded-xl p-8">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-gold-dark">
          <Mail className="h-3.5 w-3.5" />
          Recuperação de Acesso
        </div>
        <h1 className="mt-2 text-3xl font-semibold">Esqueci minha senha</h1>
        <p className="mt-2 text-sm text-[#5A6577]">
          Informe o e-mail cadastrado no {BRAND.name} para receber um link seguro
          de redefinição válido por 1 hora.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="forgot-email"
              className="block text-xs font-semibold uppercase tracking-wider text-oxford"
            >
              E-mail cadastrado
            </label>
            <input
              id="forgot-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="seu.nome@instituicao.edu.br"
              className="mt-1.5 w-full rounded-md border border-border-warm bg-ivory/60 px-3.5 py-2.5 text-sm text-oxford outline-none focus:border-oxford focus:bg-white"
            />
          </div>

          {error && (
            <div className="rounded-md border border-[#F3C6C6] bg-[#FDF2F2] px-3.5 py-2.5 text-sm text-[#991B1B]">
              {error}
            </div>
          )}

          {message && (
            <div className="rounded-md border border-[#BBE0C8] bg-[#ECF7F0] px-3.5 py-2.5 text-sm text-[#166534]">
              {message}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-md bg-oxford px-4 py-2.5 text-sm font-semibold text-white hover:bg-navy disabled:opacity-60 transition-colors"
          >
            {loading ? "Enviando..." : "Enviar link de redefinição"}
          </button>
        </form>

        <div className="mt-6 border-t border-border-warm pt-4">
          <Link
            href="/entrar"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-oxford hover:text-gold-dark"
          >
            <ArrowLeft className="h-4 w-4" />
            Voltar para o login
          </Link>
        </div>
      </div>
    </div>
  );
}
