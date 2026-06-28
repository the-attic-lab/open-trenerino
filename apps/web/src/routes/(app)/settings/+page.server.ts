import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { tFor, isLanguage, LANGUAGES } from '#lib/i18n/index.ts';
import { db } from '#lib/server/db.ts';
import { AuthError, checkPassword, deleteOtherSessions, SESSION_COOKIE, setPassword } from '#lib/server/session.ts';

export const load: PageServerLoad = async ({ locals }) => ({
  account: { name: locals.user!.name, email: locals.user!.email, language: locals.user!.language ?? locals.lang },
  languages: LANGUAGES.map((l) => ({ code: l.code, name: l.name }))
});

export const actions: Actions = {
  profile: async ({ request, locals }) => {
    const t = tFor(locals.lang);
    const f = await request.formData();
    const name = String(f.get('name') ?? '').trim();
    const language = String(f.get('language') ?? '');
    if (!name || name.length > 60) return fail(400, { profileError: t('Enter a name of up to 60 characters.') });
    await db()`UPDATE app.users SET name = ${name}, language = ${isLanguage(language) ? language : null} WHERE id = ${locals.user!.id}`;
    return { profileSaved: true };
  },
  password: async ({ request, locals, cookies }) => {
    const t = tFor(locals.lang);
    const f = await request.formData();
    if (!(await checkPassword(locals.user!.email, String(f.get('current') ?? '')))) return fail(400, { passwordError: t('The current password is wrong.') });
    try {
      await setPassword(locals.user!.id, String(f.get('next') ?? ''));
    } catch (e) {
      if (e instanceof AuthError) return fail(400, { passwordError: t(e.message) });
      throw e;
    }
    const n = await deleteOtherSessions(locals.user!.id, cookies.get(SESSION_COOKIE));
    return { passwordSaved: true, signedOut: n };
  }
};
