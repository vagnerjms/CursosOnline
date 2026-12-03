import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { setSessionCookie, verifyPassword } from "@/lib/auth/session";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";

const loginSchema = z.object({
  email: z.string().email("E-mail inválido."),
  password: z.string().min(1, "Informe sua senha."),
});

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);
    const rl = checkRateLimit(`login:${ip}`, {
      limit: 15,
      windowMs: 15 * 60_000,
    });
    if (!rl.allowed) {
      return NextResponse.json(
        {
          error: `Muitas tentativas de acesso. Aguarde ${rl.retryAfterSeconds}s e tente novamente.`,
        },
        {
          status: 429,
          headers: { "Retry-After": String(rl.retryAfterSeconds) },
        }
      );
    }

    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dados inválidos." },
        { status: 400 }
      );
    }

    const email = parsed.data.email.trim().toLowerCase();
    const user = await prisma.user.findUnique({
      where: { email },
      include: { roles: true },
    });

    if (!user || !user.active) {
      return NextResponse.json(
        { error: "Credenciais inválidas." },
        { status: 401 }
      );
    }

    const valid = await verifyPassword(parsed.data.password, user.passwordHash);
    if (!valid) {
      return NextResponse.json(
        { error: "Credenciais inválidas." },
        { status: 401 }
      );
    }

    await setSessionCookie(user.id);

    const roles = user.roles.map((r) => r.role);
    let redirectTo = "/aluno";
    if (roles.includes("ADMIN")) redirectTo = "/admin";
    else if (roles.includes("INSTRUCTOR")) redirectTo = "/professor";
    else if (roles.includes("AFFILIATE")) redirectTo = "/afiliado";

    return NextResponse.json({
      ok: true,
      redirectTo,
      user: { id: user.id, name: user.name, email: user.email, roles },
    });
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json(
      { error: "Não foi possível realizar o acesso." },
      { status: 500 }
    );
  }
}
