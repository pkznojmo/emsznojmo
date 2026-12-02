'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Download, Search, CalendarDays, UserRound, Users, Coins, X } from 'lucide-react';
import Sidebar from '@/app/comp/Sidebar';
import { supabase } from '@/lib/supabase';

type Profile = { id: string; first_name: string | null; last_name: string | null; email: string | null; role: string; credit_balance: number | null };
type Reservation = { id: string; user_id: string | null; trainer_id: string | null; trainer: string | null; date: string; time: string; status: string };
type Transaction = { id: string; user_id: string; amount: number; type: string | null; description: string | null; created_at: string };
type Mode = 'date' | 'trainer' | 'client';
const name = (p?: Profile) => p ? `${p.first_name || ''} ${p.last_name || ''}`.trim() || p.email || 'Bez jména' : '';
const customerName = (p?: Profile) => name(p) || 'Neznámý klient';
const statusLabel = (status: string) => ({ CONFIRMED: 'Potvrzená', PENDING: 'Čeká na potvrzení', CANCELLED: 'Zrušená', COMPLETED: 'Dokončená' }[status] || status);

export default function ReservationsOverviewPage() {
  const router = useRouter();
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [mode, setMode] = useState<Mode>('date');
  const [selectedId, setSelectedId] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [creditAmount, setCreditAmount] = useState('');
  const [creditNote, setCreditNote] = useState('');

  const loadData = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { router.push('/prihlaseni'); return; }
    const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).single();
    if (profile?.role !== 'ADMIN') { router.push('/dashboard'); return; }
    const { data: { session } } = await supabase.auth.getSession();
    const response = await fetch('/api/admin/reservations-overview', { headers: { Authorization: `Bearer ${session?.access_token || ''}` } });
    const result = await response.json();
    if (!response.ok) throw new Error(result.message || 'Přehled se nepodařilo načíst.');
    setProfiles(result.profiles || []); setReservations(result.reservations || []); setTransactions(result.transactions || []);
  };

  useEffect(() => { loadData().catch((error) => setMessage(error.message)).finally(() => setLoading(false)); }, []);

  const trainers = useMemo(() => profiles.filter((p) => ['TRAINER', 'ADMIN'].includes(p.role)), [profiles]);
  const clients = useMemo(() => profiles.filter((p) => !['TRAINER', 'ADMIN'].includes(p.role)), [profiles]);
  const rows = useMemo(() => {
    const query = search.trim().toLocaleLowerCase('cs');
    return reservations.filter((r) => {
      if (mode === 'trainer' && selectedId && r.trainer_id !== selectedId) return false;
      if (mode === 'client' && selectedId && r.user_id !== selectedId) return false;
      if (!query) return true;
      const client = customerName(profiles.find((p) => p.id === r.user_id));
      const trainer = name(profiles.find((p) => p.id === r.trainer_id)) || r.trainer || '—';
      return `${client} ${trainer} ${r.date} ${r.time} ${r.status}`.toLocaleLowerCase('cs').includes(query);
    });
  }, [reservations, profiles, mode, selectedId, search]);
  const selectedClient = profiles.find((p) => p.id === selectedId);
  const clientTransactions = transactions.filter((t) => t.user_id === selectedId);

  const request = async (body: object) => {
    const { data: { session } } = await supabase.auth.getSession();
    const response = await fetch('/api/admin/reservations-overview', { method: 'PATCH', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token || ''}` }, body: JSON.stringify(body) });
    const result = await response.json();
    if (!response.ok) throw new Error(result.message || 'Změnu se nepodařilo uložit.');
    return result;
  };

  const addCredits = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedClient) return;
    setSaving(true); setMessage('');
    try {
      const amount = Number(creditAmount);
      const result = await request({ action: 'credits', userId: selectedClient.id, amount, description: creditNote || 'Ruční úprava administrátorem' });
      setProfiles((prev) => prev.map((p) => p.id === selectedClient.id ? { ...p, credit_balance: result.balance } : p));
      setCreditAmount(''); setCreditNote(''); await loadData(); setMessage('Kredity byly upraveny.');
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Chyba při úpravě kreditů.'); }
    finally { setSaving(false); }
  };

  const cancelReservation = async (reservation: Reservation) => {
    if (!confirm(`Zrušit rezervaci ${reservation.date} v ${reservation.time} a vrátit klientovi 1 kredit?`)) return;
    setSaving(true); setMessage('');
    try { await request({ action: 'cancel', reservationId: reservation.id }); await loadData(); setMessage('Rezervace byla zrušena a kredit vrácen.'); }
    catch (error) { setMessage(error instanceof Error ? error.message : 'Rezervaci se nepodařilo zrušit.'); }
    finally { setSaving(false); }
  };

  const exportCsv = () => {
    const quote = (value: unknown) => `"${String(value ?? '').replaceAll('"', '""')}"`;
    const data = mode === 'client' && selectedId
      ? [
          ['Typ', 'Datum', 'Čas / detail', 'Klient', 'Trenér / částka', 'Stav'],
          ...rows.map((r) => ['Lekce', r.date, r.time, customerName(profiles.find((p) => p.id === r.user_id)), name(profiles.find((p) => p.id === r.trainer_id)) || r.trainer || '—', statusLabel(r.status)]),
          ...clientTransactions.map((t) => ['Kredit', new Date(t.created_at).toLocaleDateString('cs-CZ'), new Date(t.created_at).toLocaleTimeString('cs-CZ', { hour: '2-digit', minute: '2-digit' }), t.description || t.type || 'Pohyb kreditu', `${t.amount > 0 ? '+' : ''}${t.amount}`, t.type || '']),
        ]
      : [['Datum', 'Čas', 'Klient', 'Trenér', 'Stav'], ...rows.map((r) => [r.date, r.time, customerName(profiles.find((p) => p.id === r.user_id)), name(profiles.find((p) => p.id === r.trainer_id)) || r.trainer || '—', statusLabel(r.status)])];
    const csv = `\uFEFF${data.map((row) => row.map(quote).join(';')).join('\r\n')}`;
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a'); link.href = url; link.download = `rezervace-${mode}-${new Date().toISOString().slice(0, 10)}.csv`; link.click(); URL.revokeObjectURL(url);
  };

  if (loading) return <div className="min-h-screen flex items-center justify-center bg-slate-50"><span className="w-8 h-8 rounded-full border-4 border-emerald-600 border-t-transparent animate-spin" /></div>;

  return <div className="min-h-screen bg-slate-50 flex flex-col md:flex-row text-slate-900">
    <Sidebar onLogout={() => supabase.auth.signOut().then(() => router.push('/prihlaseni'))} />
    <main className="flex-1 w-full max-w-[1500px] mx-auto p-5 md:p-9">
      <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 mb-8">
        <div><p className="text-xs font-bold tracking-[.18em] text-emerald-700 uppercase mb-2">Administrace</p><h1 className="text-3xl md:text-4xl font-black tracking-tight">Přehled rezervací</h1><p className="mt-2 text-slate-500">Lekce, klienti, trenéři a pohyby kreditů na jednom místě.</p></div>
        <button onClick={exportCsv} className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-3 text-sm font-bold text-white hover:bg-slate-700"><Download size={17} /> Exportovat do Excelu</button>
      </header>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6">
        {([{ id: 'date', label: 'Podle data', icon: CalendarDays }, { id: 'trainer', label: 'Podle trenéra', icon: Users }, { id: 'client', label: 'Podle klienta', icon: UserRound }] as const).map(({ id, label, icon: Icon }) => <button key={id} onClick={() => { setMode(id); setSelectedId(''); }} className={`flex items-center gap-3 rounded-2xl border p-4 text-left font-bold transition ${mode === id ? 'border-emerald-600 bg-emerald-50 text-emerald-900 shadow-sm' : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'}`}><span className="rounded-xl bg-white p-2"><Icon size={19} /></span>{label}</button>)}
      </div>
      <section className="rounded-2xl border border-slate-200 bg-white p-4 md:p-5 shadow-sm mb-5">
        <div className="flex flex-col md:flex-row gap-3">
          {mode !== 'date' && <select value={selectedId} onChange={(e) => setSelectedId(e.target.value)} className="rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-emerald-500"><option value="">Vyberte {mode === 'trainer' ? 'trenéra' : 'klienta'}</option>{(mode === 'trainer' ? trainers : clients).map((p) => <option key={p.id} value={p.id}>{name(p)}</option>)}</select>}
          <label className="flex flex-1 items-center gap-2 rounded-xl border border-slate-200 px-4"><Search size={17} className="text-slate-400" /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Hledat jméno, datum nebo stav…" className="w-full py-3 text-sm outline-none" /></label>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500"><span>Zobrazeno <strong className="text-slate-800">{rows.length}</strong> lekcí · řazeno od nejstarší</span>{mode === 'client' && selectedClient && <span className="rounded-full bg-emerald-50 px-3 py-1.5 font-bold text-emerald-800">{name(selectedClient)} · {selectedClient.credit_balance || 0} kreditů</span>}</div>
      </section>
      {message && <div className="mb-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">{message}</div>}
      {mode === 'client' && selectedClient && <section className="mb-5 grid gap-5 lg:grid-cols-[1fr_1.2fr]">
        <form onSubmit={addCredits} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex items-center gap-2 font-bold"><Coins size={18} className="text-emerald-600" />Ruční úprava kreditů</div><p className="mt-1 text-xs text-slate-500">Kladné číslo kredity přidá, záporné odebere.</p><div className="mt-4 flex flex-wrap gap-2"><input required type="number" step="1" value={creditAmount} onChange={(e) => setCreditAmount(e.target.value)} placeholder="např. 5 nebo -1" className="min-w-32 flex-1 rounded-xl border border-slate-200 px-3 py-2.5 text-sm" /><input value={creditNote} onChange={(e) => setCreditNote(e.target.value)} placeholder="Poznámka (volitelné)" className="min-w-40 flex-[2] rounded-xl border border-slate-200 px-3 py-2.5 text-sm" /><button disabled={saving} className="rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50">Uložit</button></div></form>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><h2 className="font-bold">Nákupy a pohyby kreditů</h2><div className="mt-3 max-h-40 space-y-2 overflow-auto">{clientTransactions.length ? clientTransactions.map((t) => <div key={t.id} className="flex justify-between gap-3 border-b border-slate-100 pb-2 text-sm"><span><span className="font-semibold">{t.description || t.type || 'Pohyb kreditu'}</span><span className="block text-xs text-slate-400">{new Date(t.created_at).toLocaleString('cs-CZ')}</span></span><strong className={t.amount > 0 ? 'text-emerald-700' : 'text-slate-700'}>{t.amount > 0 ? '+' : ''}{t.amount}</strong></div>) : <p className="text-sm text-slate-400">Zatím bez pohybů kreditů.</p>}</div></div>
      </section>}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"><div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm"><thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500"><tr><th className="px-5 py-4">Datum</th><th className="px-5 py-4">Čas</th><th className="px-5 py-4">Klient</th><th className="px-5 py-4">Trenér</th><th className="px-5 py-4">Stav</th><th className="px-5 py-4 text-right">Akce</th></tr></thead><tbody className="divide-y divide-slate-100">{rows.map((r) => <tr key={r.id} className="hover:bg-slate-50/80"><td className="whitespace-nowrap px-5 py-4 font-semibold">{new Date(`${r.date}T12:00:00`).toLocaleDateString('cs-CZ')}</td><td className="px-5 py-4">{r.time}</td><td className="px-5 py-4">{customerName(profiles.find((p) => p.id === r.user_id))}</td><td className="px-5 py-4">{name(profiles.find((p) => p.id === r.trainer_id)) || r.trainer || '—'}</td><td className="px-5 py-4"><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${r.status === 'CANCELLED' ? 'bg-rose-50 text-rose-700' : r.status === 'COMPLETED' ? 'bg-slate-100 text-slate-600' : 'bg-emerald-50 text-emerald-700'}`}>{statusLabel(r.status)}</span></td><td className="px-5 py-4 text-right">{r.status !== 'CANCELLED' && r.user_id && <button title="Zrušit a vrátit kredit" disabled={saving} onClick={() => cancelReservation(r)} className="inline-flex items-center gap-1 rounded-lg px-2.5 py-2 text-xs font-bold text-rose-600 hover:bg-rose-50 disabled:opacity-50"><X size={15} />Stornovat</button>}</td></tr>)}{rows.length === 0 && <tr><td colSpan={6} className="px-5 py-14 text-center text-slate-400">{mode !== 'date' && !selectedId ? `Vyberte ${mode === 'trainer' ? 'trenéra' : 'klienta'} pro zobrazení přehledu.` : 'Žádné lekce neodpovídají výběru.'}</td></tr>}</tbody></table></div></section>
      <p className="mt-3 text-xs text-slate-400">Zrušení administrátorem změní stav rezervace na zrušenou a vrátí klientovi 1 kredit. Historie kreditů zůstává zachována.</p>
    </main>
  </div>;
}
