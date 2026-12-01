import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/session";
import { BRAND } from "@/config/brand";

export async function GET() {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  const user = await prisma.user.findUnique({
    where: { id: session.id },
    select: {
      id: true,
      name: true,
      email: true,
      cpf: true,
      phone: true,
      createdAt: true,
      roles: { select: { role: true, createdAt: true } },
      consentLogs: {
        select: { consentType: true, version: true, accepted: true, createdAt: true },
      },
      enrollments: {
        select: {
          status: true,
          progressPercent: true,
          enrolledAt: true,
          completedAt: true,
          course: { select: { title: true, workloadHours: true } },
        },
      },
      orders: {
        select: {
          orderNumber: true,
          netAmountCents: true,
          paymentMethod: true,
          status: true,
          createdAt: true,
        },
      },
      certificates: {
        select: {
          verificationCode: true,
          courseTitle: true,
          workloadHours: true,
          issuedAt: true,
        },
      },
    },
  });

  const payload = {
    exportedAt: new Date().toISOString(),
    controller: BRAND.legalName,
    dpoContact: BRAND.dpoEmail,
    lgpdArticle: "Art. 18 da Lei nº 13.709/2018 (Portabilidade e Acesso)",
    dataSubject: user,
  };

  return new NextResponse(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="dados-pessoais-lgpd-${session.id.slice(
        0,
        8
      )}.json"`,
    },
  });
}
