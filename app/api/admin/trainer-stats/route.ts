import { NextResponse } from 'next/server';
import { getAuthenticatedUser, getSupabaseAdmin, getUserRole } from '@/lib/clothing-store';

type ReservationRow = { trainer_id: string; user_id: string | null; date: string; time: string; status: string };

type TrainerProfile = { id: string; first_name: string; last_name: string; role: string };

function localPragueDateTime(now: Date) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Prague', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(now);
  const get = (type: string) => parts.find((part) => part.type === type)?.value || '00';
  return { date: `${get('year')}-${get('month')}-${get('day')}`, time: `${get('hour')}:${get('minute')}` };
}

function reservationDateTime(row: ReservationRow) {
  const time = String(row.time || '00:00').match(/\d{1,2}:\d{2}/)?.[0] || '00:00';
  return `${row.date} ${time.padStart(5, '0')}`;
}

export async function GET(request: Request) {
  const user = await getAuthenticatedUser(request);
  if (!user) return NextResponse.json({ message: 'Pro zobrazení přehledu se přihlaste.' }, { status: 401 });

  const db = getSupabaseAdmin();
  try {
    if (await getUserRole(user.id) !== 'ADMIN') {
      return NextResponse.json({ message: 'Na tento přehled nemáte oprávnění.' }, { status: 403 });
    }

    const { data: trainers, error: trainerError } = await db.from('profiles')
      .select('id, first_name, last_name, role')
      .in('role', ['TRAINER', 'ADMIN'])
      .order('first_name');
    if (trainerError) throw trainerError;

    const trainerIds = (trainers || []).map((trainer: TrainerProfile) => trainer.id);
    if (!trainerIds.length) return NextResponse.json({ trainers: [] });

    const reservations: ReservationRow[] = [];
    for (let offset = 0; ; offset += 1000) {
      const { data, error } = await db.from('reservations')
        .select('trainer_id, user_id, date, time, status')
        .in('trainer_id', trainerIds)
        .range(offset, offset + 999);
      if (error) throw error;
      reservations.push(...(data || []) as ReservationRow[]);
      if (!data || data.length < 1000) break;
    }

    const { date: today, time: currentTime } = localPragueDateTime(new Date());
    const monthStart = `${today.slice(0, 7)}-01`;
    const lastMonthDate = new Date(`${monthStart}T12:00:00Z`);
    lastMonthDate.setUTCMonth(lastMonthDate.getUTCMonth() - 1);
    const lastMonthStart = `${lastMonthDate.getUTCFullYear()}-${String(lastMonthDate.getUTCMonth() + 1).padStart(2, '0')}-01`;

    const result = (trainers || []).map((trainer: TrainerProfile) => {
      const bookings = reservations.filter((row) => row.trainer_id === trainer.id && row.user_id && row.user_id !== trainer.id);
      const isPastOrNow = (row: ReservationRow) => reservationDateTime(row) <= `${today} ${currentTime}`;
      const completed = bookings.filter((row) => isPastOrNow(row) && ['COMPLETED', 'CONFIRMED'].includes(row.status));
      const planned = bookings.filter((row) => !isPastOrNow(row) && ['PENDING', 'CONFIRMED'].includes(row.status));
      return {
        id: trainer.id,
        name: `${trainer.first_name || ''} ${trainer.last_name || ''}`.trim() || 'Trenér bez jména',
        role: trainer.role,
        completedToNow: completed.length,
        planned: planned.length,
        thisMonth: completed.filter((row) => row.date >= monthStart && row.date <= today).length,
        lastMonth: completed.filter((row) => row.date >= lastMonthStart && row.date < monthStart).length,
      };
    });

    return NextResponse.json({ trainers: result });
  } catch (error) {
    console.error('Nepodařilo se načíst statistiky trenérů:', error);
    return NextResponse.json({ message: 'Statistiky trenérů se nepodařilo načíst.' }, { status: 500 });
  }
}
