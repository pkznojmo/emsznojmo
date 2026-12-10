import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { sendReservationEmails } from '@/lib/emails';
import { intervalsOverlap, isRangeCovered, normalizeDate, timeToMinutes } from '@/lib/availability';

export async function POST(request: Request) {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (!supabaseUrl || !supabaseServiceKey) {
      return NextResponse.json({ error: 'Chybí Supabase konfigurace na serveru.' }, { status: 500 });
    }

    const supabase = createClient(supabaseUrl, supabaseServiceKey);
    const bearerToken = request.headers.get('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1];
    if (!bearerToken) return NextResponse.json({ error: 'Přihlaste se pro vytvoření rezervace.' }, { status: 401 });
    const { data: authData, error: authError } = await supabase.auth.getUser(bearerToken);
    if (authError || !authData.user) return NextResponse.json({ error: 'Přihlášení vypršelo. Znovu se přihlaste.' }, { status: 401 });
    const body = await request.json();

    const {
      user_id,
      trainer_id,
      date,          // Formát: "YYYY-MM-DD"
      time,          // Formát: "14:00" nebo "14:00 - 14:45"
      trainerName,   // Jméno trenéra
      customerName,  
      customerEmail, 
      serviceName,   
    } = body;

    // 1. Validace základních polí
    if (!user_id || !date || !time || !customerEmail) {
      return NextResponse.json({ error: 'Vyplňte prosím všechna povinná pole.' }, { status: 400 });
    }
    if (user_id !== authData.user.id) return NextResponse.json({ error: 'Rezervaci lze vytvořit pouze pro přihlášený účet.' }, { status: 403 });

    // 2. KONTROLA A ODEČTENÍ KREDITU UŽIVAETLE
    const { data: userProfile, error: profileError } = await supabase
      .from('profiles')
      .select('credit_balance, membership_status')
      .eq('id', user_id)
      .single();

    if (profileError || !userProfile) {
      return NextResponse.json({ error: 'Uživatel nenalezen.' }, { status: 400 });
    }
    if (userProfile.membership_status !== 'VERIFIED') {
      return NextResponse.json({ error: 'Rezervace EMS jsou dostupné pouze ověřeným členům Plaveckého klubu Znojmo. Podejte žádost v uživatelském účtu a vyčkejte na její vyřízení.' }, { status: 403 });
    }
    const { data: clubMembership, error: membershipError } = await supabase.from('club_memberships')
      .select('status').eq('user_id', user_id).maybeSingle();
    if (membershipError || clubMembership?.status !== 'active') {
      return NextResponse.json({ error: 'Členství v Plaveckém klubu Znojmo není aktivní. Kontaktujte prosím klub.' }, { status: 403 });
    }

    if ((userProfile.credit_balance || 0) < 1) {
      return NextResponse.json({ 
        error: 'Nemáte dostatek kreditů pro vytvoření rezervace. Prosím zakupte si kredity.' 
      }, { status: 400 });
    }

    // 3. Výpočet startovního a koncového času
    const cleanTime = time.split('-')[0].trim();
    const slotStartMin = timeToMinutes(cleanTime);

    let slotEndMin = slotStartMin + 45;
    if (time.includes('-')) {
      const endTimeStr = time.split('-')[1].trim();
      slotEndMin = timeToMinutes(endTimeStr);
    }

    // 4. URČENÍ CÍLOVÝCH E-MAILŮ TRENÉRŮ
    let finalTrainerEmails: string[] = [];
    let assignedTrainerId: string | null = trainer_id || null;
    let assignedTrainerName = trainerName || 'Jakýkoliv trenér';

    {
      const [yr, mo, dy] = date.split('-').map(Number);
      const dayOfWeek = new Date(yr, mo - 1, dy).getDay();

      const [trainersRes, availRes, excRes, resRes] = await Promise.all([
        supabase
          .from('profiles')
          .select('id, first_name, last_name, email')
          .in('role', ['TRAINER', 'ADMIN']),
        supabase.from('trainer_availability').select('*'),
        supabase.from('trainer_exceptions').select('*'),
        supabase.from('reservations').select('trainer_id, date, time').eq('date', date).in('status', ['CONFIRMED', 'PENDING'])
      ]);

      const allTrainers = trainersRes.data || [];
      const availabilities = availRes.data || [];
      const exceptions = excRes.data || [];
      const existingReservations = resRes.data || [];

      const availableTrainers = allTrainers.filter(t => {
        const regularIntervals = availabilities
          .filter(a => a.trainer_id === t.id && a.day_of_week === dayOfWeek)
          .map(a => ({ start: timeToMinutes(a.start_time), end: timeToMinutes(a.end_time) }));
        const extraIntervals = exceptions
          .filter(e => e.trainer_id === t.id && e.date === date && e.type === 'AVAILABLE')
          .map(e => ({ start: timeToMinutes(e.start_time), end: timeToMinutes(e.end_time) }));

        const hasAvailability = isRangeCovered(slotStartMin, slotEndMin, regularIntervals);
        const hasExtra = isRangeCovered(slotStartMin, slotEndMin, extraIntervals);

        const isUnavailable = exceptions.some(e => 
          e.trainer_id === t.id && 
          e.date === date && 
          e.type === 'UNAVAILABLE' && 
          intervalsOverlap(slotStartMin, slotEndMin, timeToMinutes(e.start_time), timeToMinutes(e.end_time))
        );

        if ((!hasAvailability && !hasExtra) || isUnavailable) return false;

        const isBusy = existingReservations.some(r => {
          if (r.trainer_id !== t.id) return false;
          let rStartMin = 0;
          let rEndMin = 0;
          if (r.time.includes('-')) {
            const [s, e] = r.time.split('-');
            rStartMin = timeToMinutes(s.trim());
            rEndMin = timeToMinutes(e.trim());
          } else {
            rStartMin = timeToMinutes(r.time.trim());
            rEndMin = rStartMin + 30;
          }
          return intervalsOverlap(slotStartMin, slotEndMin, rStartMin, rEndMin);
        });

        return !isBusy;
      });

      const eligibleTrainers = trainer_id
        ? availableTrainers.filter((trainer) => trainer.id === trainer_id)
        : availableTrainers;

      if (eligibleTrainers.length === 0) {
        return NextResponse.json({ error: 'Pro tento čas není vybraný trenér k dispozici.' }, { status: 400 });
      }

      finalTrainerEmails = eligibleTrainers
        .map(t => t.email)
        .filter((e): e is string => Boolean(e));

      if (!trainer_id && eligibleTrainers.length === 1) {
        assignedTrainerId = eligibleTrainers[0].id;
        assignedTrainerName = `${eligibleTrainers[0].first_name} ${eligibleTrainers[0].last_name}`.trim();
      }
    }

    if (finalTrainerEmails.length === 0) {
      return NextResponse.json({ error: 'Nenalezen žádný e-mail trenéra pro odeslání notifikace.' }, { status: 400 });
    }

    // 5. STRŽENÍ KREDITU UŽIVATELI
    const { error: updateError } = await supabase
      .from('profiles')
      .update({ credit_balance: userProfile.credit_balance - 1 })
      .eq('id', user_id);

    if (updateError) {
      return NextResponse.json({ error: 'Chyba při strhávání kreditů.' }, { status: 500 });
    }

    // Záznam do historie kreditů (pokud tabulka existuje)
    const { data: creditTransaction, error: transactionError } = await supabase.from('credit_transactions').insert({
      user_id: user_id,
      amount: -1,
      type: 'RESERVATION',
      description: `Rezervace tréninku (${date} v ${cleanTime})`,
    }).select('id').maybeSingle();

    if (transactionError) {
      console.error('Chyba při zápisu stržení kreditu do historie:', transactionError);
      const { error: rollbackError } = await supabase
        .from('profiles')
        .update({ credit_balance: userProfile.credit_balance })
        .eq('id', user_id);
      if (rollbackError) console.error('Chyba při vrácení kreditu po selhání historie:', rollbackError);
      return NextResponse.json({ error: 'Nepodařilo se uložit pohyb kreditu. Rezervaci se nepodařilo vytvořit.' }, { status: 500 });
    }

    // 6. ZÁPIS REZERVACE DO DATABÁZE
    const { data: reservation, error: dbError } = await supabase
      .from('reservations')
      .insert([
        {
          user_id: user_id,
          trainer_id: assignedTrainerId,
          date: date,
          time: time,
          trainer: assignedTrainerName,
          status: 'CONFIRMED',
        },
      ])
      .select()
      .single();

    if (dbError) {
      console.error('DB Error při rezervaci:', dbError);
      // Vracení kreditu v případě selhání uložení
      await supabase
        .from('profiles')
        .update({ credit_balance: userProfile.credit_balance })
        .eq('id', user_id);

      if (!transactionError) {
        await supabase
          .from('credit_transactions')
          .delete()
          .eq('id', creditTransaction?.id);
      }

      return NextResponse.json({ error: 'Chyba při ukládání rezervace do databáze.' }, { status: 500 });
    }

    // 7. VÝPOČET ČASŮ PRO KALENDÁŘ A ODESLÁNÍ E-MAILŮ
    const startTime = new Date(`${date}T${cleanTime}:00`);
    let endTime = new Date(startTime.getTime() + 45 * 60 * 1000);

    if (time.includes('-')) {
      const endTimeStr = time.split('-')[1].trim();
      const parsedEndTime = new Date(`${date}T${endTimeStr}:00`);
      if (!isNaN(parsedEndTime.getTime())) {
        endTime = parsedEndTime;
      }
    }

    await sendReservationEmails({
      customerEmail,
      customerName: customerName || 'Klient',
      trainerEmails: finalTrainerEmails,
      trainerName: trainerName || 'Jakýkoliv trenér',
      startTime,
      endTime,
      serviceName: serviceName || 'EMS Trénink',
    });

    return NextResponse.json({
      success: true,
      reservation,
      message: 'Rezervace úspěšně vytvořena, kredit stržen a e-maily odeslány.',
    });

  } catch (error: unknown) {
    console.error('Server Error:', error);
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Interní chyba serveru.' }, { status: 500 });
  }
}
