import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = ({ locals }) => ({
  lang: locals.lang,
  user: locals.user ? { id: locals.user.id, name: locals.user.name, role: locals.user.role } : null
});
