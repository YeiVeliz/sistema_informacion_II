import { VaccinationCardPdfService } from "../../domain/interfaces/ClinicalRepositories.js";

/**
 * Generador nativo de Tarjetas de Vacunación en formato PDF 1.4 (sin dependencias externas).
 * Soporta codificación WinAnsi (acentos españoles y ñ), paleta blanco & turquesa,
 * membrete del ambulatorio, ficha del infante, tabla de dosis y fecha de emisión.
 */

const PAGE_WIDTH = 612; // Letter (8.5in * 72pt)
const PAGE_HEIGHT = 792; // Letter (11in * 72pt)
const MARGIN_X = 42;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN_X * 2;

const COLORS = {
  turquoiseDark: "0.051 0.580 0.533", // #0D9488
  turquoiseMain: "0.078 0.722 0.651", // #14B8A6
  turquoiseSoft: "0.941 0.992 0.980", // #F0FDFA
  turquoiseBorder: "0.600 0.965 0.894", // #99F6E4
  borderSubtle: "0.863 0.925 0.925", // #DCECEC
  textPrimary: "0.059 0.161 0.180", // #0F292E
  textSecondary: "0.325 0.431 0.451", // #536E73
  white: "1 1 1",
};

/**
 * Convierte texto Unicode a escapes octales/literales seguros para WinAnsiEncoding en PDF.
 */
function encodePdfText(text) {
  const str = String(text ?? "");
  let out = "";
  for (let i = 0; i < str.length; i += 1) {
    const code = str.charCodeAt(i);
    if (code === 0x28 || code === 0x29 || code === 0x5c) {
      out += `\\${str[i]}`;
    } else if (code >= 0x20 && code <= 0x7e) {
      out += str[i];
    } else if (code >= 0xa0 && code <= 0xff) {
      out += `\\${code.toString(8).padStart(3, "0")}`;
    } else if (code === 0x2013 || code === 0x2014) {
      out += "-";
    } else if (code === 0x2022 || code === 0x00b7) {
      out += "\\267";
    } else {
      out += " ";
    }
  }
  return out;
}

function truncateText(text, maxChars) {
  const clean = String(text ?? "").replace(/\s+/g, " ").trim();
  if (clean.length <= maxChars) return clean;
  return `${clean.slice(0, Math.max(1, maxChars - 3))}...`;
}

function formatIsoDateDisplay(isoDate) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(isoDate ?? ""));
  if (!match) return String(isoDate ?? "—");
  return `${match[3]}/${match[2]}/${match[1]}`;
}

