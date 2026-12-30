/** Settings of the whole server, for administrators only (checked here, not only in the menu). */
import { error } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { serverSetting, setServerSetting } from '#lib/server/session.ts';

const adminOnly = (locals: App.Locals) => {
  if (locals.user?.role !== 'admin') throw error(403, 'Only an administrator changes the settings of the server.');
};

export const load: PageServerLoad = async ({ locals }) => {
  adminOnly(locals);
  return { signup: (await serverSetting<{ open?: boolean }>('signup', {})).open === true };
};

export const actions: Actions = {
  signup: async ({ locals, request }) => {
    adminOnly(locals);
    const open = (await request.formData()).get('open') === 'on';
    await setServerSetting('signup', { open });
    return { saved: true };
  }
};
