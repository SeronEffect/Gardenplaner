import { json } from '@sveltejs/kit';
import { todayForApp } from '#lib/server/today.ts';
import { todayIso } from '#lib/rules/weeks.ts';
import type { RequestHandler } from './$types';

/** For the Android app (Authorization: Bearer <app token>); the login check is in hooks.server.ts */
export const GET: RequestHandler = async () => json(await todayForApp(todayIso()));
