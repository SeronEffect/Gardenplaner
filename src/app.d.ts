// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
declare global {
	namespace App {
		interface Error {
			/** Set when the database cannot be reached (spec §4.12) */
			dbDown?: boolean;
		}
		interface Locals {
			/** A password is set (spec §4.10) */
			authEnabled: boolean;
			loggedIn: boolean;
			/** Paired phone behind this request (app token or its session), else null */
			deviceId: number | null;
		}
		interface PageData {
			/** Title in the top app bar on the phone; without it the name of the section is shown */
			title?: string;
		}
		// interface PageState {}
		// interface Platform {}
	}
}

export {};
