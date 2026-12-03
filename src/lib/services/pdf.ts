/**
 * Gera um documento PDF 1.4 multipágina válido em memória com suporte a acentuação
 * da língua portuguesa (WinAnsiEncoding / Latin-1) e marca d'água em todas as páginas.
 */
function encodeWinAnsiPdfText(text: string): string {
  const cleaned = text
    .replace(/[—–]/g, "-")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/…/g, "...")
    .replace(/•/g, "*");

  let out = "";
  for (let i = 0; i < cleaned.length; i++) {
    const code = cleaned.charCodeAt(i);
    if (code === 0x5c) {
      out += "\\\\";
    } else if (code === 0x28) {
      out += "\\(";
    } else if (code === 0x29) {
      out += "\\)";
    } else if (code >= 0x20 && code <= 0x7e) {
      out += cleaned[i];
    } else if (code >= 0xa0 && code <= 0xff) {
      // WinAnsi compartilha os códigos 0xA0–0xFF com Latin-1 (á, é, í, ó, ú, ã, õ, ç, â, ê, ô, à...)
      out += `\\${code.toString(8).padStart(3, "0")}`;
    } else {
      out += " ";
    }
  }
  return out;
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

interface PdfLine {
  text: string;
  size: number;
  bold?: boolean;
}

export function generateSimpleAcademicPdf(params: {
  institution: string;
  courseTitle: string;
  lessonTitle: string;
  resourceTitle: string;
  body: string;
  studentWatermark?: string;
}): Buffer {
  const headerLines: PdfLine[] = [
    { text: params.institution.toUpperCase(), size: 10, bold: true },
    { text: params.resourceTitle, size: 16, bold: true },
    { text: `Curso: ${params.courseTitle}`, size: 10 },
    { text: `Aula: ${params.lessonTitle}`, size: 10 },
    {
      text: "--------------------------------------------------------------------------------",
      size: 9,
    },
    { text: "", size: 10 },
  ];

  const bodyLines: PdfLine[] = wrapLines(params.body, 86).map((l) => ({
    text: l,
    size: 10.5,
  }));

  // Pagina automaticamente evitando truncar conteúdos longos
  const allLines = [...headerLines, ...bodyLines];
  const pages: PdfLine[][] = [];
  let currentPage: PdfLine[] = [];
  let y = 780;

  for (const line of allLines) {
    const step = line.size >= 14 ? 22 : 15;
    if (y - step < 78 && currentPage.length > 0) {
      pages.push(currentPage);
      currentPage = [];
      y = 780;
    }
    currentPage.push(line);
    y -= step;
  }
  if (currentPage.length > 0 || pages.length === 0) {
    pages.push(currentPage);
  }

  const totalPages = pages.length;

  // IDs de objetos PDF:
  // 1 = Catalog, 2 = Pages, 3 = Font Helvetica (WinAnsi), 4 = Font Helvetica-Bold (WinAnsi)
  // Para cada página i (0..totalPages-1): pageObjId = 5 + i*2, contentObjId = 6 + i*2
  const pageObjIds = pages.map((_, idx) => 5 + idx * 2);
  const objects: string[] = [];

  objects.push("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");
  objects.push(
    `2 0 obj\n<< /Type /Pages /Kids [${pageObjIds
      .map((id) => `${id} 0 R`)
      .join(" ")}] /Count ${totalPages} >>\nendobj\n`
  );
  objects.push(
    "3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n"
  );
  objects.push(
    "4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n"
  );

  pages.forEach((pageLines, idx) => {
    const pageObjId = 5 + idx * 2;
    const contentObjId = 6 + idx * 2;

    let stream = "BT\n";
    let cursorY = 780;
    for (const line of pageLines) {
      const font = line.bold ? "/F2" : "/F1";
      stream += `${font} ${line.size} Tf\n`;
      stream += `1 0 0 1 54 ${cursorY} Tm\n`;
      stream += `(${encodeWinAnsiPdfText(line.text)}) Tj\n`;
      cursorY -= line.size >= 14 ? 22 : 15;
    }

    // Rodapé + marca d'água em todas as páginas
    const footerLeft = params.studentWatermark
      ? `Uso pessoal e intransferível — Licenciado para: ${params.studentWatermark}`
      : `${params.institution} — Material Didático`;
    const footerRight = `Página ${idx + 1} de ${totalPages}`;

    stream += "/F1 8 Tf\n";
    stream += "1 0 0 1 54 44 Tm\n";
    stream += `(${encodeWinAnsiPdfText(footerLeft)}) Tj\n`;
    stream += "1 0 0 1 485 44 Tm\n";
    stream += `(${encodeWinAnsiPdfText(footerRight)}) Tj\n`;
    stream += "ET\n";

    objects.push(
      `${pageObjId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentObjId} 0 R >>\nendobj\n`
    );
    objects.push(
      `${contentObjId} 0 obj\n<< /Length ${Buffer.byteLength(
        stream,
        "latin1"
      )} >>\nstream\n${stream}endstream\nendobj\n`
    );
  });

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, "latin1"));
    pdf += obj;
  }
  const xrefOffset = Buffer.byteLength(pdf, "latin1");
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += "0000000000 65535 f \n";
  for (let i = 1; i < offsets.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return Buffer.from(pdf, "latin1");
}
