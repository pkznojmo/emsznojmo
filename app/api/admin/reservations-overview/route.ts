import { NextResponse } from 'next/server';
import { getAuthenticatedUser, getSupabaseAdmin, getUserRole } from '@/lib/clothing-store';

async function authorize(request: Request) {
  const user = await getAuthenticatedUser(request);
  if (!user) return { response: NextResponse.json({ message: 'Přihlášení vypršelo.' }, { status: 401 }) };
  if (await getUserRole(user.id) !== 'ADMIN') return { response: NextResponse.json({ message: 'Tato část je dostupná pouze administrátorům.' }, { status: 403 }) };
  return { user };
}

async function allRows<T>(load: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>) {
  const rows: T[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await load(from, from + 999);
    if (error) throw error;
    rows.push(...(data || []));
    if (!data || data.length < 1000) return rows;
  }
}

export async function GET(request: Request) {
  try {
    const auth = await authorize(request);
    if (auth.response) return auth.response;
    const db = getSupabaseAdmin();
    const [profiles, reservations, transactions] = await Promise.all([
      allRows((from, to) => db.from('profiles').select('id, first_name, last_name, email, role, credit_balance').order('first_name').range(from, to)),
      allRows((from, to) => db.from('reservations').select('id, user_id, trainer_id, trainer, date, time, status').order('date', { ascending: true }).order('time', { ascending: true }).range(from, to)),
      allRows((from, to) => db.from('credit_transactions').select('id, user_id, amount, type, description, created_at').order('created_at', { ascending: false }).range(from, to)),
    ]);
    return NextResponse.json({ profiles, reservations, transactions });
  } catch (error) {
    console.error('Chyba přehledu rezervací:', error);
    return NextResponse.json({ message: 'Přehled se nepodařilo načíst.' }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const auth = await authorize(request);
    if (auth.response) return auth.response;
    const body = await request.json();
    const db = getSupabaseAdmin();
    if (body.action === 'credits') {
      const userId = String(body.userId || '');
      const amount = Number(body.amount);
      if (!userId || !Number.isInteger(amount) || amount === 0 || Math.abs(amount) > 500) {
        return NextResponse.json({ message: 'Zadejte počet kreditů od 1 do 500.' }, { status: 400 });
      }
      const { data: profile, error: profileError } = await db.from('profiles').select('credit_balance').eq('id', userId).single();
      if (profileError) throw profileError;
      const balance = Number(profile.credit_balance || 0) + amount;
      if (balance < 0) return NextResponse.json({ message: 'Klient nemá dostatek kreditů.' }, { status: 400 });
      const { error: updateError } = await db.from('profiles').update({ credit_balance: balance }).eq('id', userId);
      if (updateError) throw updateError;
      const { error: txError } = await db.from('credit_transactions').insert({ user_id: userId, amount, description: String(body.description || 'Ruční úprava administrátorem'), type: amount > 0 ? 'TOPUP' : 'ADMIN_ADJUSTMENT' });
      if (txError) {
        await db.from('profiles').update({ credit_balance: profile.credit_balance }).eq('id', userId);
        throw txError;
      }
      return NextResponse.json({ balance });
    }
    if (body.action === 'cancel') {
      const reservationId = String(body.reservationId || '');
      const { data: reservation, error } = await db.from('reservations').select('id, user_id, status').eq('id', reservationId).single();
      if (error) throw error;
      if (!reservation.user_id) return NextResponse.json({ message: 'Tento termín nemá přiřazeného klienta.' }, { status: 400 });
      if (reservation.status === 'CANCELLED') return NextResponse.json({ message: 'Rezervace už je zrušená.' }, { status: 400 });
      const { data: profile, error: profileError } = await db.from('profiles').select('credit_balance').eq('id', reservation.user_id).single();
      if (profileError) throw profileError;
      const { error: cancelError } = await db.from('reservations').update({ status: 'CANCELLED' }).eq('id', reservationId);
      if (cancelError) throw cancelError;
      const { error: updateError } = await db.from('profiles').update({ credit_balance: Number(profile.credit_balance || 0) + 1 }).eq('id', reservation.user_id);
      if (updateError) {
        await db.from('reservations').update({ status: reservation.status }).eq('id', reservationId);
        throw updateError;
      }
      const { error: txError } = await db.from('credit_transactions').insert({ user_id: reservation.user_id, amount: 1, description: 'Vrácení kreditu při stornu administrátorem', type: 'CANCELLATION' });
      if (txError) throw txError;
      return NextResponse.json({ success: true });
    }
    return NextResponse.json({ message: 'Neznámá akce.' }, { status: 400 });
  } catch (error) {
    console.error('Chyba při změně v přehledu rezervací:', error);
    return NextResponse.json({ message: 'Změnu se nepodařilo uložit.' }, { status: 500 });
  }
}
