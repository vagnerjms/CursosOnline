"use client";

import { useState, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ShieldCheck,
  Briefcase,
  Share2,
  BookOpen,
  ArrowRight,
  Lock,
} from "lucide-react";
import { BRAND } from "@/config/brand";
import { PasswordInput } from "@/components/ui/PasswordInput";

const DEMO_ACCOUNTS = [
  {
    label: "Administração",
    subtitle: "Dra. Cláudia Silveira · Curadoria, splits, cupons e relatórios",
    email: "admin@institutoveritas.edu.br",
    icon: ShieldCheck,
  },
  {
    label: "Professor (Produtor)",
    subtitle: "Prof. Dr. Henrique Vasconcelos · Cursos, certificados e repasses",
    email: "henrique@institutoveritas.edu.br",
    icon: Briefcase,
  },
  {
    label: "Revendedor (Afiliado)",
    subtitle: "Marcos Vinícius · Afiliações, links rastreáveis e comissões",
    email: "marcos.afiliado@institutoveritas.edu.br",
    icon: Share2,
  },
  {
    label: "Aluna",
    subtitle: "Camila Fernandes · Aulas protegidas, quizzes e certificado emitido",
    email: "camila.aluna@institutoveritas.edu.br",
    icon: BookOpen,
  },
];

const SHOW_DEMO_LOGIN =
  process.env.NEXT_PUBLIC_DEMO_MODE === "true" ||
  process.env.NODE_ENV !== "production";

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextUrl = searchParams.get("next");
  const safeNextUrl =
    nextUrl && nextUrl.startsWith("/") && !nextUrl.startsWith("//")
      ? nextUrl
      : null;

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function doLogin(targetEmail: string, targetPassword: string) {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: targetEmail, password: targetPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Falha ao autenticar.");
        setLoading(false);
        return;
      }
      router.push(safeNextUrl || data.redirectTo || "/aluno");
      router.refresh();
    } catch {
      setError("Erro de conexão ao tentar entrar.");
      setLoading(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    doLogin(email, password);
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:px-8">
      <div
        className={`grid gap-8 ${
          SHOW_DEMO_LOGIN ? "lg:grid-cols-12" : "mx-auto max-w-lg"
        }`}
      >
        {/* Formulário */}
        <div
          className={`academic-card rounded-xl p-8 ${
            SHOW_DEMO_LOGIN ? "lg:col-span-6" : ""
          }`}
        >
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-gold-dark">
            <Lock className="h-3.5 w-3.5" />
            Acesso Institucional
          </div>
          <h1 className="mt-2 text-3xl font-semibold">Entrar no {BRAND.name}</h1>
          <p className="mt-2 text-sm text-[#5A6577]">
            Utilize seu e-mail e senha para acessar sua área de aluno, docente,
            revendedor ou administração.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="login-email"
                className="block text-xs font-semibold uppercase tracking-wider text-oxford"
              >
                E-mail
              </label>
              <input
                id="login-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="seu.nome@instituicao.edu.br"
                className="mt-1.5 w-full rounded-md border border-border-warm bg-ivory/60 px-3.5 py-2.5 text-sm text-oxford outline-none focus:border-oxford focus:bg-white"
              />
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label
                  htmlFor="login-password"
                  className="block text-xs font-semibold uppercase tracking-wider text-oxford"
                >
                  Senha
                </label>
                <Link
                  href="/esqueci-senha"
                  className="text-xs font-medium text-gold-dark hover:underline"
                >
                  Esqueci minha senha
                </Link>
              </div>
              <PasswordInput
                id="login-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="mt-1.5 w-full rounded-md border border-border-warm bg-ivory/60 px-3.5 py-2.5 text-sm text-oxford outline-none focus:border-oxford focus:bg-white"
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
              className="flex w-full items-center justify-center gap-2 rounded-md bg-oxford px-4 py-2.5 text-sm font-medium text-white hover:bg-navy disabled:opacity-60 transition-colors"
            >
              {loading ? "Validando acesso..." : "Entrar na plataforma"}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <div className="mt-6 border-t border-border-warm pt-5 text-sm text-[#5A6577]">
            Ainda não tem conta?{" "}
            <Link
              href={
                safeNextUrl
                  ? `/cadastro?next=${encodeURIComponent(safeNextUrl)}`
                  : "/cadastro"
              }
              className="font-semibold text-oxford underline decoration-gold underline-offset-4"
            >
              Cadastre-se como aluno, professor ou revendedor
            </Link>
          </div>
        </div>

        {/* Contas de demonstração (ocultas em produção salvo se NEXT_PUBLIC_DEMO_MODE=true) */}
        {SHOW_DEMO_LOGIN && (
          <div className="rounded-xl border border-border-warm bg-stone-warm/60 p-8 lg:col-span-6">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-gold-dark">
            Ambiente de Demonstração (Sandbox)
          </p>
          <h2 className="mt-2 text-2xl font-semibold">
            Explore os 4 perfis em um clique
          </h2>
          <p className="mt-2 text-sm text-[#5A6577]">
            Todas as contas de avaliação abaixo utilizam a senha{" "}
            <code className="rounded bg-white px-1.5 py-0.5 text-xs font-semibold text-oxford">
              Veritas@2026
            </code>
            . Selecione um perfil para testar imediatamente:
          </p>

          <div className="mt-5 space-y-3">
            {DEMO_ACCOUNTS.map((acc) => {
              const Icon = acc.icon;
              return (
                <button
                  key={acc.email}
                  type="button"
                  disabled={loading}
                  onClick={() => doLogin(acc.email, "Veritas@2026")}
                  className="flex w-full items-start gap-3.5 rounded-lg border border-border-warm bg-paper p-4 text-left hover:border-oxford hover:shadow-sm transition-all disabled:opacity-60"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-ivory text-oxford border border-border-warm">
                    <Icon className="h-4 w-4 text-gold-dark" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-oxford">
                        {acc.label}
                      </span>
                      <span className="text-xs font-medium text-gold-dark">
                        Entrar →
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-[#5A6577]">{acc.subtitle}</p>
                    <p className="mt-1 text-[11px] font-mono text-[#64748B] truncate">
                      {acc.email}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
        )}
      </div>
    </div>
  );
}

export default function EntrarPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-5xl px-4 py-16 text-sm text-[#5A6577]">Carregando...</div>}>
      <LoginContent />
    </Suspense>
  );
}
