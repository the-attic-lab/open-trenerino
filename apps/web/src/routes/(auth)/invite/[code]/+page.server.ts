/** Joining a household by a link from Household settings: one account, within 7 days. */
import { error, fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { tFor } from '#lib/i18n/index.ts';
import { signIn } from '#lib/server/auth-form.ts';
import { AuthError, createUser, invitationValid, useInvitation } from '#lib/server/session.ts';
import { db } from '#lib/server/db.ts';

export const load: PageServerLoad = async ({ params, locals }) => {
  if (locals.user) throw redirect(303, '/');
  if (!(await invitationValid(params.code))) throw error(404, 'This invitation has been used or has run out.');
  return { invited: true };
};

export const actions: Actions = {
  default: async ({ request, cookies, url, locals, params }) => {
    const t = tFor(locals.lang);
    if (!(await invitationValid(params.code))) return fail(410, { error: t('This invitation has been used or has run out.') });
    const form = await request.formData();
    const values = { email: String(form.get('email') ?? ''), name: String(form.get('name') ?? '') };
    try {
      const user = await createUser({ ...values, password: String(form.get('password') ?? ''), language: locals.lang });
      if (!(await useInvitation(params.code, user.id))) {
        await db()`DELETE FROM app.users WHERE id = ${user.id}`;
        return fail(410, { ...values, error: t('This invitation has been used or has run out.') });
      }
      await signIn(cookies, url, user.id, request.headers.get('user-agent'));
    } catch (e) {
      if (e instanceof AuthError) return fail(400, { ...values, error: t(e.message) });
      throw e;
    }
    throw redirect(303, '/');
  }
};
