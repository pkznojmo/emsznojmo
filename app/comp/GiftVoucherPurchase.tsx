'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Gift, Snowflake, X } from 'lucide-react';

const vouchers = [
  { count: 1, price: '790 Kč', note: 'Malá radost na vyzkoušení' },
  { count: 10, price: '6 990 Kč', note: 'Oblíbený dárek pro nový začátek', featured: true },
  { count: 20, price: '12 800 Kč', note: 'Velká dávka péče a energie' },
];

export default function GiftVoucherPurchase() {
  const [dialogOpen, setDialogOpen] = useState(false);

  useEffect(() => {
    if (!dialogOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setDialogOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [dialogOpen]);

  return (
    <>
      <section className="relative isolate overflow-hidden bg-[#062c36] px-6 py-20 text-white sm:py-24">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute -right-20 -top-32 h-80 w-80 rounded-full bg-[#00d5d7]/20 blur-3xl" />
          <div className="absolute -bottom-36 -left-20 h-80 w-80 rounded-full bg-[#087f79]/30 blur-3xl" />
          <Snowflake className="voucher-snowflake absolute left-[8%] top-8 text-white/50" size={22} />
          <Snowflake className="voucher-snowflake voucher-snowflake-delay absolute left-[36%] top-16 text-[#69f4ef]/60" size={16} />
          <Snowflake className="voucher-snowflake voucher-snowflake-slow absolute right-[17%] top-5 text-white/50" size={24} />
          <Snowflake className="voucher-snowflake voucher-snowflake-delay absolute bottom-12 right-[7%] text-[#69f4ef]/50" size={18} />
          <div className="absolute right-8 top-8 h-20 w-20 rotate-12 text-[#f4c85a] sm:right-[12%] sm:top-10" aria-hidden="true"><Gift className="h-full w-full stroke-[1.25]" /></div>
        </div>

        <div className="relative mx-auto max-w-7xl">
          <div className="mx-auto mb-12 max-w-3xl text-center">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#f4c85a]/40 bg-[#f4c85a]/10 px-4 py-2 text-xs font-bold uppercase tracking-[0.18em] text-[#ffe49b]"><Gift size={15} /> Dárek, který rozhýbe</span>
            <h2 className="mt-5 text-3xl font-black tracking-tight sm:text-5xl">Darujte EMS trénink <span className="text-[#69f4ef]">pod stromeček i jen tak</span></h2>
            <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-slate-200 sm:text-lg">Potěšte své blízké dárkovým poukazem na 1, 10 nebo 20 tréninků. Skvělý vánoční dárek, překvapení k narozeninám i milá motivace začít.</p>
          </div>

          <div className="grid gap-5 md:grid-cols-3">
            {vouchers.map((voucher) => (
              <article key={voucher.count} className={`relative flex flex-col rounded-3xl border p-6 shadow-xl backdrop-blur-sm transition-transform hover:-translate-y-1 sm:p-8 ${voucher.featured ? 'border-[#f4c85a]/80 bg-white text-slate-900 md:-translate-y-2' : 'border-white/15 bg-white/10 text-white'}`}>
                {voucher.featured && <span className="absolute -top-3 left-6 rounded-full bg-[#f4c85a] px-3 py-1 text-[10px] font-black uppercase tracking-widest text-[#263238]">Nejoblíbenější</span>}
                <div className={`flex h-12 w-12 items-center justify-center rounded-2xl ${voucher.featured ? 'bg-[#f4c85a]/20 text-[#9b6b00]' : 'bg-[#69f4ef]/15 text-[#69f4ef]'}`}><Gift size={23} /></div>
                <h3 className="mt-5 text-2xl font-black">{voucher.count} {voucher.count === 1 ? 'trénink' : 'tréninků'}</h3>
                <p className={`mt-1 text-sm ${voucher.featured ? 'text-slate-600' : 'text-slate-300'}`}>{voucher.note}</p>
                <p className={`mt-6 text-3xl font-black ${voucher.featured ? 'text-[#1E388C]' : 'text-[#69f4ef]'}`}>{voucher.price}</p>
                <button type="button" onClick={() => setDialogOpen(true)} className={`mt-6 inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-bold transition-colors ${voucher.featured ? 'bg-[#1E388C] text-white hover:bg-[#2986BF]' : 'bg-white text-[#123a43] hover:bg-[#d9fffc]'}`}>Koupit poukaz <ArrowRight size={16} /></button>
              </article>
            ))}
          </div>
          <p className="mt-7 text-center text-xs text-slate-300">Poukaz jednoduše koupíte online. Po zaplacení ho najdete ve svém účtu a můžete si ho stáhnout.</p>
        </div>
      </section>

      {dialogOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-slate-950/70 p-4 backdrop-blur-sm" onMouseDown={(event) => { if (event.target === event.currentTarget) setDialogOpen(false); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="voucher-dialog-title" className="relative my-auto w-full max-w-md rounded-3xl border border-white/50 bg-white p-7 text-center shadow-2xl sm:p-9">
            <button type="button" onClick={() => setDialogOpen(false)} aria-label="Zavřít okno" className="absolute right-4 top-4 rounded-full p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"><X size={20} /></button>
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#73C2BE]/15 text-[#1E388C]"><Gift size={27} /></div>
            <h2 id="voucher-dialog-title" className="mt-5 text-2xl font-black text-[#1E388C]">Ještě jeden krok k dárku</h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">Pro zakoupení poukazu se prosím přihlaste, nebo si vytvořte účet. Nákup pak pohodlně dokončíte online.</p>
            <div className="mt-7 grid gap-3">
              <Link href="/prihlaseni?next=%2Fdashboard%2Fpoukazy" className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1E388C] px-5 py-3.5 text-sm font-bold text-white transition hover:bg-[#2986BF]">Přihlásit se <ArrowRight size={16} /></Link>
              <Link href="/registrace?next=%2Fdashboard%2Fpoukazy" className="inline-flex items-center justify-center gap-2 rounded-xl border-2 border-[#1E388C]/15 px-5 py-3.5 text-sm font-bold text-[#1E388C] transition hover:bg-[#1E388C]/5">Registrovat se <ArrowRight size={16} /></Link>
              <button type="button" onClick={() => setDialogOpen(false)} className="mt-1 cursor-pointer px-5 py-2 text-sm font-semibold text-slate-500 transition hover:text-slate-800">Ne, děkuji</button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
