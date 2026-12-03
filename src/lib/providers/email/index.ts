import { prisma } from "@/lib/db";

export type EmailEventType =
  | "ORDER_PAID"
  | "NEW_LESSON"
  | "COURSE_CURATION"
  | "COURSE_CHANGE_REQUEST"
  | "CERTIFICATE_ISSUED"
  | "AFFILIATION_UPDATE"
  | "LESSON_QA"
  | "PASSWORD_RESET"
  | "REFUND"
  | "WELCOME";

export interface SendEmailInput {
  userId?: string | null;
  toEmail: string;
  subject: string;
  bodyText: string;
  eventType: EmailEventType;
}

/**
 * Adaptador de notificações por e-mail.
 * No modo sandbox persiste todos os disparos em EmailLog para auditoria e visualização no painel Admin.
 * Em produção pode ser estendido para Resend, Postmark ou Amazon SES.
 */
export async function sendPlatformEmail(input: SendEmailInput) {
  const provider = (process.env.EMAIL_PROVIDER || "sandbox").toLowerCase();

  return prisma.emailLog.create({
    data: {
      userId: input.userId ?? null,
      toEmail: input.toEmail,
      subject: input.subject,
      bodyText: input.bodyText,
      eventType: input.eventType,
      provider,
      status: "SENT",
    },
  });
}
