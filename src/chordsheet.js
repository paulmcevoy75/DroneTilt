// "Save chords": the last chords played, written out as voicings on grand staves, as a PDF.
// Each A4 page is drawn on a canvas and stored as a JPEG inside a small hand-written PDF,
// so no PDF library is needed.
import { staffSvgMarkup } from './staff.js';

const PAGE_W = 1240, PAGE_H = 1754; // A4 at 150 dpi
const MARGIN = 90;
const PER_SYSTEM = 8; // chords per line of music

function svgImage(markup) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(new Blob([markup], { type: 'image/svg+xml' }));
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = (e) => { URL.revokeObjectURL(url); reject(e); };
    img.src = url;
  });
}

async function drawPages(items, title, subtitle) {
  const systems = [];
  for (let i = 0; i < items.length; i += PER_SYSTEM) systems.push(items.slice(i, i + PER_SYSTEM));
  const pages = [];
  let canvas, ctx, y;
  const newPage = (first) => {
    canvas = document.createElement('canvas');
    canvas.width = PAGE_W; canvas.height = PAGE_H;
    ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, PAGE_W, PAGE_H);
    ctx.fillStyle = '#000';
    y = MARGIN;
    if (first) {
      ctx.font = '600 46px Georgia, "Times New Roman", serif';
      ctx.fillText(title, MARGIN, y + 40);
      ctx.font = '24px Helvetica, Arial, sans-serif';
      ctx.fillStyle = '#000';
      ctx.fillText(subtitle, MARGIN, y + 82);
      y += 130;
    }
    ctx.fillStyle = '#000';
    ctx.font = '18px Helvetica, Arial, sans-serif';
    ctx.fillText('Drone Tilt · paulmcevoyguitars.com', MARGIN, PAGE_H - 50);
    pages.push(canvas);
  };
  newPage(true);
  for (const sys of systems) {
    const { markup, viewBox } = staffSvgMarkup(sys, PER_SYSTEM);
    const img = await svgImage(markup);
    const w = PAGE_W - MARGIN * 2;
    const h = w * (viewBox[3] / viewBox[2]);
    if (y + h > PAGE_H - 90) newPage(false);
    ctx.drawImage(img, MARGIN, y, w, h);
    y += h + 24;
  }
  return pages;
}

const enc = new TextEncoder();
async function jpegBytes(canvas) {
  const blob = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', 0.9));
  return new Uint8Array(await blob.arrayBuffer());
}

// A minimal PDF: one full-page image per page.
function buildPdf(images) {
  const W = 595.28, H = 841.89; // A4 in points
  const parts = [];
  const offsets = [];
  let length = 0;
  const push = (x) => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); length += b.length; };
  push('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
  const n = images.length;
  // Object numbers: 1 catalog, 2 pages, then for each page: page, contents, image.
  const pageObj = (i) => 3 + i * 3;
  const obj = (num, body) => { offsets[num] = length; push(`${num} 0 obj\n`); for (const b of body) push(b); push('\nendobj\n'); };
  obj(1, ['<< /Type /Catalog /Pages 2 0 R >>']);
  obj(2, [`<< /Type /Pages /Count ${n} /Kids [${images.map((_, i) => `${pageObj(i)} 0 R`).join(' ')}] >>`]);
  images.forEach((im, i) => {
    const p = pageObj(i);
    obj(p, [`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /XObject << /Im${i} ${p + 2} 0 R >> >> /Contents ${p + 1} 0 R >>`]);
    const content = `q ${W} 0 0 ${H} 0 0 cm /Im${i} Do Q`;
    obj(p + 1, [`<< /Length ${content.length} >>\nstream\n${content}\nendstream`]);
    obj(p + 2, [`<< /Type /XObject /Subtype /Image /Width ${im.w} /Height ${im.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${im.bytes.length} >>\nstream\n`, im.bytes, '\nendstream']);
  });
  const xref = length;
  const count = 3 + n * 3;
  let table = `xref\n0 ${count}\n0000000000 65535 f \n`;
  for (let k = 1; k < count; k++) table += `${String(offsets[k]).padStart(10, '0')} 00000 n \n`;
  push(table);
  push(`trailer\n<< /Size ${count} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  const out = new Uint8Array(length);
  let o = 0;
  for (const b of parts) { out.set(b, o); o += b.length; }
  return out;
}

/** @returns {Promise<Uint8Array>} the PDF */
export async function makeChordsPdf(items, title, subtitle) {
  try { await document.fonts?.load?.('40px "DT Music"', '𝄞𝄢♭♯'); } catch {}
  const pages = await drawPages(items, title, subtitle);
  const images = [];
  for (const c of pages) images.push({ w: c.width, h: c.height, bytes: await jpegBytes(c) });
  return buildPdf(images);
}
