import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import {
  getSessionUser,
  hashPassword,
  verifyPassword,
} from "@/lib/auth/session";

const updateProfileSchema = z.object({
  name: z.string().trim().min(3, "Informe seu nome completo.").max(140),
  cpf: z.string().trim().max(20).optional().nullable(),
  phone: z.string().trim().max(30).optional().nullable(),
  avatarUrl: z.string().trim().max(400).optional().nullable(),
  // Campos de Professor (opcionais)
  academicTitle: z.string().trim().max(40).optional(),
  headline: z.string().trim().max(180).optional(),
  institution: z.string().trim().max(160).optional().nullable(),
  bio: z.string().trim().max(3000).optional(),
  education: z.string().trim().max(2000).optional(),
  lattesUrl: z.string().trim().max(300).optional().nullable(),
  linkedinUrl: z.string().trim().max(300).optional().nullable(),
  instructorPixKey: z.string().trim().max(140).optional().nullable(),
  // Campos de Afiliado (opcionais)
  affiliateBio: z.string().trim().max(1000).optional().nullable(),
  channels: z.string().trim().max(300).optional().nullable(),
  affiliatePixKey: z.string().trim().max(140).optional().nullable(),
  // Alteração de senha (opcional)
  currentPassword: z.string().optional(),
  newPassword: z.string().min(6, "A nova senha deve ter ao menos 6 caracteres.").max(120).optional(),
});

export async function PATCH(req: Request) {
  try {
    const session = await getSessionUser();
    if (!session) {
      return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
    }

    const parsed = updateProfileSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dados inválidos." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const dbUser = await prisma.user.findUnique({
      where: { id: session.id },
      include: { instructorProfile: true, affiliateProfile: true },
    });

    if (!dbUser) {
      return NextResponse.json({ error: "Usuário não encontrado." }, { status: 404 });
    }

    let nextPasswordHash: string | undefined;
    if (d.newPassword) {
      if (!d.currentPassword) {
        return NextResponse.json(
          { error: "Informe sua senha atual para definir uma nova senha." },
          { status: 400 }
        );
      }
      const ok = await verifyPassword(d.currentPassword, dbUser.passwordHash);
      if (!ok) {
        return NextResponse.json(
          { error: "A senha atual informada está incorreta." },
          { status: 400 }
        );
      }
      nextPasswordHash = await hashPassword(d.newPassword);
    }

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: dbUser.id },
        data: {
          name: d.name,
          cpf: d.cpf || null,
          phone: d.phone || null,
          avatarUrl: d.avatarUrl || null,
          ...(nextPasswordHash ? { passwordHash: nextPasswordHash } : {}),
        },
      });

      if (dbUser.instructorProfile) {
        await tx.instructorProfile.update({
          where: { id: dbUser.instructorProfile.id },
          data: {
            ...(d.academicTitle ? { academicTitle: d.academicTitle } : {}),
            ...(d.headline ? { headline: d.headline } : {}),
            ...(d.institution !== undefined ? { institution: d.institution || null } : {}),
            ...(d.bio ? { bio: d.bio } : {}),
            ...(d.education ? { education: d.education } : {}),
            ...(d.lattesUrl !== undefined ? { lattesUrl: d.lattesUrl || null } : {}),
            ...(d.linkedinUrl !== undefined ? { linkedinUrl: d.linkedinUrl || null } : {}),
            ...(d.instructorPixKey !== undefined
              ? { pixKey: d.instructorPixKey || null }
              : {}),
            ...(d.avatarUrl !== undefined ? { photoUrl: d.avatarUrl || null } : {}),
          },
        });
      }

      if (dbUser.affiliateProfile) {
        await tx.affiliateProfile.update({
          where: { id: dbUser.affiliateProfile.id },
          data: {
            ...(d.affiliateBio !== undefined ? { bio: d.affiliateBio || null } : {}),
            ...(d.channels !== undefined ? { channels: d.channels || null } : {}),
            ...(d.affiliatePixKey !== undefined
              ? { pixKey: d.affiliatePixKey || null }
              : {}),
          },
        });
      }
    });

    return NextResponse.json({
      ok: true,
      message: nextPasswordHash
        ? "Perfil e senha atualizados com sucesso!"
        : "Dados da conta atualizados com sucesso!",
    });
  } catch (err) {
    console.error("Update account profile error:", err);
    return NextResponse.json(
      { error: "Erro ao atualizar dados da conta." },
      { status: 500 }
    );
  }
}
