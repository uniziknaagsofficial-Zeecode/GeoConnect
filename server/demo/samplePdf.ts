import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib';

const GREEN = rgb(0.059, 0.231, 0.173);
const BONE = rgb(0.937, 0.91, 0.855);
const VERMILLION = rgb(0.839, 0.224, 0.122);
const INK = rgb(0.2, 0.25, 0.22);

function wrapText(text: string, font: PDFFont, size: number, width: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (font.widthOfTextAtSize(next, size) > width && line) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function trace(page: PDFPage, x: number, y: number, width: number, height: number, seed: number) {
  let value = seed;
  const random = () => {
    value = (value * 16807) % 2147483647;
    return value / 2147483647;
  };
  const points: string[] = [];
  for (let i = 0; i <= 240; i += 1) {
    const t = i / 240;
    let envelope = 0.05;
    if (t > 0.3) envelope = Math.max(envelope, 0.4 * Math.exp(-(t - 0.3) * 9));
    if (t > 0.5) envelope = Math.max(envelope, Math.exp(-(t - 0.5) * 5));
    const v = envelope * (Math.sin(i * 1.7) * 0.7 + (random() * 2 - 1) * 0.3);
    points.push(`${i === 0 ? 'M' : 'L'}${(t * width).toFixed(1)} ${(-v * height * 0.5).toFixed(1)}`);
  }
  page.drawSvgPath(points.join(' '), { x, y, borderColor: VERMILLION, borderWidth: 1.2 });
}

export interface SamplePdfInput {
  courseCode: string;
  courseTitle: string;
  title: string;
  pages: number;
  seed: number;
}

/**
 * A clearly labelled placeholder document for the demo content. Every page
 * says it is a sample so it can't be mistaken for real course material.
 */
export async function createSamplePdf({ courseCode, courseTitle, title, pages, seed }: SamplePdfInput): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(`${courseCode}: ${title} (sample)`);
  doc.setSubject('GeoConnect demo content');
  doc.setProducer('GeoConnect demo seed');
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const margin = 56;

  for (let n = 1; n <= pages; n += 1) {
    const page = doc.addPage([595.28, 841.89]);
    const { width, height } = page.getSize();
    page.drawRectangle({ x: 0, y: 0, width, height, color: rgb(1, 1, 1) });

    // Sample banner on every page
    page.drawRectangle({ x: 0, y: height - 28, width, height: 28, color: VERMILLION });
    page.drawText('SAMPLE DOCUMENT  ·  GeoConnect demo content  ·  not real course material', {
      x: margin,
      y: height - 19,
      size: 9,
      font: bold,
      color: rgb(1, 1, 1),
    });

    if (n === 1) {
      page.drawRectangle({ x: 0, y: height - 330, width, height: 302, color: GREEN });
      page.drawText(courseCode, { x: margin, y: height - 130, size: 64, font: bold, color: BONE });
      const titleLines = wrapText(courseTitle, bold, 20, width - margin * 2);
      titleLines.forEach((line, i) =>
        page.drawText(line, { x: margin, y: height - 170 - i * 26, size: 20, font: bold, color: BONE }),
      );
      const docLines = wrapText(title, regular, 15, width - margin * 2);
      docLines.forEach((line, i) =>
        page.drawText(line, { x: margin, y: height - 240 - i * 20, size: 15, font: regular, color: BONE }),
      );
      trace(page, margin, height - 300, width - margin * 2, 40, seed);
    } else {
      page.drawText(`${courseCode}  ·  ${title}`, { x: margin, y: height - 64, size: 10, font: regular, color: INK });
      page.drawText(`Section ${n - 1}`, { x: margin, y: height - 110, size: 24, font: bold, color: GREEN });
      trace(page, margin, height - 170, width - margin * 2, 50, seed + n);
    }

    const body =
      'This page is placeholder content created by the GeoConnect demo seed so that the course pages, search, ' +
      'previews and download statistics have something to show. Administrators replace it by uploading the real ' +
      'lecture notes, slides and handouts from the dashboard, or by deleting the demo courses.';
    const top = n === 1 ? height - 380 : height - 230;
    wrapText(body, regular, 12, width - margin * 2).forEach((line, i) =>
      page.drawText(line, { x: margin, y: top - i * 18, size: 12, font: regular, color: INK }),
    );
    for (let r = 0; r < 14; r += 1) {
      const y = top - 110 - r * 26;
      if (y < 90) break;
      const lineWidth = (width - margin * 2) * (0.55 + ((seed * 7 + r * 13 + n) % 40) / 100);
      page.drawRectangle({ x: margin, y, width: lineWidth, height: 6, color: rgb(0.9, 0.88, 0.83) });
    }

    page.drawText(`${n} / ${pages}`, { x: width - margin - 30, y: 40, size: 9, font: regular, color: INK });
  }
  return doc.save();
}