function formatEmissionDate(date) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} ${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

function buildPdfCommands() {
  const lines = [];
  return {
    rect(x, y, w, h, { fill, stroke, lineWidth = 0.8 } = {}) {
      lines.push("q");
      if (lineWidth) lines.push(`${lineWidth} w`);
      if (fill) lines.push(`${fill} rg`);
      if (stroke) lines.push(`${stroke} RG`);
      lines.push(`${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re`);
      if (fill && stroke) lines.push("B");
      else if (fill) lines.push("f");
      else if (stroke) lines.push("S");
      lines.push("Q");
    },
    line(x1, y1, x2, y2, stroke = COLORS.borderSubtle, lineWidth = 0.7) {
      lines.push("q");
      lines.push(`${lineWidth} w`);
      lines.push(`${stroke} RG`);
      lines.push(`${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S`);
      lines.push("Q");
    },
    text(str, x, y, { font = "F1", size = 10, color = COLORS.textPrimary } = {}) {
      lines.push("q");
      lines.push(`${color} rg`);
      lines.push("BT");
      lines.push(`/${font} ${size} Tf`);
      lines.push(`${x.toFixed(2)} ${y.toFixed(2)} Td`);
      lines.push(`(${encodePdfText(str)}) Tj`);
      lines.push("ET");
      lines.push("Q");
    },
    toString() {
      return lines.join("\n");
    },
  };
}

export class VaccinationCardPdfGenerator extends VaccinationCardPdfService {
  constructor(clinicInfo = {}) {
    super();
    this.clinicInfo = {
      countryHeader:
        clinicInfo.countryHeader || "REPÚBLICA BOLIVARIANA DE VENEZUELA · MINISTERIO DE SALUD",
      clinicName: clinicInfo.clinicName || "AMBULATORIO URBANO VACUNIKIDS",
      subtitle:
        clinicInfo.subtitle ||
        "Programa Ampliado de Inmunización (PAI) · Control Pediátrico de 0 a 12 años",
    };
  }

  generate({ patient, representative, vaccinations = [], emittedAt = new Date() }) {
    const pages = [];
    const emissionText = formatEmissionDate(emittedAt);

    const rowsPerFirstPage = 16;
    const rowsPerExtraPage = 26;

    const chunks = [];
    if (vaccinations.length === 0) {
      chunks.push([]);
    } else {
      chunks.push(vaccinations.slice(0, rowsPerFirstPage));
      let offset = rowsPerFirstPage;
      while (offset < vaccinations.length) {
        chunks.push(vaccinations.slice(offset, offset + rowsPerExtraPage));
        offset += rowsPerExtraPage;
      }
    }

    chunks.forEach((rows, pageIndex) => {
      const cmd = buildPdfCommands();
      const pageNum = pageIndex + 1;
      const totalPages = chunks.length;

      // Encabezado / Membrete del Ambulatorio
      const headerHeight = 84;
      const headerY = PAGE_HEIGHT - 36 - headerHeight;
      cmd.rect(MARGIN_X, headerY, CONTENT_WIDTH, headerHeight, {
        fill: COLORS.turquoiseDark,
      });
      cmd.rect(MARGIN_X, headerY, CONTENT_WIDTH, 6, {
        fill: COLORS.turquoiseMain,
      });

      cmd.text(this.clinicInfo.countryHeader, MARGIN_X + 18, headerY + 62, {
        font: "F2",
        size: 8.5,
        color: COLORS.turquoiseSoft,
      });
      cmd.text(this.clinicInfo.clinicName, MARGIN_X + 18, headerY + 42, {
        font: "F2",
        size: 16,
        color: COLORS.white,
      });
      cmd.text(this.clinicInfo.subtitle, MARGIN_X + 18, headerY + 24, {
        font: "F1",
        size: 9.2,
        color: COLORS.turquoiseSoft,
      });
      cmd.text(`Emisión: ${emissionText}`, MARGIN_X + CONTENT_WIDTH - 148, headerY + 62, {
        font: "F2",
        size: 8.5,
        color: COLORS.white,
      });

      // Título de documento
      let cursorY = headerY - 26;
      cmd.text("TARJETA OFICIAL DE VACUNACIÓN INFANTIL", MARGIN_X, cursorY, {
        font: "F2",
        size: 13,
        color: COLORS.turquoiseDark,
      });
      cmd.line(MARGIN_X, cursorY - 6, MARGIN_X + CONTENT_WIDTH, cursorY - 6, COLORS.turquoiseMain, 1.2);
      cursorY -= 22;

      if (pageIndex === 0) {
        // Bloque de datos del infante y representante
        const boxHeight = 116;
        const boxY = cursorY - boxHeight;
        cmd.rect(MARGIN_X, boxY, CONTENT_WIDTH, boxHeight, {
          fill: COLORS.turquoiseSoft,
          stroke: COLORS.turquoiseBorder,
          lineWidth: 0.9,
        });

        const midX = MARGIN_X + CONTENT_WIDTH / 2 + 6;
        cmd.line(midX - 10, boxY + 10, midX - 10, boxY + boxHeight - 10, COLORS.turquoiseBorder, 0.8);

        // Columna izquierda: Datos del infante
        cmd.text("DATOS DEL INFANTE", MARGIN_X + 14, boxY + boxHeight - 18, {
          font: "F2",
          size: 9,
          color: COLORS.turquoiseDark,
        });
        cmd.text(`Nombre: ${truncateText(patient.fullName, 36)}`, MARGIN_X + 14, boxY + boxHeight - 38, {
          font: "F2",
          size: 9.5,
          color: COLORS.textPrimary,
        });
        cmd.text(
          `Fecha de nacimiento: ${formatIsoDateDisplay(patient.birthDate)}`,
          MARGIN_X + 14,
          boxY + boxHeight - 56,
          { font: "F1", size: 9, color: COLORS.textSecondary }
        );
        cmd.text(
          `Edad: ${truncateText(patient.ageLabel || `${patient.ageYears} años`, 28)}`,
          MARGIN_X + 14,
          boxY + boxHeight - 74,
          { font: "F1", size: 9, color: COLORS.textSecondary }
        );
        const genderDisplay =
          patient.gender === "femenino"
            ? "Femenino"
            : patient.gender === "masculino"
              ? "Masculino"
              : "—";
        cmd.text(`Sexo: ${genderDisplay}`, MARGIN_X + 14, boxY + boxHeight - 92, {
          font: "F1",
          size: 9,
          color: COLORS.textSecondary,
        });

        // Columna derecha: Datos del representante
        cmd.text("DATOS DEL REPRESENTANTE", midX, boxY + boxHeight - 18, {
          font: "F2",
          size: 9,
          color: COLORS.turquoiseDark,
        });
        cmd.text(
          `Nombre: ${truncateText(representative?.fullName || "—", 34)}`,
          midX,
          boxY + boxHeight - 38,
          { font: "F2", size: 9.5, color: COLORS.textPrimary }
        );
        cmd.text(
          `Cédula: ${truncateText(representative?.cedula || "—", 24)}`,
          midX,
          boxY + boxHeight - 56,
          { font: "F1", size: 9, color: COLORS.textSecondary }
        );
        cmd.text(
          `Teléfono: ${truncateText(representative?.phone || "—", 24)}`,
          midX,
          boxY + boxHeight - 74,
          { font: "F1", size: 9, color: COLORS.textSecondary }
        );
        cmd.text(
          `Dirección: ${truncateText(representative?.address || "—", 34)}`,
          midX,
          boxY + boxHeight - 92,
          { font: "F1", size: 9, color: COLORS.textSecondary }
        );

        cursorY = boxY - 24;
      }

      // Título de tabla
      cmd.text(
        `REGISTRO CRONOLÓGICO DE VACUNAS APLICADAS (${vaccinations.length})`,
        MARGIN_X,
        cursorY,
        { font: "F2", size: 10, color: COLORS.textPrimary }
      );
      cursorY -= 12;

      // Encabezado de tabla
      const cols = [
        { label: "Vacuna", x: MARGIN_X + 8, maxChars: 28 },
        { label: "Dosis", x: MARGIN_X + 170, maxChars: 14 },
        { label: "Lote", x: MARGIN_X + 252, maxChars: 15 },
        { label: "Fecha", x: MARGIN_X + 344, maxChars: 12 },
        { label: "Aplicado por", x: MARGIN_X + 412, maxChars: 20 },
      ];

      const headerRowH = 24;
      const tableHeaderY = cursorY - headerRowH;
      cmd.rect(MARGIN_X, tableHeaderY, CONTENT_WIDTH, headerRowH, {
        fill: COLORS.turquoiseDark,
      });

      cols.forEach((col) => {
        cmd.text(col.label, col.x, tableHeaderY + 8, {
          font: "F2",
          size: 9,
          color: COLORS.white,
        });
      });

      cursorY = tableHeaderY;

      if (rows.length === 0) {
        const emptyH = 34;
        cursorY -= emptyH;
        cmd.rect(MARGIN_X, cursorY, CONTENT_WIDTH, emptyH, {
          fill: COLORS.white,
          stroke: COLORS.borderSubtle,
        });
        cmd.text(
          "Aún no se registran dosis aplicadas para este paciente.",
          MARGIN_X + 14,
          cursorY + 13,
          { font: "F1", size: 9.2, color: COLORS.textSecondary }
        );
      } else {
        const rowH = 23;
        rows.forEach((dose, idx) => {
          cursorY -= rowH;
          const rowFill = idx % 2 === 1 ? COLORS.turquoiseSoft : COLORS.white;
          cmd.rect(MARGIN_X, cursorY, CONTENT_WIDTH, rowH, {
            fill: rowFill,
            stroke: COLORS.borderSubtle,
            lineWidth: 0.5,
          });

          const textY = cursorY + 7.5;
          cmd.text(truncateText(dose.vaccineName, cols[0].maxChars), cols[0].x, textY, {
            font: "F2",
            size: 8.6,
            color: COLORS.textPrimary,
          });
          cmd.text(truncateText(dose.doseNumber, cols[1].maxChars), cols[1].x, textY, {
            font: "F1",
            size: 8.6,
            color: COLORS.textSecondary,
          });
          cmd.text(truncateText(dose.batchNumber, cols[2].maxChars), cols[2].x, textY, {
            font: "F1",
            size: 8.6,
            color: COLORS.textSecondary,
          });
          cmd.text(formatIsoDateDisplay(dose.applicationDate), cols[3].x, textY, {
            font: "F1",
            size: 8.6,
            color: COLORS.textPrimary,
          });
          cmd.text(
            truncateText(dose.registeredByName || "Personal de enfermería", cols[4].maxChars),
            cols[4].x,
            textY,
            { font: "F1", size: 8.2, color: COLORS.textSecondary }
          );
        });
      }

      // Pie de página
      const footerY = 44;
      cmd.line(MARGIN_X, footerY + 16, MARGIN_X + CONTENT_WIDTH, footerY + 16, COLORS.borderSubtle, 0.8);
      cmd.text(
        `Fecha de emisión: ${emissionText} · VacuniKids (Registro clínico inmutable)`,
        MARGIN_X,
        footerY,
        { font: "F1", size: 8, color: COLORS.textSecondary }
      );
      cmd.text(
        `Página ${pageNum} de ${totalPages}`,
        MARGIN_X + CONTENT_WIDTH - 62,
        footerY,
        { font: "F2", size: 8, color: COLORS.turquoiseDark }
      );

      pages.push(cmd.toString());
    });

    return this.#assemblePdfDocument(pages);
  }

  #assemblePdfDocument(pageStreams) {
    // Objetos:
    // 1: Catalog, 2: Pages, 3: Font Helvetica, 4: Font Helvetica-Bold
    // Por página i: (5 + i*2) = Page, (6 + i*2) = Content Stream
    const objects = [];
    const pageObjIds = pageStreams.map((_, i) => 5 + i * 2);

    objects.push("<< /Type /Catalog /Pages 2 0 R >>");
    objects.push(
      `<< /Type /Pages /Kids [${pageObjIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageObjIds.length} >>`
    );
    objects.push(
      "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"
    );
    objects.push(
      "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>"
    );

    pageStreams.forEach((streamContent, i) => {
      const contentId = 6 + i * 2;
      const streamBuffer = Buffer.from(streamContent, "latin1");
      objects.push(
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentId} 0 R >>`
      );
      objects.push(
        `<< /Length ${streamBuffer.length} >>\nstream\n${streamContent}\nendstream`
      );
    });

    const parts = [Buffer.from("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n", "binary")];
    const offsets = [0];
    let currentLength = parts[0].length;

    objects.forEach((objBody, idx) => {
      const objNumber = idx + 1;
      offsets.push(currentLength);
      const chunk = Buffer.from(`${objNumber} 0 obj\n${objBody}\nendobj\n`, "latin1");
      parts.push(chunk);
      currentLength += chunk.length;
    });

    const xrefOffset = currentLength;
    const xrefLines = [`xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`];
    for (let i = 1; i <= objects.length; i += 1) {
      xrefLines.push(`${String(offsets[i]).padStart(10, "0")} 00000 n \n`);
    }
    const trailer = `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
    parts.push(Buffer.from(xrefLines.join("") + trailer, "latin1"));

    return Buffer.concat(parts);
  }
}
