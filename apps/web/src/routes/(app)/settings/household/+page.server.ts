/** The household (administrator only): invitation links valid for 7 days, the people, access withdrawn at once. */
import { error } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { cancelInvitations, createInvitation, disableUser, enableUser, INVITE_DAYS, listUsers, openInvitations } from '#lib/server/session.ts';

const adminOnly = (locals: App.Locals) => {
  if (locals.user?.role !== 'admin') throw error(403, 'Only the administrator manages the household.');
};

export const load: PageServerLoad = async ({ locals }) => {
  adminOnly(locals);
  return { users: await listUsers(), invitations: await openInvitations(), days: INVITE_DAYS, me: locals.user!.id };
};

export const actions: Actions = {
  invite: async ({ locals, url }) => {
    adminOnly(locals);
    const code = await createInvitation(locals.user!.id);
    return { link: `${(process.env.PUBLIC_URL || url.origin).replace(/\/$/, '')}/invite/${code}` };
  },
  cancel: async ({ locals }) => {
    adminOnly(locals);
    await cancelInvitations();
    return {};
  },
  disable: async ({ locals, request }) => {
    adminOnly(locals);
    const id = String((await request.formData()).get('id') ?? '');
    if (id !== locals.user!.id) await disableUser(id);
    return {};
  },
  enable: async ({ locals, request }) => {
    adminOnly(locals);
    await enableUser(String((await request.formData()).get('id') ?? ''));
    return {};
  }
};
