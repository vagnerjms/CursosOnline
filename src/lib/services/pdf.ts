/**
 * Gera um documento PDF 1.4 válido em memória para os materiais complementares
 * das aulas (apostilas, roteiros e referências bibliográficas).
 */
function escapePdfText(text: string): string {
  // Normaliza acentos comuns para WinAnsi / ASCII seguro no PDF padrão Helvetica
  const normalized = text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\x20-\x7E]/g, " ")
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
  return normalized;
}

function wrapLines(text: string, maxChars = 84): string[] {
  const result: string[] = [];
  for (const rawParagraph of text.split("\n")) {
    const paragraph = rawParagraph.trim();
    if (!paragraph) {
      result.push("");
      continue;
    }
    const words = paragraph.split(/\s+/);
    let current = "";
    for (const word of words) {
      if ((current + " " + word).trim().length > maxChars) {
        if (current) result.push(current.trim());
        current = word;
      } else {
        current = (current + " " + word).trim();
      }
    }
    if (current) result.push(current.trim());
  }
  return result;
}

export function generateSimpleAcademicPdf(params: {
  institution: string;
  courseTitle: string;
  lessonTitle: string;
  resourceTitle: string;
  body: string;
  studentWatermark?: string;
}): Buffer {
  const lines: Array<{ text: string; size: number; bold?: boolean }> = [
    { text: params.institution.toUpperCase(), size: 10, bold: true },
    { text: params.resourceTitle, size: 16, bold: true },
    { text: `Curso: ${params.courseTitle}`, size: 10 },
    { text: `Aula: ${params.lessonTitle}`, size: 10 },
    { text: "--------------------------------------------------------------------------------", size: 9 },
    { text: "", size: 10 },
  ];

  for (const l of wrapLines(params.body, 86)) {
    lines.push({ text: l, size: 10.5 });
  }

  if (params.studentWatermark) {
    lines.push({ text: "", size: 10 });
    lines.push({ text: "--------------------------------------------------------------------------------", size: 9 });
    lines.push({
      text: `Material de uso pessoal e intransferivel — Licenciado para: ${params.studentWatermark}`,
      size: 8.5,
    });
  }

  let stream = "BT\n";
  let y = 780;
  for (const line of lines) {
    if (y < 60) break;
    const font = line.bold ? "/F2" : "/F1";
    stream += `${font} ${line.size} Tf\n`;
    stream += `1 0 0 1 54 ${y} Tm\n`;
    stream += `(${escapePdfText(line.text)}) Tj\n`;
    y -= line.size >= 14 ? 22 : 15;
  }
  stream += "ET\n";

  const objects: string[] = [];
  objects.push("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");
  objects.push("2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n");
  objects.push(
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>\nendobj\n"
  );
  objects.push(
    "4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n"
  );
  objects.push(
    "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n"
  );
  objects.push(
    `6 0 obj\n<< /Length ${Buffer.byteLength(stream, "utf8")} >>\nstream\n${stream}endstream\nendobj\n`
  );

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, "utf8"));
    pdf += obj;
  }
  const xrefOffset = Buffer.byteLength(pdf, "utf8");
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += "0000000000 65535 f \n";
  for (let i = 1; i < offsets.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return Buffer.from(pdf, "utf8");
}
