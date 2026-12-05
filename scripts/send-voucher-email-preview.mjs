import nextEnv from '@next/env';
import { Resend } from 'resend';
import { createGiftVoucherPdf } from '../lib/gift-voucher-pdf.mjs';

const { loadEnvConfig } = nextEnv;
loadEnvConfig(process.cwd());

function getOption(name) {
  const index = process.argv.indexOf(name);
  return index < 0 ? undefined : process.argv[index + 1];
}

const recipient = getOption('--to');
const confirmed = process.argv.includes('--confirm');
const usage = 'Použití: npm run voucher:email-preview -- --to vase@email.cz --confirm';

if (!recipient || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)) {
  console.error(`Zadej platnou adresu příjemce.\n${usage}`);
  process.exit(1);
}

if (!confirmed) {
  console.error(`E-mail nebyl odeslán. Pro potvrzení přidej --confirm.\n${usage}`);
  process.exit(1);
}

if (!process.env.RESEND_API_KEY) {
  console.error('V souboru .env chybí RESEND_API_KEY.');
  process.exit(1);
}

const voucher = {
  code: 'EMS-TEST123456',
  credits: 10,
  expires_at: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString(),
};

const pdf = await createGiftVoucherPdf(voucher);
const resend = new Resend(process.env.RESEND_API_KEY);
const result = await resend.emails.send({
  from: 'EMS Znojmo <registrace@emsznojmo.cz>',
  to: [recipient],
  subject: '[TEST] Dárkový poukaz EMS Znojmo',
  html: '<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:28px;color:#0f172a"><h2>Testovací e-mail s poukazem</h2><p>Tento e-mail slouží pouze k otestování PDF přílohy. Nebyl proveden žádný nákup.</p><p>V příloze je ukázkový poukaz.</p><p>Tým EMS Znojmo</p></div>',
  attachments: [{
    filename: 'TEST-ems-poukaz.pdf',
    content: pdf.toString('base64'),
    contentType: 'application/pdf',
  }],
});

if (result.error) {
  console.error('Testovací e-mail se nepodařilo odeslat:', result.error.message);
  process.exit(1);
}

console.log(`Testovací e-mail byl odeslán na ${recipient}. ID zprávy: ${result.data.id}`);
