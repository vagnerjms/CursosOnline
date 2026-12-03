import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { hashPassword } from "@/lib/auth/session";
import {
  checkRateLimit,
  getClientIp,
  hashResetToken,
} from "@/lib/security/rate-limit";

const resetSchema = z.object({
  token: z.string().trim().min(20, "Token de redefinição inválido."),
  password: z
    .string()
    .min(6, "A nova senha deve ter pelo menos 6 caracteres.")
    .max(120),
});

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);
    const rl = checkRateLimit(`reset:${ip}`, {
      limit: 10,
      windowMs: 15 * 60_000,
    });
    if (!rl.allowed) {
      return NextResponse.json(
        {
          error: `Muitas tentativas. Aguarde ${rl.retryAfterSeconds}s e tente novamente.`,
        },
        {
          status: 429,
          headers: { "Retry-After": String(rl.retryAfterSeconds) },
        }
      );
    }

    const parsed = resetSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dados inválidos." },
        { status: 400 }
      );
    }

    const tokenHash = hashResetToken(parsed.data.token);
    const record = await prisma.passwordResetToken.findUnique({
      where: { tokenHash },
      include: { user: { select: { id: true, active: true } } },
    });

    if (
      !record ||
      record.usedAt !== null ||
      record.expiresAt.getTime() < Date.now() ||
      !record.user.active
    ) {
      return NextResponse.json(
        { error: "Link de redefinição inválido ou expirado. Solicite um novo." },
        { status: 400 }
      );
    }

    const newHash = await hashPassword(parsed.data.password);

    await prisma.$transaction(async (tx) => {
      const claimed = await tx.passwordResetToken.updateMany({
        where: { id: record.id, usedAt: null },
        data: { usedAt: new Date() },
      });
      if (claimed.count === 0) {
        throw new Error("Este link já foi utilizado.");
      }
      await tx.user.update({
        where: { id: record.userId },
        data: { passwordHash: newHash },
      });
    });

    return NextResponse.json({
      ok: true,
      message: "Senha redefinida com sucesso! Você já pode entrar na plataforma.",
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Erro ao redefinir senha.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
