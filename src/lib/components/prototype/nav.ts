// PROTOTYPE – all reachable sections, grouped. Shared data only; each variant lays it out itself.
import { I } from './icons.ts';
export const SECTIONS = {
	heute: { href: '/garten', label: 'Heute', icon: I.heute },
	kalender: { href: '/kalender', label: 'Kalender', icon: I.kalender },
	beete: { href: '/gartenplan', label: 'Beete', icon: I.beete },
	pflanzen: { href: '/pflanzen', label: 'Pflanzen', icon: I.pflanzen },
	tagebuch: { href: '/tagebuch', label: 'Tagebuch', icon: I.tagebuch },
	uebersicht: { href: '/', label: 'Übersicht', icon: I.uebersicht },
	saison: { href: '/saison', label: 'Saison', icon: I.saison },
	planung: { href: '/saisonplanung', label: 'Saisonplanung', icon: I.planen },
	einkauf: { href: '/saisonplanung/einkaufsliste', label: 'Einkaufsliste', icon: I.liste }
};
export const ACTIONS = [
	{ href: '/garten#g-note', label: 'Notiz' },
	{ href: '/tagebuch#new-h', label: 'Ernte eintragen' },
	{ href: '/kalender', label: 'Eigene Aufgabe' }
];
export const isActive = (path: string, href: string) =>
	href === '/' ? path === '/' : path === href || path.startsWith(href + '/');
