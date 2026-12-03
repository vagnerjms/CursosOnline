import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { requireSessionUser } from "@/lib/auth/session";
import { AccountProfileClient } from "@/components/account/AccountProfileClient";

export const metadata: Metadata = {
  title: "Minha Conta",
};

export const dynamic = "force-dynamic";

export default async function AccountPage() {
  const session = await requireSessionUser();
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: session.id },
    include: {
      instructorProfile: true,
      affiliateProfile: true,
    },
  });

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8 border-b border-border-warm pb-5">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gold-dark">
          Configurações Pessoais
        </p>
        <h1 className="mt-1 text-3xl font-semibold">Minha Conta & Perfil</h1>
        <p className="mt-1 text-sm text-[#5A6577]">
          Mantenha seus dados cadastrais, chave Pix de repasse e senha sempre
          atualizados.
        </p>
      </div>

      <AccountProfileClient
        user={{
          name: user.name,
          email: user.email,
          cpf: user.cpf || "",
          phone: user.phone || "",
          avatarUrl: user.avatarUrl || "",
        }}
        instructor={
          user.instructorProfile
            ? {
                academicTitle: user.instructorProfile.academicTitle,
                headline: user.instructorProfile.headline,
                institution: user.instructorProfile.institution || "",
                bio: user.instructorProfile.bio,
                education: user.instructorProfile.education,
                lattesUrl: user.instructorProfile.lattesUrl || "",
                linkedinUrl: user.instructorProfile.linkedinUrl || "",
                pixKey: user.instructorProfile.pixKey || "",
              }
            : null
        }
        affiliate={
          user.affiliateProfile
            ? {
                code: user.affiliateProfile.code,
                bio: user.affiliateProfile.bio || "",
                channels: user.affiliateProfile.channels || "",
                pixKey: user.affiliateProfile.pixKey || "",
              }
            : null
        }
      />
    </div>
  );
}
