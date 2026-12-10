import { NextResponse } from 'next/server';
import { getAuthenticatedUser, getSupabaseAdmin } from '@/lib/clothing-store';

export async function POST(request: Request) {
  const user = await getAuthenticatedUser(request);
  if (!user) return NextResponse.json({ message: 'Přihlášení vypršelo. Znovu se přihlaste.' }, { status: 401 });

  try {
    const { consent } = await request.json();
    if (consent !== true) return NextResponse.json({ message: 'Pro odeslání žádosti potvrďte žádost o členství.' }, { status: 400 });

    const db = getSupabaseAdmin();
    const { data: profile, error: profileError } = await db.from('profiles')
      .select('id, role, membership_status').eq('id', user.id).single();
    if (profileError || !profile) return NextResponse.json({ message: 'Uživatelský profil nebyl nalezen.' }, { status: 404 });
    if (['ADMIN', 'TRAINER'].includes(String(profile.role).toUpperCase())) {
      return NextResponse.json({ message: 'Tato povinnost se vztahuje na zákaznické účty.' }, { status: 400 });
    }
    if (profile.membership_status === 'VERIFIED') return NextResponse.json({ status: 'VERIFIED', message: 'Vaše členství je již ověřené.' });

    const now = new Date().toISOString();
    const { data: currentMembership, error: currentMembershipError } = await db.from('club_memberships')
      .select('status, activated_at').eq('user_id', user.id).maybeSingle();
    if (currentMembershipError) throw currentMembershipError;
    const status = 'VERIFIED';
    const { error: membershipError } = await db.from('club_memberships').upsert({
      user_id: user.id,
      status: 'active',
      statutes_version: null,
      accepted_at: now,
      activated_at: currentMembership?.status === 'active' ? currentMembership.activated_at || now : now,
      cancelled_at: null,
      updated_at: now,
    }, { onConflict: 'user_id' });
    if (membershipError) throw membershipError;

    const { error } = await db.from('profiles').update({
      membership_status: status,
      membership_requested_at: now,
      membership_verified_at: now,
      membership_verified_by: null,
    }).eq('id', user.id);
    if (error) throw error;
    return NextResponse.json({ status, message: 'Žádost o členství jsme zaznamenali a členství aktivovali. EMS lekce můžete znovu rezervovat.' });
  } catch (error) {
    console.error('Žádost o členství se nepodařilo uložit:', error);
    return NextResponse.json({ message: 'Žádost se nepodařilo uložit. Zkuste to prosím znovu.' }, { status: 500 });
  }
}
