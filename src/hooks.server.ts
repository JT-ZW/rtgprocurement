import { createServerClient } from '@supabase/ssr';
import { getPublicSupabaseConfig } from '$lib/supabase-config';
import type { Handle } from '@sveltejs/kit';
import { dev } from '$app/environment';

type RateWindow = { startedAt: number; count: number };
const rateWindows = new Map<string, RateWindow>();
const AUTH_WINDOW_MS = 15 * 60 * 1000;
const AUTH_MAX_REQUESTS = 10;

function isSensitivePath(pathname: string) {
  return pathname.startsWith('/admin') || pathname.startsWith('/vendor') || pathname.startsWith('/register') || pathname.startsWith('/reset-password') || pathname.startsWith('/auth/');
}

function isLimitedAuthRequest(method: string, pathname: string) {
  return method === 'POST' && (pathname.endsWith('/login') || pathname.endsWith('/forgot-password') || pathname === '/register' || pathname === '/reset-password');
}

export const handle: Handle = async ({ event, resolve }) => {
  if (isLimitedAuthRequest(event.request.method, event.url.pathname)) {
    let address = 'unknown';
    try { address = event.getClientAddress(); } catch { /* adapter does not expose an address in some local environments */ }
    const key = `${address}:${event.url.pathname}`;
    const now = Date.now();
    if (rateWindows.size > 10_000) {
      for (const [candidate, value] of rateWindows) {
        if (now - value.startedAt >= AUTH_WINDOW_MS) rateWindows.delete(candidate);
      }
    }
    const current = rateWindows.get(key);
    const window = !current || now - current.startedAt >= AUTH_WINDOW_MS ? { startedAt: now, count: 0 } : current;
    window.count += 1;
    rateWindows.set(key, window);
    if (window.count > AUTH_MAX_REQUESTS) {
      return new Response('Too many authentication attempts. Please wait before trying again.', {
        status: 429,
        headers: { 'Retry-After': String(Math.ceil((AUTH_WINDOW_MS - (now - window.startedAt)) / 1000)), 'Cache-Control': 'no-store' }
      });
    }
  }

  const contentLength = Number(event.request.headers.get('content-length') || 0);
  if (contentLength > 2 * 1024 * 1024) return new Response('Request body is too large.', { status: 413 });

  const { url, anonKey } = getPublicSupabaseConfig();
  event.locals.supabase = createServerClient(url, anonKey, {
    global: {
      fetch: event.fetch
    },
    cookies: {
      getAll: () => event.cookies.getAll(),
      setAll: (cookies) => {
        for (const { name, value, options } of cookies) {
          event.cookies.set(name, value, { ...options, path: '/' });
        }
      }
    }
  });

  // A request can run both the root layout load and a protected page load.
  // Share the auth lookup between them instead of contacting Supabase twice.
  let sessionPromise: ReturnType<App.Locals['safeGetSession']> | undefined;
  event.locals.safeGetSession = () => {
    sessionPromise ??= (async () => {
      const { data: { user }, error } = await event.locals.supabase.auth.getUser();
      if (error || !user) return { session: null, user: null };
      return { session: null, user };
    })();
    return sessionPromise;
  };

  const response = await resolve(event, {
    filterSerializedResponseHeaders: (name) =>
      name === 'content-range' || name === 'x-supabase-api-version'
  });

  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('X-Frame-Options', 'DENY');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  response.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=(), usb=()');
  response.headers.set('Cross-Origin-Opener-Policy', 'same-origin');
  response.headers.set('Cross-Origin-Resource-Policy', 'same-origin');
  response.headers.set('Content-Security-Policy', `default-src 'self'; base-uri 'self'; frame-ancestors 'none'; object-src 'none'; form-action 'self'; img-src 'self' data: blob:; font-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : " https://va.vercel-scripts.com"}; connect-src 'self' ${url} ${url.replace('https://', 'wss://')} https://vitals.vercel-insights.com`);
  if (event.url.protocol === 'https:') response.headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');
  if (isSensitivePath(event.url.pathname)) response.headers.set('Cache-Control', 'private, no-store, max-age=0');
  return response;
};
