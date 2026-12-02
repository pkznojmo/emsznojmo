'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import { Gift, Download, Mail, CheckCircle2, AlertCircle, TicketCheck } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import Sidebar from '@/app/comp/Sidebar';
import { supabase } from '@/lib/supabase';

type Voucher = { id: string; code: string; credits: number; amount_czk: number; purchased_at: string; expires_at: string; redeemed_at: string | null; redeemed_by: string | null; sent_to_email: string | null };
const PACKAGES = [{ id: 'gift-1', credits: 1, price: 790 }, { id: 'gift-10', credits: 10, price: 6990 }, { id: 'gift-20', credits: 20, price: 12800 }];

function GiftVouchersContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [vouchers, setVouchers] = useState<Voucher[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [sendingId, setSendingId] = useState('');
  const [email, setEmail] = useState<Record<string, string>>({});
  const [paymentBusy, setPaymentBusy] = useState(false);

  const accessToken = useCallback(async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) { router.push('/prihlaseni'); throw new Error('Přihlaste se prosím.'); }
    return session.access_token;
  }, [router]);
  const loadVouchers = useCallback(async () => {
    try {
      const token = await accessToken();
      const response = await fetch('/api/gift-vouchers', { headers: { Authorization: `Bearer ${token}` } });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message);
      setVouchers(data.vouchers || []);
    } catch (e) { setError(e instanceof Error ? e.message : 'Poukazy se nepodařilo načíst.'); }
    finally { setLoading(false); }
  }, [accessToken]);
  useEffect(() => { void loadVouchers(); }, [loadVouchers]);
  useEffect(() => {
    const paymentId = searchParams.get('id');
    if (!paymentId) return;
    void (async () => {
      try {
        const token = await accessToken();
        const response = await fetch(`/api/payments/gopay/status?id=${encodeURIComponent(paymentId)}`, { headers: { Authorization: `Bearer ${token}` } });
        const data = await response.json();
        if (!response.ok) throw new Error(data.message);
        if (data.state === 'PAID') { setMessage('Platba proběhla. Dárkový poukaz je připravený níže a jeho kód jsme poslali e-mailem.'); await loadVouchers(); }
        else setMessage(`Platba zatím není dokončená (stav: ${data.state}). Po dokončení zde poukaz najdete.`);
      } catch (e) { setError(e instanceof Error ? e.message : 'Stav platby se nepodařilo ověřit.'); }
    })();
  }, [searchParams, accessToken, loadVouchers]);

  const buy = async (packageId: string) => {
    setPaymentBusy(true); setError(''); setMessage('');
    try {
      const token = await accessToken();
      const response = await fetch('/api/payments/gopay', { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ productType: 'gift_voucher', packageId }) });
      const data = await response.json();
      if (!response.ok || !data.gw_url) throw new Error(data.message || 'Platbu se nepodařilo připravit.');
      window.location.assign(data.gw_url);
    } catch (e) { setError(e instanceof Error ? e.message : 'Platbu se nepodařilo připravit.'); setPaymentBusy(false); }
  };
  const redeem = async () => {
    setBusy(true); setError(''); setMessage('');
    try {
      const token = await accessToken();
      const response = await fetch('/api/gift-vouchers', { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ code }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message);
      setMessage(`Poukaz uplatněn. Na účet jsme připsali ${data.voucher.credits} ${data.voucher.credits === 1 ? 'lekci' : 'lekcí'}.`); setCode(''); await loadVouchers();
    } catch (e) { setError(e instanceof Error ? e.message : 'Kód se nepodařilo uplatnit.'); }
    finally { setBusy(false); }
  };
  const send = async (voucherId: string) => {
    setSendingId(voucherId); setError(''); setMessage('');
    try {
      const token = await accessToken();
      const response = await fetch('/api/gift-vouchers/send', { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ voucherId, email: email[voucherId] }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message);
      setMessage('Poukaz jsme poslali na zadaný e-mail.'); await loadVouchers();
    } catch (e) { setError(e instanceof Error ? e.message : 'E-mail se nepodařilo odeslat.'); }
    finally { setSendingId(''); }
  };
  const download = (voucher: Voucher) => {
    setError('');
    void (async () => {
      try {
        const image = new Image();
        image.src = '/gift-voucher-template.png';
        await image.decode();

        const canvas = document.createElement('canvas');
        canvas.width = 1440;
        canvas.height = 720;
        const context = canvas.getContext('2d');
        if (!context) throw new Error('Poukaz se nepodařilo připravit.');
        context.drawImage(image, 0, 0, canvas.width, canvas.height);

        const fields = [
          { x: 231, width: 125, value: String(voucher.credits), font: 'bold 25px Arial' },
          { x: 523, width: 146, value: new Date(voucher.expires_at).toLocaleDateString('cs-CZ'), font: 'bold 21px Arial' },
          { x: 853, width: 185, value: voucher.code, font: 'bold 16px Arial' },
        ];
        for (const field of fields) {
          context.fillStyle = '#101820';
          context.font = field.font;
          context.textBaseline = 'alphabetic';
          context.fillText(field.value, field.x + 7, 556, field.width - 12);
        }

        const dataUrl = canvas.toDataURL('image/jpeg', 0.96);
        const jpegBytes = Uint8Array.from(atob(dataUrl.split(',')[1]), (char) => char.charCodeAt(0));
        const encoder = new TextEncoder();
        const ascii = (value: string) => encoder.encode(value);
        const pieces: Uint8Array[] = [];
        const offsets: number[] = [0];
        let length = 0;
        const append = (piece: Uint8Array) => { pieces.push(piece); length += piece.length; };
        append(ascii('%PDF-1.4\n'));
        const objects = [
          '<< /Type /Catalog /Pages 2 0 R >>',
          '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
          '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 842 595] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>',
          null,
          '<< /Length 32 >>\nstream\nq 842 0 0 421 0 87 cm /Im0 Do Q\nendstream',
        ];
        objects.forEach((object, index) => {
          offsets.push(length);
          append(ascii(`${index + 1} 0 obj\n`));
          if (index === 3) {
            append(ascii(`<< /Type /XObject /Subtype /Image /Width 1440 /Height 720 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`));
            append(jpegBytes);
            append(ascii('\nendstream'));
          } else {
            append(ascii(object || ''));
          }
          append(ascii('\nendobj\n'));
        });
        const xrefOffset = length;
        append(ascii(`xref\n0 ${offsets.length}\n0000000000 65535 f \n${offsets.slice(1).map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`));
        const pdfBuffer = new ArrayBuffer(length);
        const pdfBytes = new Uint8Array(pdfBuffer);
        let offset = 0;
        pieces.forEach((piece) => { pdfBytes.set(piece, offset); offset += piece.length; });
        const url = URL.createObjectURL(new Blob([pdfBuffer], { type: 'application/pdf' }));
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = `ems-poukaz-${voucher.code}.pdf`;
        anchor.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      } catch (downloadError) {
        console.error('PDF poukazu se nepodařilo vytvořit:', downloadError);
        setError('PDF poukazu se nepodařilo stáhnout. Zkuste to prosím znovu.');
      }
    })();
  };
  const handleLogout = async () => { await supabase.auth.signOut(); router.push('/prihlaseni'); };

  return <div className="min-h-screen bg-slate-50 flex flex-col md:flex-row"><Sidebar onLogout={handleLogout} /><main className="mx-auto w-full max-w-5xl space-y-8 p-4 pb-24 md:p-10">
    <header className="rounded-3xl bg-gradient-to-br from-slate-950 via-slate-900 to-teal-900 p-7 text-white shadow-xl"><div className="flex items-center gap-3 text-teal-300"><Gift /><span className="text-xs font-bold tracking-widest">EMS ZNOJMO · DÁRKOVÉ POUKAZY</span></div><h1 className="mt-3 text-3xl font-black">Darujte lekci EMS</h1><p className="mt-2 max-w-2xl text-sm text-slate-300">Po zaplacení dostanete jedinečný kód s platností 3 měsíců. Poukaz lze uplatnit pouze po přihlášení.</p></header>
    {message && <div className="flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900"><CheckCircle2 size={20}/>{message}</div>}{error && <div className="flex items-center gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900"><AlertCircle size={20}/>{error}</div>}
    <section className="grid gap-4 md:grid-cols-3">{PACKAGES.map((pkg) => <article key={pkg.id} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"><div className="text-sm font-bold uppercase tracking-wide text-teal-700">Dárkový poukaz</div><h2 className="mt-2 text-2xl font-black">{pkg.credits} {pkg.credits === 1 ? 'lekce' : 'lekcí'}</h2><p className="mt-3 text-3xl font-black">{pkg.price.toLocaleString('cs-CZ')} Kč</p><p className="mt-1 text-sm text-slate-500">Platnost 3 měsíce od nákupu</p><button disabled={paymentBusy} onClick={() => void buy(pkg.id)} className="mt-5 w-full rounded-xl bg-teal-700 px-4 py-3 font-bold text-white hover:bg-teal-800 disabled:opacity-50">{paymentBusy ? 'Připravuji platbu…' : 'Koupit poukaz'}</button></article>)}</section>
    <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm"><h2 className="flex items-center gap-2 text-xl font-black"><TicketCheck className="text-teal-700"/>Uplatnit kód</h2><p className="mt-1 text-sm text-slate-600">Zadejte kód poukazu. Lekce se připíšou na účet právě přihlášeného uživatele.</p><div className="mt-4 flex flex-col gap-3 sm:flex-row"><input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="EMS-XXXXXXXXXX" className="min-w-0 flex-1 rounded-xl border border-slate-300 px-4 py-3 font-mono uppercase tracking-wider"/><button disabled={busy || !code.trim()} onClick={() => void redeem()} className="rounded-xl bg-slate-900 px-6 py-3 font-bold text-white disabled:opacity-50">{busy ? 'Ověřuji…' : 'Uplatnit poukaz'}</button></div></section>
    <section className="space-y-4"><h2 className="text-xl font-black text-slate-900">Moje zakoupené poukazy</h2>{loading ? <p className="text-sm text-slate-500">Načítám poukazy…</p> : vouchers.length === 0 ? <p className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">Zatím nemáte žádné zakoupené poukazy.</p> : vouchers.map((voucher) => { const expired = new Date(voucher.expires_at) <= new Date(); const status = voucher.redeemed_at ? 'Uplatněný' : expired ? 'Prošlý' : 'Platný'; return <article key={voucher.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex flex-wrap items-start justify-between gap-3"><div><div className="text-xs font-bold uppercase tracking-wider text-teal-700">{voucher.credits} {voucher.credits === 1 ? 'lekce' : 'lekcí'} · {status}</div><div className="mt-2 font-mono text-xl font-black tracking-widest text-slate-900">{voucher.code}</div><p className="mt-1 text-xs text-slate-500">Zakoupeno {new Date(voucher.purchased_at).toLocaleDateString('cs-CZ')} · platí do {new Date(voucher.expires_at).toLocaleDateString('cs-CZ')}</p></div><button disabled={status !== 'Platný'} onClick={() => download(voucher)} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-700 disabled:opacity-40"><Download size={16}/>Stáhnout PDF</button></div>{status === 'Platný' && <div className="mt-4 flex flex-col gap-2 border-t border-slate-100 pt-4 sm:flex-row"><input type="email" value={email[voucher.id] || ''} onChange={(e) => setEmail((v) => ({ ...v, [voucher.id]: e.target.value }))} placeholder="E-mail obdarovaného" className="min-w-0 flex-1 rounded-xl border border-slate-300 px-3 py-2.5 text-sm"/><button disabled={sendingId === voucher.id || !email[voucher.id]} onClick={() => void send(voucher.id)} className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50"><Mail size={16}/>{sendingId === voucher.id ? 'Odesílám…' : 'Poslat e-mailem'}</button></div>}</article>; })}</section>
  </main></div>;
}

export default function GiftVouchersPage() {
  return <Suspense fallback={<div className="min-h-screen bg-slate-50 p-8 text-slate-500">Načítám dárkové poukazy…</div>}><GiftVouchersContent /></Suspense>;
}
