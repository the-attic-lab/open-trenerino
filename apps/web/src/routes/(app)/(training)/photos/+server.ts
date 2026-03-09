/** GET /photos?q=leg+curl: photos of the Free Exercise DB that an own exercise can take. */
import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { searchPhotos } from '#lib/training/photos.ts';

export const GET: RequestHandler = ({ url }) => json(searchPhotos(String(url.searchParams.get('q') ?? '').slice(0, 80), 40));
