import { json } from '@sveltejs/kit';
import { API_LEVEL, MIN_APP_LEVEL } from '#lib/api-level.ts';
import type { RequestHandler } from './$types';

/** Public: lets the Android app recognise a Gardenplaner server and compare versions */
export const GET: RequestHandler = () => json({ app: 'gardenplaner', apiLevel: API_LEVEL, minAppLevel: MIN_APP_LEVEL });
