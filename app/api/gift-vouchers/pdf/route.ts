import { NextResponse } from 'next/server';
import { getAuthenticatedUser, getSupabaseAdmin } from '@/lib/clothing-store';
import { createGiftVoucherPdf } from '@/lib/gift-voucher-pdf.mjs';

export const runtime = 'nodejs';

export async function GET(request: Request) {
  const user = await getAuthenticatedUser(request);
  if (!user) return NextResponse.json({ message: 'Pro stažení poukazu se přihlaste.' }, { status: 401 });

  const voucherId = new URL(request.url).searchParams.get('id');
  if (!voucherId) return NextResponse.json({ message: 'Chybí ID poukazu.' }, { status: 400 });

  const { data: voucher, error } = await getSupabaseAdmin()
    .from('gift_vouchers')
    .select('id,code,credits,expires_at')
    .eq('id', voucherId)
    .eq('purchaser_id', user.id)
    .single();
  if (error || !voucher) return NextResponse.json({ message: 'Poukaz se nepodařilo najít.' }, { status: 404 });

  try {
    const pdf = await createGiftVoucherPdf(voucher);
    return new Response(new Uint8Array(pdf), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="ems-poukaz-${encodeURIComponent(voucher.code)}.pdf"`,
        'Cache-Control': 'private, no-store',
      },
    });
  } catch (error) {
    console.error('PDF poukazu se nepodařilo vytvořit:', error);
    return NextResponse.json({ message: 'PDF poukazu se nepodařilo připravit.' }, { status: 500 });
  }
}
