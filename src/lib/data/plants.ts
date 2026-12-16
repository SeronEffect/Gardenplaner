// Plant reference data (spec §5) = our card pack pflanzen/gardenplaner-karten.json, in the open
// pack format (pflanzen/pflanzenpaket.schema.json, docs/Pflanzenformat.md). Other packs are imported
// in the app and checked with the same `parsePack`. Every species, step and neighbour pair carries a
// `sourceRef` (keys in sources.ts). Calendar windows are offsets from the frost dates
// (default 15.05 / 15.10), so they move with the frost settings.
import { Ajv2020 } from 'ajv/dist/2020.js';
import packJson from '../../../pflanzen/gardenplaner-karten.json' with { type: 'json' };
import schema from '../../../pflanzen/pflanzenpaket.schema.json' with { type: 'json' };
import type { Anchor, StepLocation, StepType } from '../rules/timeline.ts';

export interface StepData {
	type: StepType;
	location: StepLocation;
	anchor: Anchor;
	fixedMmdd?: string;
	offsetStartDays: number;
	offsetEndDays: number;
	repeatEveryDays?: number;
	labelDe: string;
	isPlantingStart?: boolean;
	isPlantingEnd?: boolean;
	sourceRef: string;
}

export interface RouteData {
	slug: string;
	nameDe: string;
	isDefault?: boolean;
	steps: StepData[];
}

export interface FamilyData {
	slug: string;
	nameDe: string;
	nameLat: string;
	rotationPauseYears: number;
	sourceRef?: string;
}

export interface SpeciesData {
	slug: string;
	nameDe: string;
	nameLat: string;
	family: string;
	feedingType: 'HEAVY' | 'MEDIUM' | 'LIGHT' | 'NONE';
	lifecycle: 'ANNUAL' | 'PERENNIAL';
	lifespanYears?: number;
	rowSpacingCm?: number;
	inRowSpacingCm?: number;
	toxicityLevel?: 'NONE' | 'CAUTION' | 'TOXIC';
	toxicityDe?: string;
	careDe?: string;
	storageDe?: string;
	defaultSourcing?: 'SEED' | 'SEEDLING' | 'SETS' | 'EXISTING';
	outdoor?: boolean;
	greenhouse?: boolean;
	isGreenManure?: boolean;
	/** Rough height range of the crop (varieties differ a lot), used for "tall plants on the north side" */
	heightMinCm?: number;
	heightMaxCm?: number;
	/** Weight of one seed potato / set, for the shopping list (kg = plants × setWeightG) */
	setWeightG?: number;
	germTempMinC?: number;
	germTempMaxC?: number;
	minSoilTempSowC?: number;
	/** Lowest air temperature the crop takes without damage (rough guide); > 0 = frost-tender, gets frost warnings */
	minTempC?: number;
	/** German Wikipedia article used to look up the picture */
	wikiTitle: string;
	sourceRef: string;
	routes: RouteData[];
}

export interface CompanionData {
	a: string;
	b: string;
	relation: 'GOOD' | 'BAD';
	sourceRef: string;
}

export interface PlantPack {
	format: 1;
	name: string;
	version?: string;
	license?: string;
	families: FamilyData[];
	species: SpeciesData[];
	companions: CompanionData[];
}

const validate = new Ajv2020().compile(schema);

/**
 * Checks an untrusted pack (upload) against the schema plus the rules a schema cannot express.
 * Throws an Error with a German message for the user.
 */
export function parsePack(data: unknown): PlantPack {
	if (!validate(data)) {
		const e = validate.errors?.[0];
		throw new Error(`Pflanzenpaket ungültig: ${e?.instancePath || '/'} ${e?.message ?? ''}`.trim());
	}
	const pack = data as unknown as PlantPack;
	const fail = (msg: string) => {
		throw new Error(`Pflanzenpaket ungültig: ${msg}`);
	};
	const families = new Set(pack.families.map((f) => f.slug));
	if (families.size !== pack.families.length) fail('eine Familie kommt doppelt vor');
	const slugs = new Set(pack.species.map((s) => s.slug));
	if (slugs.size !== pack.species.length) fail('eine Pflanze kommt doppelt vor');
	for (const s of pack.species) {
		if (!families.has(s.family)) fail(`${s.slug}: Familie "${s.family}" fehlt im Paket`);
		if (s.routes.filter((r) => r.isDefault).length !== 1) fail(`${s.slug}: genau ein Kulturweg braucht "isDefault": true`);
		if (new Set(s.routes.map((r) => r.slug)).size !== s.routes.length) fail(`${s.slug}: Kulturweg doppelt`);
		for (const r of s.routes)
			if (r.steps.filter((st) => st.isPlantingStart).length !== 1) fail(`${s.slug}/${r.slug}: genau ein Schritt braucht "isPlantingStart": true`);
	}
	const pairs = new Set<string>();
	for (const c of pack.companions) {
		if (!slugs.has(c.a) || !slugs.has(c.b)) fail(`Nachbarn ${c.a}/${c.b}: beide Pflanzen müssen im Paket sein`);
		if (c.a === c.b) fail(`Nachbarn ${c.a}/${c.b}: zweimal dieselbe Pflanze`);
		const key = [c.a, c.b].sort().join('|');
		if (pairs.has(key)) fail(`Nachbarn ${c.a}/${c.b} doppelt`);
		pairs.add(key);
	}
	return pack;
}

/** Our card pack, shipped in the image (CC BY-NC-SA 4.0, see pflanzen/LICENSE) */
export const PACK = parsePack(packJson);
export const FAMILIES = PACK.families;
export const SPECIES = PACK.species;
export const COMPANIONS = PACK.companions;
