'use client';

import React, { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';

function getRequestedDestination() {
  const requestedNext = new URLSearchParams(window.location.search).get('next');
  return requestedNext?.startsWith('/') && !requestedNext.startsWith('//') ? requestedNext : '/dashboard';
}

async function getPostLoginDestination(userId: string) {
  const { data: profile } = await supabase.from('profiles').select('role, membership_status').eq('id', userId).maybeSingle();
  const role = String(profile?.role || '').toUpperCase();
  if (profile && !['ADMIN', 'TRAINER'].includes(role) && profile.membership_status !== 'VERIFIED') return '/dashboard';
  return getRequestedDestination();
}

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);

  // Kontrola, zda je uživatel již přihlášen
  useEffect(() => {
    const checkUser = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (session) {
        window.location.href = await getPostLoginDestination(session.user.id);
      } else {
        setCheckingAuth(false);
      }
    };

    checkUser();

    // Posluchač změn stavu autentizace
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) {
        void getPostLoginDestination(session.user.id).then((destination) => { window.location.href = destination; });
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  // Přihlášení uživatele
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();

    setError('');
    setSuccess('');
    setLoading(true);

    try {
      const { data: authData, error: authError } =
        await supabase.auth.signInWithPassword({
          email,
          password,
        });

      if (authError) {
        if (
          authError.message.includes('Invalid login credentials')
        ) {
          throw new Error('Nesprávný e-mail nebo heslo.');
        }

        if (
          authError.message.includes('Email not confirmed')
        ) {
          throw new Error(
            'Tvůj e-mail ještě nebyl ověřen. Klikni na odkaz, který jsme ti poslali.'
          );
        }

        throw new Error(authError.message);
      }

      // Tvrdé přesměrování zajistí načtení nové relace pro Next.js
      window.location.href = await getPostLoginDestination(authData.user.id);
    } catch (err: any) {
      setError(err.message);
      setLoading(false);
    }
  };

  // Odeslání žádosti o reset hesla
  const handleForgotPassword = async () => {
    setError('');
    setSuccess('');

    if (!email) {
      setError(
        'Nejdříve vyplň svůj e-mail nahoru do pole.'
      );
      return;
    }

    setResetLoading(true);

    try {
      const { error: resetError } =
        await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/auth/callback?next=/obnova-hesla`,
        });

      if (resetError) {
        throw new Error(resetError.message);
      }

      setSuccess(
        'E-mail s odkazem pro obnovu hesla byl úspěšně odeslán! Zkontroluj si schránku.'
      );
    } catch (err: any) {
      setError(
        'Chyba při odesílání e-mailu: ' + err.message
      );
    } finally {
      setResetLoading(false);
    }
  };

  // Načítací obrazovka při kontrole existující relace
  if (checkingAuth) {
    return (
      <div className="min-h-screen bg-gray-50 text-gray-900 flex items-center justify-center p-6">
        <div className="flex items-center gap-3 text-emerald-600 font-semibold">
          <svg
            className="animate-spin h-6 w-6 text-emerald-600"
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
          >
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="4"
            />
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
            />
          </svg>

          Načítám...
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900 flex items-center justify-center p-6">
      <div className="bg-white p-8 rounded-2xl shadow-xl w-full max-w-md border border-gray-200">

        {/* Nadpis */}
        <h1 className="text-3xl font-bold mb-2 text-center text-emerald-600">
          Přihlášení
        </h1>

        <p className="text-gray-500 text-center mb-8">
          Vítej zpět! Přihlas se do svého účtu EMS.
        </p>

        {/* Chybová hláška */}
        {error && (
          <div className="bg-red-50 border border-red-200 text-red-600 p-4 rounded-xl mb-6 text-sm text-center font-medium">
            {error}
          </div>
        )}

        {/* Úspěšná hláška */}
        {success && (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 p-4 rounded-xl mb-6 text-sm text-center font-medium">
            {success}
          </div>
        )}

        {/* 
          DŮLEŽITÉ PRO PASSWORD MANAGERY:
          - autoComplete="on"
          - žádné action="#"
          - správné name atributy
          - username + current-password
        */}
        <form
          onSubmit={handleLogin}
          method="post"
          autoComplete="on"
          className="space-y-5"
        >

          {/* E-mail */}
          <div>
            <label
              htmlFor="email"
              className="block text-sm font-semibold mb-2 text-gray-700"
            >
              E-mail
            </label>

            <input
              id="email"
              name="email"
              type="email"
              required

              // Klíčové pro iCloud Keychain,
              // Chrome Password Manager a další password managery
              autoComplete="username"

              // Lepší chování na iPhonu/iPadu
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              inputMode="email"

              value={email}
              onChange={(e) => setEmail(e.target.value)}

              className="w-full bg-gray-50 border border-gray-300 rounded-xl px-4 py-3 text-gray-900 focus:outline-none focus:border-emerald-500 focus:bg-white transition"

              placeholder="jan.novak@email.cz"
            />
          </div>

          {/* Heslo */}
          <div>
            <div className="flex justify-between items-center mb-2">

              <label
                htmlFor="password"
                className="text-sm font-semibold text-gray-700"
              >
                Heslo
              </label>

              <button
                type="button"
                onClick={handleForgotPassword}
                disabled={resetLoading}
                className="text-xs text-emerald-600 hover:underline font-semibold disabled:opacity-50"
              >
                {resetLoading
                  ? 'Odesílám...'
                  : 'Zapomněl(a) jsi heslo?'}
              </button>
            </div>

            <input
              id="password"
              name="password"
              type="password"
              required

              // KLÍČOVÉ:
              // current-password = existující heslo
              // Password managery podle toho poznají,
              // že mají nabídnout uložené heslo.
              autoComplete="current-password"

              // Lepší kompatibilita s mobilními zařízeními
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}

              value={password}
              onChange={(e) => setPassword(e.target.value)}

              className="w-full bg-gray-50 border border-gray-300 rounded-xl px-4 py-3 text-gray-900 focus:outline-none focus:border-emerald-500 focus:bg-white transition"

              placeholder="••••••••"
            />
          </div>

          {/* Tlačítko pro odeslání */}
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-4 rounded-xl transition duration-200 shadow-md disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {loading ? (
              <>
                <svg
                  className="animate-spin h-5 w-5 text-white"
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                >
                  <circle
                    className="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                  />

                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                  />
                </svg>

                Ověřuji údaje...
              </>
            ) : (
              'Přihlásit se'
            )}
          </button>
        </form>

        {/* Odkaz na registraci */}
        <div className="mt-6 text-center text-sm text-gray-500">
          Nemáš ještě účet?{' '}

          <button
            type="button"
            onClick={() => {
              const destination = getRequestedDestination();
              window.location.href = destination === '/dashboard' ? '/registrace' : `/registrace?next=${encodeURIComponent(destination)}`;
            }}
            className="text-emerald-600 font-semibold hover:underline"
          >
            Zaregistruj se
          </button>
        </div>
      </div>
    </div>
  );
}
