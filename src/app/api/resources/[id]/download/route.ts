import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/session";
import { generateSimpleAcademicPdf } from "@/lib/services/pdf";
import { isEnrollmentAccessible } from "@/lib/domain/constants";
import { BRAND } from "@/config/brand";

function sanitizeDownloadFilename(raw: string): string {
  const cleaned = raw
    .replace(/[\r\n"\\/]/g, "")
    .replace(/[^a-zA-Z0-9._-]/g, "-")
    .slice(0, 120);
  return cleaned.endsWith(".pdf") ? cleaned : `${cleaned || "material"}.pdf`;
}

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  const { id } = await context.params;
  const resource = await prisma.lessonResource.findUnique({
    where: { id },
    include: {
      lesson: {
        include: {
          module: {
            include: {
              course: {
                select: {
                  id: true,
                  title: true,
                  instructor: { select: { userId: true } },
                },
              },
            },
          },
        },
      },
    },
  });

  if (!resource) {
    return NextResponse.json(
      { error: "Material complementar não encontrado." },
      { status: 404 }
    );
  }

  const isCourseOwner =
    resource.lesson.module.course.instructor.userId === user.id;
  const isPrivileged = user.roles.includes("ADMIN") || isCourseOwner;

  if (!isPrivileged) {
    const enrollment = await prisma.enrollment.findUnique({
      where: {
        studentId_courseId: {
          studentId: user.id,
          courseId: resource.lesson.module.course.id,
        },
      },
    });
    if (!enrollment || !isEnrollmentAccessible(enrollment.status)) {
      return NextResponse.json({ error: "Acesso negado." }, { status: 403 });
    }
  }

  const pdfBuffer = generateSimpleAcademicPdf({
    institution: BRAND.name,
    courseTitle: resource.lesson.module.course.title,
    lessonTitle: resource.lesson.title,
    resourceTitle: resource.title,
    body: resource.content,
    studentWatermark: `${user.name} (${user.email})`,
  });

  const safeFileName = sanitizeDownloadFilename(resource.fileName);

  return new NextResponse(new Uint8Array(pdfBuffer), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${safeFileName}"`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
