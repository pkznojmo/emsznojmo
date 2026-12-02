import { NextResponse } from 'next/server';
import { getSupabaseAdmin, getAuthenticatedUser } from '@/lib/clothing-store';

export async function GET(request: Request) {
  const user = await getAuthenticatedUser(request);
  if (!user) return NextResponse.json({ message: 'Pro zobrazení poukazů se přihlaste.' }, { status: 401 });
  const { data, error } = await getSupabaseAdmin().from('gift_vouchers').select('*').eq('purchaser_id', user.id).order('purchased_at', { ascending: false });
  if (error) return NextResponse.json({ message: 'Poukazy se nepodařilo načíst.' }, { status: 500 });
  return NextResponse.json({ vouchers: data });
}

export async function POST(request: Request) {
  const user = await getAuthenticatedUser(request);
  if (!user) return NextResponse.json({ message: 'Pro uplatnění poukazu se přihlaste.' }, { status: 401 });
  try {
    const { code } = await request.json();
    if (typeof code !== 'string' || code.length > 40) return NextResponse.json({ message: 'Zadejte platný kód poukazu.' }, { status: 400 });
    const { data, error } = await getSupabaseAdmin().rpc('redeem_gift_voucher', { p_code: code, p_user_id: user.id });
    if (error) return NextResponse.json({ message: error.message }, { status: 400 });
    return NextResponse.json({ voucher: data });
  } catch {
    return NextResponse.json({ message: 'Kód se nepodařilo uplatnit.' }, { status: 400 });
  }
}
