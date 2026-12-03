import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { BRAND } from "@/config/brand";
import { sendPlatformEmail } from "@/lib/providers/email";
import {
  checkRateLimit,
  getClientIp,
  hashResetToken,
} from "@/lib/security/rate-limit";

const forgotSchema = z.object({
  email: z.string().trim().email("Informe um e-mail válido."),
});

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);
    const rl = checkRateLimit(`forgot:${ip}`, {
      limit: 5,
      windowMs: 15 * 60_000,
    });
    if (!rl.allowed) {
      return NextResponse.json(
        {
          error: `Muitas solicitações. Aguarde ${rl.retryAfterSeconds}s e tente novamente.`,
        },
        {
          status: 429,
          headers: { "Retry-After": String(rl.retryAfterSeconds) },
        }
      );
    }

    const parsed = forgotSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "E-mail inválido." },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase();
    const user = await prisma.user.findUnique({ where: { email } });

    // Resposta genérica sempre evita enumeração de e-mails cadastrados
    if (user && user.active) {
      const rawToken = crypto.randomBytes(32).toString("hex");
      const tokenHash = hashResetToken(rawToken);
      const expiresAt = new Date(Date.now() + 60 * 60_000); // 1 hora

      await prisma.$transaction([
        prisma.passwordResetToken.deleteMany({
          where: { userId: user.id, usedAt: null },
        }),
        prisma.passwordResetToken.create({
          data: {
            userId: user.id,
            tokenHash,
            expiresAt,
          },
        }),
      ]);

      const baseUrl =
        process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
      const resetUrl = `${baseUrl}/redefinir-senha?token=${encodeURIComponent(
        rawToken
      )}`;

      await sendPlatformEmail({
        userId: user.id,
        toEmail: user.email,
        eventType: "PASSWORD_RESET",
        subject: `Redefinição de senha — ${BRAND.name}`,
        bodyText: `Olá, ${user.name}! Recebemos uma solicitação para redefinir sua senha no ${BRAND.name}. Acesse o link abaixo (válido por 1 hora): ${resetUrl}. Se você não solicitou esta alteração, ignore esta mensagem.`,
      });
    }

    return NextResponse.json({
      ok: true,
      message:
        "Se o e-mail informado estiver cadastrado, enviaremos um link de redefinição válido por 1 hora.",
    });
  } catch (err) {
    console.error("Forgot password error:", err);
    return NextResponse.json(
      { error: "Não foi possível processar a solicitação." },
      { status: 500 }
    );
  }
}
