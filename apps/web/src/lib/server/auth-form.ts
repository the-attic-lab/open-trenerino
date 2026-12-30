/** Shared parts of the sign-in pages: the session cookie and a limiter of attempts per address. */
import type { Cookies } from '@sveltejs/kit';
import { createLimiter } from './rate-limit';
import { createSession, SESSION_COOKIE, SESSION_DAYS } from './session';

export const attempts = createLimiter(10, 15 * 60 * 1000);
/** Per account too: guesses spread over many addresses still stop. */
export const accountAttempts = createLimiter(20, 15 * 60 * 1000);

export async function signIn(cookies: Cookies, url: URL, userId: string, userAgent: string | null): Promise<void> {
  const id = await createSession(userId, userAgent);
  cookies.set(SESSION_COOKIE, id, { path: '/', httpOnly: true, sameSite: 'lax', secure: url.protocol === 'https:', maxAge: SESSION_DAYS * 24 * 3600 });
}
