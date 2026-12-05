import { getSupabaseAdmin } from '@/lib/clothing-store';
import { Resend } from 'resend';

export interface GoPayGiftVoucherPayment {
  id?: string | number;
  state?: string;
  additional_params?: { name?: string; value?: string | number }[];
  custom_params?: { name?: string; value?: string | number }[];
}

export async function isGiftVoucherPayment(payment: GoPayGiftVoucherPayment) {
  const params = [
    ...(Array.isArray(payment.additional_params) ? payment.additional_params : []),
    ...(Array.isArray(payment.custom_params) ? payment.custom_params : []),
  ];
  return params.find((param) => param.name === 'order_type')?.value === 'gift_voucher';
}

export async function processGiftVoucherPayment(payment: GoPayGiftVoucherPayment) {
  if (payment.state !== 'PAID') return;
  const params = [
    ...(Array.isArray(payment.additional_params) ? payment.additional_params : []),
    ...(Array.isArray(payment.custom_params) ? payment.custom_params : []),
  ];
  const param = (name: string) => params.find((item) => item.name === name)?.value;
  const userId = String(param('user_id') || '');
  const credits = Number(param('credits'));
  const amount = Number(param('amount_czk'));
  if (!payment.id || !/^[0-9a-f-]{36}$/i.test(userId)) throw new Error('GoPay poukaz nemá správné údaje.');
  const db = getSupabaseAdmin();
  const { error } = await db.rpc('apply_gift_voucher_payment', {
    p_payment_id: String(payment.id), p_user_id: userId, p_credits: credits, p_amount_czk: amount,
  });
  if (error) throw error;
  const { data: voucher, error: voucherError } = await db.from('gift_vouchers').select('id,code,credits,expires_at,purchaser_id').eq('payment_id', String(payment.id)).single();
  if (voucherError || !voucher) throw voucherError || new Error('Zakoupený poukaz se nepodařilo načíst.');
  const [{ data: profile }, { data: authUser }] = await Promise.all([
    db.from('profiles').select('email,first_name').eq('id', userId).single(),
    db.auth.admin.getUserById(userId),
  ]);
  const email = profile?.email || authUser.user?.email;
  if (email && process.env.RESEND_API_KEY) {
    const { data: claimed, error: claimError } = await db.rpc('claim_gift_voucher_purchase_email', { p_voucher_id: voucher.id });
    if (claimError) throw claimError;
    if (!claimed) return;
    const resend = new Resend(process.env.RESEND_API_KEY);
    try {
      const result = await resend.emails.send({
        from: 'EMS Znojmo <registrace@emsznojmo.cz>', to: [email],
        subject: 'Váš dárkový poukaz EMS Znojmo',
        html: `<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:28px;color:#0f172a"><div style="background:linear-gradient(135deg,#10254c,#087f79);padding:30px;border-radius:20px;color:white"><p style="letter-spacing:2px;font-size:12px">EMS ZNOJMO · DÁRKOVÝ POUKAZ</p><h1>${credits} ${credits === 1 ? 'lekce' : 'lekcí'}</h1><p style="font-size:12px">Váš kód poukazu</p><div style="font-size:25px;font-weight:bold;letter-spacing:3px;background:#ffffff20;padding:16px;border-radius:12px">${voucher.code}</div></div><p>Poukaz můžete uplatnit po přihlášení do svého účtu nebo ho poslat obdarovanému. Platí do ${new Date(voucher.expires_at).toLocaleDateString('cs-CZ')}.</p><p><a href="${process.env.NEXT_PUBLIC_APP_URL}/dashboard/poukazy">Zobrazit poukaz a stáhnout dárkový certifikát</a></p></div>`,
      });
      if (result.error) throw result.error;
    } catch (sendError) {
      await db.from('gift_vouchers').update({ purchase_email_sent: false }).eq('id', voucher.id);
      console.error('E-mail s koupeným poukazem se nepodařilo odeslat:', sendError);
    }
  }
}
