"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  Menu,
  X,
  GraduationCap,
  BookOpen,
  ShieldCheck,
  Briefcase,
  Share2,
  LogOut,
  ChevronDown,
  UserCog,
} from "lucide-react";
import { BRAND } from "@/config/brand";
import type { SessionUser } from "@/lib/auth/session";

const PUBLIC_NAV = [
  { href: "/cursos", label: "Catálogo de Cursos" },
  { href: "/professores", label: "Corpo Docente" },
  { href: "/trilhas", label: "Trilhas & Pós" },
  { href: "/certificados/validar", label: "Validar Certificado" },
];

export function SiteHeaderClient({ user }: { user: SessionUser | null }) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    function handleOutsideClick(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setMenuOpen(false);
    }
    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen]);

  async function handleLogout() {
    setLoggingOut(true);
    await fetch("/api/auth/logout", { method: "POST" });
    setMenuOpen(false);
    setMobileOpen(false);
    router.push("/");
    router.refresh();
    setLoggingOut(false);
  }

  // Mesma prioridade do login: ADMIN > INSTRUCTOR > AFFILIATE > STUDENT
  const workspaces = user
    ? [
        ...(user.roles.includes("ADMIN")
          ? [{ href: "/admin", label: "Administração", icon: ShieldCheck }]
          : []),
        ...(user.roles.includes("INSTRUCTOR")
          ? [{ href: "/professor", label: "Painel Docente", icon: Briefcase }]
          : []),
        ...(user.roles.includes("AFFILIATE")
          ? [{ href: "/afiliado", label: "Painel Revendedor", icon: Share2 }]
          : []),
        ...(user.roles.includes("STUDENT")
          ? [{ href: "/aluno", label: "Área do Aluno", icon: BookOpen }]
          : []),
      ]
    : [];

  return (
    <header className="no-print sticky top-0 z-40 border-b border-border-warm bg-paper/95 backdrop-blur-md">
      <div className="mx-auto flex h-18 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Marca */}
        <Link
          href="/"
          className="flex items-center gap-3 group focus:outline-none"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-oxford text-[#F8F7F4] transition-colors group-hover:bg-navy">
            <GraduationCap className="h-5 w-5 text-[#D8B878]" />
          </div>
          <div className="leading-tight">
            <span className="block font-serif text-lg font-semibold tracking-tight text-oxford">
              {BRAND.name}
            </span>
            <span className="hidden text-[11px] uppercase tracking-[0.14em] text-[#5A6577] sm:block">
              Educação Continuada
            </span>
          </div>
        </Link>

        {/* Navegação principal desktop */}
        <nav className="hidden items-center gap-7 lg:flex" aria-label="Principal">
          {PUBLIC_NAV.map((item) => {
            const active =
              pathname === item.href || pathname.startsWith(item.href + "/");
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`text-sm font-medium transition-colors ${
                  active
                    ? "text-oxford underline decoration-gold decoration-2 underline-offset-8"
                    : "text-[#475569] hover:text-oxford"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Ações à direita */}
        <div className="hidden items-center gap-3 lg:flex">
          {!user ? (
            <>
              <Link
                href="/entrar"
                className="rounded-md px-3.5 py-2 text-sm font-medium text-oxford hover:bg-stone-warm transition-colors"
              >
                Entrar
              </Link>
              <Link
                href="/cadastro"
                className="rounded-md bg-oxford px-4 py-2 text-sm font-medium text-white hover:bg-navy transition-colors"
              >
                Criar conta
              </Link>
            </>
          ) : (
            <div ref={menuRef} className="relative flex items-center gap-2">
              {workspaces[0] && (
                <Link
                  href={workspaces[0].href}
                  className="rounded-md border border-border-warm bg-ivory px-3.5 py-2 text-sm font-medium text-oxford hover:border-[#CFC7B8] transition-colors"
                >
                  {workspaces[0].label}
                </Link>
              )}
              <button
                type="button"
                aria-expanded={menuOpen}
                aria-haspopup="menu"
                onClick={() => setMenuOpen((o) => !o)}
                className="flex items-center gap-2 rounded-md bg-oxford px-3.5 py-2 text-sm font-medium text-white hover:bg-navy transition-colors"
              >
                <span className="max-w-[140px] truncate">{user.name.split(" ")[0]}</span>
                <ChevronDown className="h-4 w-4 text-[#D8B878]" />
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 top-12 w-64 rounded-lg border border-border-warm bg-paper p-2 shadow-xl"
                >
                  <div className="border-b border-border-warm px-3 py-2.5">
                    <p className="text-sm font-semibold text-oxford truncate">
                      {user.name}
                    </p>
                    <p className="text-xs text-[#5A6577] truncate">{user.email}</p>
                  </div>
                  <div className="py-1.5">
                    {workspaces.map((ws) => {
                      const Icon = ws.icon;
                      return (
                        <Link
                          key={ws.href}
                          href={ws.href}
                          onClick={() => setMenuOpen(false)}
                          className="flex items-center gap-2.5 rounded-md px-3 py-2 text-sm text-[#2D3748] hover:bg-ivory hover:text-oxford"
                        >
                          <Icon className="h-4 w-4 text-gold-dark" />
                          {ws.label}
                        </Link>
                      );
                    })}
                    <Link
                      href="/conta"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-2.5 rounded-md px-3 py-2 text-sm text-[#2D3748] hover:bg-ivory hover:text-oxford"
                    >
                      <UserCog className="h-4 w-4 text-gold-dark" />
                      Minha Conta & Perfil
                    </Link>
                  </div>
                  <div className="border-t border-border-warm pt-1.5">
                    <button
                      type="button"
                      onClick={handleLogout}
                      disabled={loggingOut}
                      className="flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-sm text-[#991B1B] hover:bg-[#FDF2F2]"
                    >
                      <LogOut className="h-4 w-4" />
                      {loggingOut ? "Saindo..." : "Sair da conta"}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Botão menu mobile */}
        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          className="inline-flex items-center justify-center rounded-md p-2 text-oxford hover:bg-stone-warm lg:hidden"
          aria-label="Abrir menu"
        >
          {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>

      {/* Menu Mobile */}
      {mobileOpen && (
        <div className="border-t border-border-warm bg-paper px-4 pb-5 pt-3 lg:hidden">
          <div className="space-y-1">
            {PUBLIC_NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="block rounded-md px-3 py-2.5 text-sm font-medium text-oxford hover:bg-ivory"
              >
                {item.label}
              </Link>
            ))}
          </div>

          <div className="mt-4 border-t border-border-warm pt-4">
            {!user ? (
              <div className="grid grid-cols-2 gap-2.5">
                <Link
                  href="/entrar"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-md border border-border-warm px-3 py-2.5 text-center text-sm font-medium text-oxford"
                >
                  Entrar
                </Link>
                <Link
                  href="/cadastro"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-md bg-oxford px-3 py-2.5 text-center text-sm font-medium text-white"
                >
                  Criar conta
                </Link>
              </div>
            ) : (
              <div className="space-y-1.5">
                <p className="px-3 text-xs font-semibold uppercase tracking-wider text-[#5A6577]">
                  Meus painéis ({user.name.split(" ")[0]})
                </p>
                {workspaces.map((ws) => (
                  <Link
                    key={ws.href}
                    href={ws.href}
                    onClick={() => setMobileOpen(false)}
                    className="block rounded-md px-3 py-2 text-sm font-medium text-oxford hover:bg-ivory"
                  >
                    {ws.label}
                  </Link>
                ))}
                <Link
                  href="/conta"
                  onClick={() => setMobileOpen(false)}
                  className="block rounded-md px-3 py-2 text-sm font-medium text-oxford hover:bg-ivory"
                >
                  Minha Conta & Perfil
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="mt-2 block w-full rounded-md bg-[#FDF2F2] px-3 py-2 text-left text-sm font-medium text-[#991B1B]"
                >
                  Sair da conta
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
