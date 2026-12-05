import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';

function escapeXml(value) {
  return value.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&apos;',
  })[character] || character);
}

function createPdf(jpeg) {
  const chunks = [];
  const offsets = [0];
  let length = 0;
  const append = (chunk) => {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, 'ascii');
    chunks.push(buffer);
    length += buffer.length;
  };

  append('%PDF-1.4\n');
  const content = 'q 842 0 0 421 0 87 cm /Im0 Do Q';
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 842 595] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>',
    null,
    `<< /Length ${Buffer.byteLength(content, 'ascii')} >>\nstream\n${content}\nendstream`,
  ];

  objects.forEach((object, index) => {
    offsets.push(length);
    append(`${index + 1} 0 obj\n`);
    if (index === 3) {
      append(`<< /Type /XObject /Subtype /Image /Width 1440 /Height 720 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`);
      append(jpeg);
      append('\nendstream');
    } else {
      append(object || '');
    }
    append('\nendobj\n');
  });

  const xrefOffset = length;
  append(`xref\n0 ${offsets.length}\n0000000000 65535 f \n${offsets.slice(1).map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`);
  return Buffer.concat(chunks);
}

export async function createGiftVoucherPdf(voucher) {
  const template = await readFile(join(process.cwd(), 'public', 'gift-voucher-template.png'));
  const fields = [
    { x: 238, y: 556, size: 25, value: String(voucher.credits) },
    { x: 530, y: 556, size: 21, value: new Date(voucher.expires_at).toLocaleDateString('cs-CZ') },
    { x: 860, y: 556, size: 16, value: voucher.code },
  ];
  const text = fields.map((field) => (
    `<text x="${field.x}" y="${field.y}" font-family="Arial, sans-serif" font-size="${field.size}" font-weight="700" fill="#101820">${escapeXml(field.value)}</text>`
  )).join('');
  const overlay = Buffer.from(`<svg width="1440" height="720" xmlns="http://www.w3.org/2000/svg">${text}</svg>`);
  const jpeg = await sharp(template)
    .composite([{ input: overlay }])
    .jpeg({ quality: 96 })
    .toBuffer();

  return createPdf(jpeg);
}
