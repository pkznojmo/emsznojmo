import { NextResponse } from 'next/server';
import { getAuthenticatedUser, getSupabaseAdmin } from '@/lib/clothing-store';

export async function POST(request: Request) {
  const user = await getAuthenticatedUser(request);
  if (!user) return NextResponse.json({ message: 'Přihlášení vypršelo. Znovu se přihlaste.' }, { status: 401 });

  try {
    const db = getSupabaseAdmin();
    const { data: membership, error: membershipReadError } = await db.from('club_memberships')
      .select('status').eq('user_id', user.id).maybeSingle();
    if (membershipReadError) throw membershipReadError;
    if (membership?.status !== 'active') {
      return NextResponse.json({ message: 'V účtu není evidované aktivní členství k ukončení.' }, { status: 409 });
    }

    const now = new Date().toISOString();
    const { error: membershipError } = await db.from('club_memberships').update({
      status: 'cancelled',
      cancelled_at: now,
      updated_at: now,
    }).eq('user_id', user.id).eq('status', 'active');
    if (membershipError) throw membershipError;

    const { error: profileError } = await db.from('profiles').update({
      membership_status: 'CANCELLED',
      membership_verified_at: null,
      membership_verified_by: null,
    }).eq('id', user.id);
    if (profileError) throw profileError;

    return NextResponse.json({ status: 'CANCELLED', message: 'Vaše vystoupení z klubu jsme zaznamenali. Od této chvíle nelze objednávat další EMS lekce; kredity a historie účtu zůstávají zachované.' });
  } catch (error) {
    console.error('Zrušení členství se nepodařilo uložit:', error);
    return NextResponse.json({ message: 'Členství se nepodařilo zrušit. Zkuste to prosím znovu nebo kontaktujte klub.' }, { status: 500 });
  }
}
