import { NextResponse } from 'next/server';
import { Resend } from 'resend';
import { getSupabaseAdmin, getAuthenticatedUser, escapeEmailHtml } from '@/lib/clothing-store';

export async function POST(request: Request) {
  const user = await getAuthenticatedUser(request);
  if (!user) return NextResponse.json({ message: 'Pro poslání poukazu se přihlaste.' }, { status: 401 });
  try {
    const { voucherId, email } = await request.json();
    const recipient = typeof email === 'string' ? email.trim().toLowerCase() : '';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)) return NextResponse.json({ message: 'Zadejte platnou e-mailovou adresu.' }, { status: 400 });
    const db = getSupabaseAdmin();
    const { data: voucher, error } = await db.from('gift_vouchers').select('id,code,credits,expires_at,redeemed_at').eq('id', voucherId).eq('purchaser_id', user.id).single();
    if (error || !voucher) return NextResponse.json({ message: 'Poukaz nebyl nalezen.' }, { status: 404 });
    if (voucher.redeemed_at || new Date(voucher.expires_at) <= new Date()) return NextResponse.json({ message: 'Uplatněný nebo prošlý poukaz už nelze poslat.' }, { status: 400 });
    if (!process.env.RESEND_API_KEY) return NextResponse.json({ message: 'Odesílání e-mailů teď není dostupné.' }, { status: 503 });
    const resend = new Resend(process.env.RESEND_API_KEY);
    const result = await resend.emails.send({
      from: 'EMS Znojmo <registrace@emsznojmo.cz>', to: [recipient],
      subject: 'Dárkový poukaz na EMS Znojmo',
      html: `<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:28px;color:#0f172a"><div style="background:linear-gradient(135deg,#10254c,#087f79);padding:30px;border-radius:20px;color:white"><p style="letter-spacing:2px;font-size:12px">EMS ZNOJMO · DÁRKOVÝ POUKAZ</p><h1>${voucher.credits} ${voucher.credits === 1 ? 'lekce' : 'lekcí'}</h1><p style="font-size:12px">Váš kód poukazu</p><div style="font-size:25px;font-weight:bold;letter-spacing:3px;background:#ffffff20;padding:16px;border-radius:12px">${escapeEmailHtml(voucher.code)}</div></div><p>Přihlaste se do svého účtu na EMS Znojmo a uplatněte kód do ${new Date(voucher.expires_at).toLocaleDateString('cs-CZ')}.</p><p><a href="${process.env.NEXT_PUBLIC_APP_URL}/dashboard/poukazy">Zobrazit a uplatnit poukaz</a></p></div>`,
    });
    if (result.error) throw result.error;
    await db.from('gift_vouchers').update({ sent_to_email: recipient }).eq('id', voucher.id);
    await db.from('gift_voucher_events').insert({ voucher_id: voucher.id, actor_id: user.id, event_type: 'EMAILED', recipient_email: recipient });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('E-mail s dárkovým poukazem se nepodařilo odeslat:', error);
    return NextResponse.json({ message: 'E-mail se nepodařilo odeslat. Zkuste to prosím znovu.' }, { status: 500 });
  }
}
