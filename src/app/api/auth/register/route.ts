import { NextResponse } from "next/server";
import { z } from "zod";
import crypto from "crypto";
import { prisma } from "@/lib/db";
import { hashPassword, setSessionCookie } from "@/lib/auth/session";
import { slugify } from "@/lib/domain/constants";
import { BRAND } from "@/config/brand";
import { sendPlatformEmail } from "@/lib/providers/email";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";

const registerSchema = z.object({
  name: z.string().min(3, "Informe seu nome completo."),
  email: z.string().email("Informe um e-mail válido."),
  password: z.string().min(6, "A senha deve ter ao menos 6 caracteres."),
  cpf: z.string().optional(),
  phone: z.string().optional(),
  profileType: z.enum(["STUDENT", "INSTRUCTOR", "AFFILIATE"]),
  acceptLgpd: z.boolean().refine((v) => v === true, {
    message: "É obrigatório aceitar a Política de Privacidade (LGPD) e os Termos.",
  }),
  // Campos opcionais de Professor
  academicTitle: z.string().optional(),
  headline: z.string().optional(),
  institution: z.string().optional(),
  bio: z.string().optional(),
  education: z.string().optional(),
  // Campos opcionais de Revendedor
  channels: z.string().optional(),
  pixKey: z.string().optional(),
});

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);
    const rl = checkRateLimit(`register:${ip}`, {
      limit: 10,
      windowMs: 15 * 60_000,
    });
    if (!rl.allowed) {
      return NextResponse.json(
        {
          error: `Muitas tentativas de cadastro. Aguarde ${rl.retryAfterSeconds}s e tente novamente.`,
        },
        {
          status: 429,
          headers: { "Retry-After": String(rl.retryAfterSeconds) },
        }
      );
    }

    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dados inválidos." },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const email = data.email.trim().toLowerCase();

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json(
        { error: "Já existe uma conta cadastrada com este e-mail." },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(data.password);
    const rolesToAssign =
      data.profileType === "STUDENT"
        ? ["STUDENT"]
        : [data.profileType, "STUDENT"];

    const user = await prisma.user.create({
      data: {
        name: data.name.trim(),
        email,
        passwordHash,
        cpf: data.cpf?.trim() || null,
        phone: data.phone?.trim() || null,
        roles: {
          create: rolesToAssign.map((role) => ({ role })),
        },
        consentLogs: {
          create: [
            {
              consentType: "LGPD_PRIVACY",
              version: BRAND.lgpdPolicyVersion,
              accepted: true,
            },
            {
              consentType: "REFUND_POLICY",
              version: BRAND.lgpdPolicyVersion,
              accepted: true,
            },
          ],
        },
      },
    });

    if (data.profileType === "INSTRUCTOR") {
      const baseSlug = slugify(data.name) || "docente";
      const uniqueSuffix = crypto.randomBytes(2).toString("hex");
      await prisma.instructorProfile.create({
        data: {
          userId: user.id,
          slug: `${baseSlug}-${uniqueSuffix}`,
          academicTitle: data.academicTitle?.trim() || "Prof.",
          headline:
            data.headline?.trim() || "Docente parceiro em educação continuada",
          institution: data.institution?.trim() || null,
          bio:
            data.bio?.trim() ||
            "Professor produtor cadastrado na plataforma para publicação de cursos com curadoria acadêmica.",
          education:
            data.education?.trim() || "Graduação e especialização na área de atuação.",
          pixKey: data.pixKey?.trim() || email,
        },
      });
    }

    if (data.profileType === "AFFILIATE") {
      const baseCode =
        slugify(data.name.split(" ")[0] || "AFIL")
          .toUpperCase()
          .slice(0, 8) +
        "-" +
        crypto.randomBytes(2).toString("hex").toUpperCase();
      await prisma.affiliateProfile.create({
        data: {
          userId: user.id,
          code: baseCode,
          channels: data.channels?.trim() || "Redes sociais e indicação direta",
          pixKey: data.pixKey?.trim() || email,
        },
      });
    }

    await sendPlatformEmail({
      userId: user.id,
      toEmail: user.email,
      eventType: "WELCOME",
      subject: `Bem-vindo(a) ao ${BRAND.name}`,
      bodyText: `Olá, ${user.name}! Sua conta foi criada com sucesso no ${BRAND.name}. Seu consentimento à Política de Privacidade (LGPD v${BRAND.lgpdPolicyVersion}) foi registrado.`,
    });

    await setSessionCookie(user.id);

    const redirectTo =
      data.profileType === "INSTRUCTOR"
        ? "/professor"
        : data.profileType === "AFFILIATE"
        ? "/afiliado"
        : "/aluno";

    return NextResponse.json({ ok: true, redirectTo });
  } catch (err) {
    console.error("Register error:", err);
    return NextResponse.json(
      { error: "Não foi possível concluir o cadastro." },
      { status: 500 }
    );
  }
}
