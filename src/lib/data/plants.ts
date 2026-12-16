// Plant reference data (spec §5). Values come from the sources in sources.ts;
// every species, step and neighbour pair carries a `sourceRef`.
// Calendar dates from the sources are written as MM-DD and converted to offsets
// from the frost dates (default 15.05 / 15.10), so they move with the frost settings.
import { DEFAULT_FROST, offsetFrom, type Anchor, type StepLocation, type StepType } from '../rules/timeline.ts';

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

// ── Step helpers ─────────────────────────────────────────────────────────
type Opts = Partial<Pick<StepData, 'isPlantingStart' | 'isPlantingEnd' | 'repeatEveryDays'>>;
type Win = Pick<StepData, 'anchor' | 'fixedMmdd' | 'offsetStartDays' | 'offsetEndDays'>;

/** Calendar window that moves with the last-frost date */
const lf = (from: string, to: string): Win => ({
	anchor: 'LAST_FROST',
	offsetStartDays: offsetFrom(DEFAULT_FROST.lastFrost, from),
	offsetEndDays: offsetFrom(DEFAULT_FROST.lastFrost, to)
});
/** Calendar window that moves with the first-frost date */
const ff = (from: string, to: string): Win => ({
	anchor: 'FIRST_FROST',
	offsetStartDays: offsetFrom(DEFAULT_FROST.firstFrost, from),
	offsetEndDays: offsetFrom(DEFAULT_FROST.firstFrost, to)
});
/** Fixed calendar window (perennials) */
const fixed = (from: string, to: string): Win => ({
	anchor: 'FIXED_MMDD',
	fixedMmdd: from,
	offsetStartDays: 0,
	offsetEndDays: offsetFrom(from, to) < 0 ? offsetFrom(from, to) + 365 : offsetFrom(from, to)
});
/** Days after the previous step's window */
const after = (startDays: number, endDays: number): Win => ({
	anchor: 'PREV_STEP',
	offsetStartDays: startDays,
	offsetEndDays: endDays
});
/** Days after the planting start */
const sincePlanting = (startDays: number, endDays: number): Win => ({
	anchor: 'PLANTING_START',
	offsetStartDays: startDays,
	offsetEndDays: endDays
});

const step = (
	type: StepType,
	location: StepLocation,
	win: Win,
	labelDe: string,
	sourceRef: string,
	opts: Opts = {}
): StepData => ({ type, location, ...win, labelDe, sourceRef, ...opts });

const START = { isPlantingStart: true } as const;
const END = { isPlantingEnd: true } as const;

// ── Families (spec §5.3) ─────────────────────────────────────────────────
export const FAMILIES: FamilyData[] = [
	{ slug: 'nachtschatten', nameDe: 'Nachtschattengewächse', nameLat: 'Solanaceae', rotationPauseYears: 3 },
	{ slug: 'kuerbis', nameDe: 'Kürbisgewächse', nameLat: 'Cucurbitaceae', rotationPauseYears: 4, sourceRef: 'Plantura' },
	{ slug: 'korbbluetler', nameDe: 'Korbblütler', nameLat: 'Asteraceae', rotationPauseYears: 3 },
	{ slug: 'kreuzbluetler', nameDe: 'Kreuzblütler', nameLat: 'Brassicaceae', rotationPauseYears: 4, sourceRef: 'selbst' },
	{ slug: 'lauch', nameDe: 'Lauchgewächse', nameLat: 'Amaryllidaceae', rotationPauseYears: 3 },
	{ slug: 'doldenbluetler', nameDe: 'Doldenblütler', nameLat: 'Apiaceae', rotationPauseYears: 3 },
	{ slug: 'rosen', nameDe: 'Rosengewächse', nameLat: 'Rosaceae', rotationPauseYears: 4 },
	{ slug: 'raublatt', nameDe: 'Raublattgewächse', nameLat: 'Boraginaceae', rotationPauseYears: 3 },
	{ slug: 'huelsenfruechtler', nameDe: 'Hülsenfrüchtler', nameLat: 'Fabaceae', rotationPauseYears: 4 },
	{ slug: 'fuchsschwanz', nameDe: 'Fuchsschwanzgewächse', nameLat: 'Amaranthaceae', rotationPauseYears: 3 },
	{ slug: 'knoeterich', nameDe: 'Knöterichgewächse', nameLat: 'Polygonaceae', rotationPauseYears: 3 },
	{ slug: 'lippenbluetler', nameDe: 'Lippenblütler', nameLat: 'Lamiaceae', rotationPauseYears: 3 },
	{ slug: 'stachelbeer', nameDe: 'Stachelbeergewächse', nameLat: 'Grossulariaceae', rotationPauseYears: 3 },
	{ slug: 'heidekraut', nameDe: 'Heidekrautgewächse', nameLat: 'Ericaceae', rotationPauseYears: 3 },
	{ slug: 'kapuzinerkresse', nameDe: 'Kapuzinerkressengewächse', nameLat: 'Tropaeolaceae', rotationPauseYears: 3 }
];

// ── Species (spec §5.1, §5.2, §5.5) ──────────────────────────────────────
export const SPECIES: SpeciesData[] = [
	{
		slug: 'tomate',
		minTempC: 5,
		nameDe: 'Tomate',
		nameLat: 'Solanum lycopersicum',
		family: 'nachtschatten',
		feedingType: 'HEAVY',
		lifecycle: 'ANNUAL',
		rowSpacingCm: 60,
		inRowSpacingCm: 60,
		toxicityLevel: 'CAUTION',
		toxicityDe:
			'Blätter, Stängel und unreife grüne Früchte enthalten Solanin und Tomatin – nur reife Früchte essen. Der grüne Stielansatz ist laut BZfE unbedenklich. Für Hunde und Katzen sind die grünen Pflanzenteile giftig.',
		careDe:
			'Vorziehen bei 20–22 °C, nach dem Pikieren kühler und hell. Ab Mitte Mai ins Freiland, ins Gewächshaus ab Ende April. Wöchentlich ausgeizen und aufbinden.',
		storageDe:
			'Nicht in den Kühlschrank (Aromaverlust). Getrennt von anderem Obst und Gemüse lagern – Tomaten geben Ethylen ab. Grüne Früchte vor dem Frost ernten und warm nachreifen lassen.',
		outdoor: true,
		greenhouse: true,
		germTempMinC: 20,
		germTempMaxC: 22,
		heightMinCm: 150,
		heightMaxCm: 200,
		wikiTitle: 'Tomate',
		sourceRef: 'BZfE, Plantura, Oekotest, VZ, BMLUK, Keimzeit',
		routes: [
			{
				slug: 'freiland',
				nameDe: 'Vorkultur Fensterbank → Freiland',
				isDefault: true,
				steps: [
					step('PRESOW', 'WINDOWSILL', lf('03-15', '04-15'), 'Tomaten auf der Fensterbank säen', 'BZfE'),
					step('PRICK_OUT', 'WINDOWSILL', after(14, 21), 'Tomaten pikieren', 'Praxis'),
					step('HARDEN_OFF', 'WINDOWSILL', lf('05-01', '05-14'), 'Tomaten abhärten (tagsüber raus)', 'Praxis'),
					step('PLANT_OUT', 'BED', lf('05-15', '06-05'), 'Tomaten auspflanzen', 'BZfE', START),
					step('CARE', 'BED', sincePlanting(14, 14), 'Tomaten ausgeizen und aufbinden', 'Praxis', { repeatEveryDays: 7 }),
					step('HARVEST', 'BED', ff('08-01', '10-31'), 'Tomaten ernten', 'BZfE', END)
				]
			},
			{
				slug: 'gewaechshaus',
				nameDe: 'Vorkultur Fensterbank → Gewächshaus',
				steps: [
					step('PRESOW', 'WINDOWSILL', lf('03-01', '04-01'), 'Tomaten für das Gewächshaus säen', 'BZfE'),
					step('PRICK_OUT', 'WINDOWSILL', after(14, 21), 'Tomaten pikieren', 'Praxis'),
					step('PLANT_OUT', 'GREENHOUSE', lf('04-25', '05-15'), 'Tomaten ins Gewächshaus pflanzen', 'Plantura', START),
					step('CARE', 'GREENHOUSE', sincePlanting(14, 14), 'Tomaten ausgeizen und aufbinden', 'Praxis', { repeatEveryDays: 7 }),
					step('HARVEST', 'GREENHOUSE', ff('07-15', '10-31'), 'Tomaten ernten', 'Plantura', END)
				]
			}
		]
	},
	{
		slug: 'gurke',
		minTempC: 8,
		nameDe: 'Gurke',
		nameLat: 'Cucumis sativus',
		family: 'kuerbis',
		feedingType: 'HEAVY',
		lifecycle: 'ANNUAL',
		rowSpacingCm: 150,
		inRowSpacingCm: 40,
		careDe:
			'Keimt bei 20–22 °C; Vorkultur nur 3–4 Wochen. Frostempfindlich – erst nach den Eisheiligen ins Freiland. Im Gewächshaus aufrecht ziehen, mindestens 30 cm Abstand in der Reihe.',
		storageDe:
			'Kälteempfindlich – nicht in den Kühlschrank, nur bei großer Hitze für 1–3 Tage. Ethylenempfindlich: nicht neben Tomaten oder Äpfeln lagern.',
		outdoor: true,
		greenhouse: true,
		germTempMinC: 20,
		germTempMaxC: 24,
		minSoilTempSowC: 14,
		heightMinCm: 100,
		heightMaxCm: 200,
		wikiTitle: 'Gurke',
		sourceRef: 'BZfE, Plantura, toom, Utopia, Oekotest, VZ, BMLUK, Gartenjournal',
		routes: [
			{
				slug: 'vorkultur',
				nameDe: 'Vorkultur Fensterbank → Freiland',
				isDefault: true,
				steps: [
					step('PRESOW', 'WINDOWSILL', lf('04-01', '04-20'), 'Gurken auf der Fensterbank säen', 'Plantura'),
					step('PLANT_OUT', 'BED', lf('05-15', '05-31'), 'Gurken auspflanzen', 'BZfE, toom', START),
					step('HARVEST', 'BED', lf('06-15', '09-30'), 'Gurken ernten', 'BZfE', END)
				]
			},
			{
				slug: 'direktsaat',
				nameDe: 'Direktsaat Freiland',
				steps: [
					step('DIRECT_SOW', 'BED', lf('05-15', '06-10'), 'Gurken ins Beet säen', 'BZfE', START),
					step('HARVEST', 'BED', lf('07-01', '09-30'), 'Gurken ernten', 'BZfE, toom', END)
				]
			},
			{
				slug: 'gewaechshaus',
				nameDe: 'Vorkultur Fensterbank → Gewächshaus',
				steps: [
					step('PRESOW', 'WINDOWSILL', lf('04-01', '04-15'), 'Gurken für das Gewächshaus säen', 'Plantura'),
					step('PLANT_OUT', 'GREENHOUSE', lf('05-01', '05-15'), 'Gurken ins Gewächshaus pflanzen', 'Utopia, toom', START),
					step('HARVEST', 'GREENHOUSE', lf('06-15', '09-30'), 'Gurken ernten', 'BZfE', END)
				]
			}
		]
	},
	{
		slug: 'salat',
		nameDe: 'Salat',
		nameLat: 'Lactuca sativa',
		family: 'korbbluetler',
		feedingType: 'LIGHT',
		lifecycle: 'ANNUAL',
		rowSpacingCm: 30,
		inRowSpacingCm: 25,
		careDe: 'Kopf- und Pflücksalat. Für eine durchgehende Ernte alle 3 Wochen neu säen oder pflanzen.',
		storageDe:
			'Im Gemüsefach des Kühlschranks lagern und rasch verbrauchen. Nicht neben Tomaten lagern (ethylenempfindlich).',
		outdoor: true,
		heightMinCm: 20,
		heightMaxCm: 30,
		wikiTitle: 'Gartensalat',
		sourceRef: 'BZfE, Oekotest, Praxis',
		routes: [
			{
				slug: 'direktsaat',
				nameDe: 'Direktsaat',
				isDefault: true,
				steps: [
					step('DIRECT_SOW', 'BED', lf('03-25', '07-31'), 'Salat säen', 'BZfE', START),
					step('HARVEST', 'BED', after(45, 60), 'Salat ernten', 'BZfE', END)
				]
			},
			{
				slug: 'vorkultur',
				nameDe: 'Vorkultur → Pflanzung',
				steps: [
					step('PRESOW', 'WINDOWSILL', lf('03-01', '07-15'), 'Salat vorziehen', 'BZfE'),
					step('PLANT_OUT', 'BED', lf('04-01', '08-15'), 'Salat pflanzen', 'BZfE', START),
					step('HARVEST', 'BED', after(45, 60), 'Salat ernten', 'BZfE', END)
				]
			}
		]
	},
	{
		slug: 'radieschen',
		nameDe: 'Radieschen',
		nameLat: 'Raphanus sativus var. sativus',
		family: 'kreuzbluetler',
		feedingType: 'LIGHT',
		lifecycle: 'ANNUAL',
		rowSpacingCm: 10,
		inRowSpacingCm: 5,
		careDe: 'Aussaat im Februar nur unter Abdeckung. Alle 2–3 Wochen nachsäen.',
		storageDe: 'Grün abschneiden und im Kühlschrank lagern.',
		outdoor: true,
		heightMinCm: 10,
		heightMaxCm: 20,
		wikiTitle: 'Radieschen',
		sourceRef: 'BZfE, VZ, Praxis',
		routes: [
			{
				slug: 'direktsaat',
				nameDe: 'Direktsaat',
				isDefault: true,
				steps: [
					step('DIRECT_SOW', 'BED', lf('02-15', '08-15'), 'Radieschen säen', 'BZfE', START),
					step('HARVEST', 'BED', lf('04-25', '09-30'), 'Radieschen ernten', 'BZfE', END)
				]
			}
		]
	},
	{
		slug: 'zwiebel',
		nameDe: 'Zwiebel',
		nameLat: 'Allium cepa',
		family: 'lauch',
		feedingType: 'LIGHT',
		lifecycle: 'ANNUAL',
		rowSpacingCm: 25,
		inRowSpacingCm: 10,
		toxicityLevel: 'CAUTION',
		toxicityDe:
			'Für Hunde und Katzen giftig: Schwefelverbindungen zerstören die roten Blutkörperchen (hämolytische Anämie). Für Menschen unbedenklich.',
		careDe: 'Steckzwiebeln 25 × 10 cm, Säzwiebeln 25 × 8 cm. Erntereif, wenn das Laub umfällt.',
		storageDe: 'Nach der Ernte einige Tage abtrocknen lassen, dann kühl, trocken und dunkel lagern.',
		defaultSourcing: 'SETS',
		outdoor: true,
		heightMinCm: 30,
		heightMaxCm: 60,
		wikiTitle: 'Zwiebel',
		sourceRef: 'BZfE, TFA, Praxis',
		routes: [
			{
				slug: 'steckzwiebel',
				nameDe: 'Steckzwiebeln',
				isDefault: true,
				steps: [
					step('PLANT_OUT', 'BED', lf('03-01', '04-30'), 'Steckzwiebeln setzen', 'BZfE', START),
					step('HARVEST', 'BED', lf('07-01', '08-31'), 'Zwiebeln ernten', 'BZfE', END)
				]
			},
			{
				slug: 'saat',
				nameDe: 'Direktsaat',
				steps: [
					step('DIRECT_SOW', 'BED', lf('03-01', '04-05'), 'Zwiebeln säen', 'BZfE', START),
					step('HARVEST', 'BED', lf('08-15', '09-30'), 'Zwiebeln ernten', 'BZfE', END)
				]
			}
		]
	},
	{
		slug: 'moehre',
		nameDe: 'Karotte',
		nameLat: 'Daucus carota subsp. sativus',
		family: 'doldenbluetler',
		feedingType: 'MEDIUM',
		lifecycle: 'ANNUAL',
		rowSpacingCm: 25,
		inRowSpacingCm: 4,
		careDe: 'Frühe Sorten 25 × 4 cm, Lagermöhren 25 × 7 cm.',
		storageDe:
			'Grün abschneiden und kühl lagern. Nicht neben Tomaten oder Äpfeln lagern – sonst werden sie bitter.',
		outdoor: true,
		heightMinCm: 30,
		heightMaxCm: 50,
		wikiTitle: 'Möhre',
		sourceRef: 'BZfE, VZ, BMLUK, Praxis',
		routes: [
			{
				slug: 'frueh',
				nameDe: 'Frühe Karotten',
				isDefault: true,
				steps: [
					step('DIRECT_SOW', 'BED', lf('03-01', '07-15'), 'Karotten säen', 'BZfE', START),
					step('HARVEST', 'BED', after(90, 105), 'Karotten ernten', 'BZfE', END)
				]
			},
			{
				slug: 'lager',
				nameDe: 'Lagerkarotten',
				steps: [
					step('DIRECT_SOW', 'BED', lf('05-01', '07-05'), 'Lagerkarotten säen', 'BZfE', START),
					step('HARVEST', 'BED', after(120, 120), 'Lagerkarotten ernten', 'BZfE', END)
				]
			}
		]
	},
	{
		slug: 'kartoffel',
		minTempC: 1,
		nameDe: 'Kartoffel',
		nameLat: 'Solanum tuberosum',
		family: 'nachtschatten',
		feedingType: 'HEAVY',
		lifecycle: 'ANNUAL',
		rowSpacingCm: 60,
		inRowSpacingCm: 30,
		toxicityLevel: 'TOXIC',
		toxicityDe:
			'Grüne Stellen, Keime und „Augen“ enthalten Solanin und Chaconin. Grüne oder stark keimende Knollen nicht essen, grüne Stellen und Augen großzügig entfernen (BfR).',
		careDe:
			'Vorkeimen etwa 6 Wochen vor dem Pflanzen, hell bei 10–15 °C. Pflanzen, wenn der Boden mindestens 7 °C hat. Anhäufeln, sobald die Pflanzen 10–15 cm hoch sind.',
		storageDe: 'Kühl, dunkel und trocken lagern – nicht im Kühlschrank (kälteempfindlich).',
		defaultSourcing: 'SETS',
		outdoor: true,
		minSoilTempSowC: 7,
		heightMinCm: 50,
		heightMaxCm: 80,
		setWeightG: 70,
		wikiTitle: 'Kartoffel',
		sourceRef: 'BZfE, Oekotest, toom, BfR, VZ, LWG, Praxis',
		routes: [
			{
				slug: 'frueh',
				nameDe: 'Frühkartoffeln',
				isDefault: true,
				steps: [
					step('PRESPROUT', 'WINDOWSILL', lf('02-15', '03-15'), 'Frühkartoffeln vorkeimen', 'Oekotest'),
					step('PLANT_OUT', 'BED', lf('04-15', '05-31'), 'Kartoffeln legen', 'BZfE', START),
					step('CARE', 'BED', sincePlanting(21, 35), 'Kartoffeln anhäufeln', 'toom', { repeatEveryDays: 14 }),
					step('HARVEST', 'BED', lf('06-25', '07-31'), 'Frühkartoffeln ernten', 'BZfE', END)
				]
			},
			{
				slug: 'lager',
				nameDe: 'Lagerkartoffeln',
				steps: [
					step('PRESPROUT', 'WINDOWSILL', lf('03-01', '04-01'), 'Lagerkartoffeln vorkeimen', 'Oekotest'),
					step('PLANT_OUT', 'BED', lf('04-15', '05-31'), 'Kartoffeln legen', 'BZfE', START),
					step('CARE', 'BED', sincePlanting(21, 35), 'Kartoffeln anhäufeln', 'toom', { repeatEveryDays: 14 }),
					step('HARVEST', 'BED', lf('08-15', '09-30'), 'Lagerkartoffeln ernten', 'BZfE', END)
				]
			}
		]
	},
	{
		slug: 'erdbeere',
		nameDe: 'Erdbeere',
		nameLat: 'Fragaria × ananassa',
		family: 'rosen',
		feedingType: 'MEDIUM',
		lifecycle: 'PERENNIAL',
		lifespanYears: 4,
		rowSpacingCm: 90,
		inRowSpacingCm: 30,
		careDe: 'Bleibt 3–4 Jahre am Standort. Vor der Ernte Stroh unterlegen, nach der Ernte Ausläufer entfernen.',
		storageDe: 'Kaum lagerfähig: ungewaschen kühl lagern und schnell verbrauchen oder einfrieren.',
		defaultSourcing: 'SEEDLING',
		outdoor: true,
		heightMinCm: 15,
		heightMaxCm: 30,
		wikiTitle: 'Gartenerdbeere',
		sourceRef: 'BZfE, Praxis',
		routes: [
			{
				slug: 'pflanzung',
				nameDe: 'Pflanzung im Sommer',
				isDefault: true,
				steps: [
					step('PLANT_OUT', 'BED', fixed('07-01', '08-31'), 'Erdbeeren pflanzen', 'BZfE', START),
					step('CARE', 'BED', fixed('05-01', '05-31'), 'Stroh unter die Erdbeeren legen', 'Praxis'),
					step('HARVEST', 'BED', fixed('06-01', '07-31'), 'Erdbeeren ernten', 'BZfE'),
					step('CARE', 'BED', fixed('08-01', '08-31'), 'Erdbeeren: Ausläufer entfernen', 'Praxis')
				]
			}
		]
	},
	{
		slug: 'himbeere',
		nameDe: 'Himbeere (Herbst)',
		nameLat: 'Rubus idaeus',
		family: 'rosen',
		feedingType: 'MEDIUM',
		lifecycle: 'PERENNIAL',
		lifespanYears: 10,
		rowSpacingCm: 200,
		inRowSpacingCm: 40,
		toxicityLevel: 'NONE',
		toxicityDe: 'Alle Pflanzenteile unbedenklich, auch für Haustiere. Die Blätter werden als Tee genutzt.',
		careDe:
			'Dauerkultur am Drahtspalier. Im Spätwinter alle Ruten bodennah abschneiden. Im März/April 100–120 g organischen Beerendünger je laufenden Meter streuen, kalk- und chloridarm; nach der Ernte nicht mehr düngen (weiche, frostanfällige Triebe). Boden mit Laub oder Rasenschnitt mulchen.',
		storageDe: 'Kaum lagerfähig: sofort verbrauchen oder einfrieren.',
		defaultSourcing: 'SEEDLING',
		outdoor: true,
		heightMinCm: 150,
		heightMaxCm: 200,
		wikiTitle: 'Himbeere',
		sourceRef: 'BZfE, Praxis, NaturaDB, GJHimbeere',
		routes: [
			{
				slug: 'herbst',
				nameDe: 'Pflanzung im Herbst',
				isDefault: true,
				steps: [
					step('PLANT_OUT', 'BED', fixed('10-01', '11-30'), 'Himbeeren (Herbst) pflanzen', 'BZfE', START),
					step('PRUNE', 'BED', fixed('02-01', '03-15'), 'Himbeerruten bodennah abschneiden', 'Praxis'),
					step('HARVEST', 'BED', fixed('08-01', '11-10'), 'Himbeeren (Herbst) ernten', 'BZfE')
				]
			},
			{
				slug: 'fruehjahr',
				nameDe: 'Pflanzung im Frühjahr',
				steps: [
					step('PLANT_OUT', 'BED', fixed('05-01', '06-30'), 'Himbeeren (Herbst) pflanzen', 'BZfE', START),
					step('HARVEST', 'BED', fixed('08-01', '11-10'), 'Himbeeren (Herbst) ernten', 'BZfE')
				]
			}
		]
	},
	{
		slug: 'sommerhimbeere',
		nameDe: 'Himbeere (Sommer)',
		nameLat: 'Rubus idaeus',
		family: 'rosen',
		feedingType: 'MEDIUM',
		lifecycle: 'PERENNIAL',
		lifespanYears: 10,
		rowSpacingCm: 200,
		inRowSpacingCm: 40,
		toxicityLevel: 'NONE',
		toxicityDe: 'Alle Pflanzenteile unbedenklich, auch für Haustiere. Die Blätter werden als Tee genutzt.',
		careDe:
			'Dauerkultur am Drahtspalier. Trägt an den Vorjahresruten: nach der Ernte nur die abgetragenen Ruten bodennah abschneiden, 8–10 kräftige Jungruten je Meter stehen lassen. Im März/April 100–120 g organischen Beerendünger je laufenden Meter, nach der Ernte eine kleinere zweite Gabe; kalk- und chloridarm. Boden mulchen.',
		storageDe: 'Kaum lagerfähig: sofort verbrauchen oder einfrieren.',
		defaultSourcing: 'SEEDLING',
		outdoor: true,
		heightMinCm: 150,
		heightMaxCm: 200,
		wikiTitle: 'Himbeere',
		sourceRef: 'BZfE, Praxis, NaturaDB, GJHimbeere',
		routes: [
			{
				slug: 'herbst',
				nameDe: 'Pflanzung im Herbst',
				isDefault: true,
				steps: [
					step('PLANT_OUT', 'BED', fixed('10-01', '11-30'), 'Himbeeren (Sommer) pflanzen', 'BZfE', START),
					step('HARVEST', 'BED', fixed('06-15', '07-31'), 'Himbeeren (Sommer) ernten', 'Praxis'),
					step('PRUNE', 'BED', fixed('08-01', '08-31'), 'Abgetragene Himbeerruten bodennah abschneiden', 'Praxis')
				]
			},
			{
				slug: 'fruehjahr',
				nameDe: 'Pflanzung im Frühjahr',
				steps: [
					step('PLANT_OUT', 'BED', fixed('03-01', '04-30'), 'Himbeeren (Sommer) pflanzen', 'Praxis', START),
					step('HARVEST', 'BED', fixed('06-15', '07-31'), 'Himbeeren (Sommer) ernten', 'Praxis'),
					step('PRUNE', 'BED', fixed('08-01', '08-31'), 'Abgetragene Himbeerruten bodennah abschneiden', 'Praxis')
				]
			}
		]
	},
	{
		slug: 'schlehe',
		nameDe: 'Schlehe',
		nameLat: 'Prunus spinosa',
		family: 'rosen',
		feedingType: 'LIGHT',
		lifecycle: 'PERENNIAL',
		lifespanYears: 30,
		rowSpacingCm: 150,
		inRowSpacingCm: 150,
		toxicityLevel: 'CAUTION',
		toxicityDe:
			'Fruchtfleisch essbar. Kerne, Blätter und Rinde enthalten Amygdalin/Prunasin (Blausäure) – Kerne nicht zerbeißen, Hunde und Katzen von den Früchten fernhalten.',
		careDe:
			'Wildstrauch für Hecken, sehr anspruchslos. Bildet Wurzelausläufer bis 10 m – nur mit Wurzelsperre in Beetnähe pflanzen. Beim Pflanzen Kompost einarbeiten, danach kaum Düngerbedarf. Nach der Blüte auslichten, vorher auf Vogelnester prüfen. Langer Dorn: Handschuhe tragen.',
		storageDe: 'Erst nach dem ersten Frost ernten oder vorher ein paar Tage einfrieren – dann milder. Zu Saft, Gelee oder Likör verarbeiten; Kerne nicht mitpressen.',
		defaultSourcing: 'SEEDLING',
		outdoor: true,
		heightMinCm: 150,
		heightMaxCm: 250,
		wikiTitle: 'Schlehdorn',
		sourceRef: 'UtopiaSchlehe, NaturaDBSchlehe, CliniTox, GJSchlehe',
		routes: [
			{
				slug: 'herbst',
				nameDe: 'Pflanzung im Herbst',
				isDefault: true,
				steps: [
					step('PLANT_OUT', 'BED', fixed('10-01', '11-30'), 'Schlehe pflanzen', 'UtopiaSchlehe', START),
					step('PRUNE', 'BED', fixed('04-15', '05-31'), 'Schlehe nach der Blüte auslichten', 'UtopiaSchlehe'),
					step('HARVEST', 'BED', fixed('10-15', '12-15'), 'Schlehen nach dem ersten Frost ernten', 'GJSchlehe')
				]
			},
			{
				slug: 'fruehjahr',
				nameDe: 'Pflanzung im Frühjahr (Container)',
				steps: [
					step('PLANT_OUT', 'BED', fixed('03-01', '04-30'), 'Schlehe pflanzen', 'UtopiaSchlehe', START),
					step('HARVEST', 'BED', fixed('10-15', '12-15'), 'Schlehen nach dem ersten Frost ernten', 'GJSchlehe')
				]
			}
		]
	},
	{
		slug: 'paprika',
		minTempC: 8,
		nameDe: 'Paprika',
		nameLat: 'Capsicum annuum',
		family: 'nachtschatten',
		feedingType: 'HEAVY',
		lifecycle: 'ANNUAL',
		rowSpacingCm: 40,
		inRowSpacingCm: 40,
		careDe: 'Keimt bei 25–28 °C, sehr hell stellen. Pikieren, sobald das zweite Blattpaar da ist.',
		storageDe: 'Kälteempfindlich – nicht in den Kühlschrank.',
		outdoor: true,
		greenhouse: true,
		germTempMinC: 25,
		germTempMaxC: 28,
		heightMinCm: 50,
		heightMaxCm: 100,
		wikiTitle: 'Paprika',
		sourceRef: 'BZfE, Utopia, VZ, Praxis',
		routes: [
			{
				slug: 'gewaechshaus',
				nameDe: 'Vorkultur Fensterbank → Gewächshaus',
				isDefault: true,
				steps: [
					step('PRESOW', 'WINDOWSILL', lf('03-01', '03-15'), 'Paprika auf der Fensterbank säen', 'BZfE, Utopia'),
					step('PRICK_OUT', 'WINDOWSILL', after(21, 28), 'Paprika pikieren', 'Utopia'),
					step('PLANT_OUT', 'GREENHOUSE', lf('04-25', '05-15'), 'Paprika ins Gewächshaus pflanzen', 'Plantura', START),
					step('HARVEST', 'GREENHOUSE', lf('07-25', '09-30'), 'Paprika ernten', 'BZfE, Utopia', END)
				]
			},
			{
				slug: 'freiland',
				nameDe: 'Vorkultur Fensterbank → Freiland',
				steps: [
					step('PRESOW', 'WINDOWSILL', lf('03-01', '03-15'), 'Paprika auf der Fensterbank säen', 'BZfE, Utopia'),
					step('PRICK_OUT', 'WINDOWSILL', after(21, 28), 'Paprika pikieren', 'Utopia'),
					step('HARDEN_OFF', 'WINDOWSILL', lf('05-01', '05-14'), 'Paprika abhärten', 'Praxis'),
					step('PLANT_OUT', 'BED', lf('05-15', '06-05'), 'Paprika auspflanzen', 'BZfE', START),
					step('HARVEST', 'BED', lf('07-25', '09-30'), 'Paprika ernten', 'BZfE', END)
				]
			}
		]
	},
	{
		slug: 'chili',
		minTempC: 8,
		nameDe: 'Chili',
		nameLat: 'Capsicum spp.',
		family: 'nachtschatten',
		feedingType: 'HEAVY',
		lifecycle: 'ANNUAL',
		rowSpacingCm: 40,
		inRowSpacingCm: 40,
		toxicityLevel: 'CAUTION',
		toxicityDe: 'Capsaicin reizt Haut, Augen und Schleimhäute – beim Schneiden Handschuhe tragen.',
		careDe: 'Sehr lange Entwicklungszeit (oft über 100 Tage bis zur Ernte): früh säen, bei 25–28 °C keimen lassen, viel Licht.',
		storageDe: 'Trocknen, einlegen oder einfrieren.',
		outdoor: true,
		greenhouse: true,
		germTempMinC: 25,
		germTempMaxC: 28,
		heightMinCm: 50,
		heightMaxCm: 100,
		wikiTitle: 'Chili',
		sourceRef: 'Plantura, Utopia, Praxis',
		routes: [
			{
				slug: 'gewaechshaus',
				nameDe: 'Vorkultur Fensterbank → Gewächshaus',
				isDefault: true,
				steps: [
					step('PRESOW', 'WINDOWSILL', lf('01-15', '02-28'), 'Chili auf der Fensterbank säen', 'Plantura, Utopia'),
					step('PRICK_OUT', 'WINDOWSILL', after(21, 28), 'Chili pikieren', 'Utopia'),
					step('PLANT_OUT', 'GREENHOUSE', lf('04-15', '05-15'), 'Chili ins Gewächshaus pflanzen', 'Plantura', START),
					step('HARVEST', 'GREENHOUSE', ff('08-01', '10-31'), 'Chili ernten', 'Plantura', END)
				]
			},
			{
				slug: 'freiland',
				nameDe: 'Vorkultur Fensterbank → Freiland',
				steps: [
					step('PRESOW', 'WINDOWSILL', lf('01-15', '02-28'), 'Chili auf der Fensterbank säen', 'Plantura, Utopia'),
					step('PRICK_OUT', 'WINDOWSILL', after(21, 28), 'Chili pikieren', 'Utopia'),
					step('PLANT_OUT', 'BED', lf('05-15', '06-05'), 'Chili auspflanzen', 'Plantura', START),
					step('HARVEST', 'BED', ff('08-01', '10-15'), 'Chili ernten', 'Plantura', END)
				]
			}
		]
	},
	{
		slug: 'phacelia',
		nameDe: 'Phacelia',
		nameLat: 'Phacelia tanacetifolia',
		family: 'raublatt',
		feedingType: 'NONE',
		lifecycle: 'ANNUAL',
		careDe:
			'Gründüngung und Bienenweide, mit keiner Gemüsefamilie verwandt – passt in jede Fruchtfolge. Etwa 5 g/m². Friert im Winter ab, Reste liegen lassen.',
		isGreenManure: true,
		outdoor: true,
		heightMinCm: 60,
		heightMaxCm: 80,
		wikiTitle: 'Rainfarn-Phazelie',
		sourceRef: 'BayWa, Praxis',
		routes: [
			{
				slug: 'spaetsommer',
				nameDe: 'Gründüngung nach der Ernte',
				isDefault: true,
				steps: [
					step('DIRECT_SOW', 'BED', lf('08-01', '09-30'), 'Phacelia als Gründüngung säen', 'BayWa', START),
					step('CLEAR', 'BED', ff('11-01', '12-31'), 'Phacelia abfrieren lassen, Reste liegen lassen', 'Praxis', END)
				]
			},
			{
				slug: 'fruehjahr',
				nameDe: 'Frühjahrssaat',
				steps: [
					step('DIRECT_SOW', 'BED', lf('04-01', '05-31'), 'Phacelia säen', 'BayWa', START),
					step('CLEAR', 'BED', after(56, 70), 'Phacelia nach der Blüte umknicken', 'Praxis', END)
				]
			}
		]
	},
	{
		slug: 'gelbsenf',
		nameDe: 'Gelbsenf',
		nameLat: 'Sinapis alba',
		family: 'kreuzbluetler',
		feedingType: 'NONE',
		lifecycle: 'ANNUAL',
		careDe:
			'Schnelle Gründüngung (4–5 Wochen). Kreuzblütler: nicht säen, wenn in den letzten 3 Jahren Radieschen oder Kohl im Beet standen (Kohlhernie). Friert im Winter ab.',
		isGreenManure: true,
		outdoor: true,
		heightMinCm: 60,
		heightMaxCm: 120,
		wikiTitle: 'Weißer Senf',
		sourceRef: 'selbst, Praxis',
		routes: [
			{
				slug: 'herbst',
				nameDe: 'Gründüngung nach der Ernte',
				isDefault: true,
				steps: [
					step('DIRECT_SOW', 'BED', lf('08-01', '10-05'), 'Gelbsenf als Gründüngung säen', 'selbst', START),
					step('CLEAR', 'BED', ff('11-15', '12-31'), 'Gelbsenf abfrieren lassen, Reste liegen lassen', 'selbst', END)
				]
			}
		]
	},
	{
		slug: 'zucchini',
		minTempC: 5,
		nameDe: 'Zucchini',
		nameLat: 'Cucurbita pepo subsp. pepo',
		family: 'kuerbis',
		feedingType: 'HEAVY',
		lifecycle: 'ANNUAL',
		rowSpacingCm: 140,
		inRowSpacingCm: 140,
		toxicityLevel: 'CAUTION',
		toxicityDe: 'Bitter schmeckende Früchte nicht essen: Cucurbitine können schwere Magen-Darm-Vergiftungen auslösen (v. a. nach Rückkreuzung mit Zierkürbis).',
		careDe: 'Frostempfindlich, erst nach den Eisheiligen auspflanzen. Früchte mit 15–20 cm ernten, dann trägt die Pflanze weiter. Kompost 4–5 l/m² vor dem Pflanzen, ab Fruchtansatz alle 2 Wochen nachdüngen. Düngung: Kompost 4–5 l/m² vor dem Pflanzen, ab Fruchtansatz alle 2 Wochen flüssig nachdüngen.',
		storageDe: 'Im Kühlschrank etwa eine Woche haltbar. Nicht neben Tomaten oder Äpfeln lagern (ethylenempfindlich).',
		defaultSourcing: 'SEED',
		outdoor: true,
		heightMinCm: 50,
		heightMaxCm: 80,
		wikiTitle: 'Zucchini',
		sourceRef: 'BZfE, Praxis',
		routes: [
			{
				slug: 'vorkultur',
				nameDe: 'Vorkultur → Pflanzung',
				isDefault: true,
				steps: [
					step('PRESOW', 'WINDOWSILL', lf('04-15', '05-05'), 'Zucchini vorziehen', 'BZfE'),
					step('PLANT_OUT', 'BED', lf('05-15', '06-10'), 'Zucchini auspflanzen', 'BZfE', START),
					step('HARVEST', 'BED', lf('07-01', '09-30'), 'Zucchini ernten', 'BZfE', END)
				]
			},
			{
				slug: 'direktsaat',
				nameDe: 'Direktsaat',
				steps: [
					step('DIRECT_SOW', 'BED', lf('05-15', '06-10'), 'Zucchini ins Beet säen', 'BZfE', START),
					step('HARVEST', 'BED', lf('07-15', '09-30'), 'Zucchini ernten', 'BZfE', END)
				]
			}
		]
	},
	{
		slug: 'kuerbis',
		minTempC: 5,
		nameDe: 'Kürbis',
		nameLat: 'Cucurbita maxima',
		family: 'kuerbis',
		feedingType: 'HEAVY',
		lifecycle: 'ANNUAL',
		rowSpacingCm: 150,
		inRowSpacingCm: 150,
		toxicityLevel: 'CAUTION',
		toxicityDe: 'Speisekürbis essbar; bitter schmeckende Früchte (Cucurbitine) nicht essen. Zierkürbisse sind giftig.',
		careDe: 'Starkzehrer, gedeiht gut am Komposthaufen. Pro Pflanze 2–4 Früchte stehen lassen. Erntereif, wenn der Stiel verholzt und die Frucht hohl klingt. Düngung: Kompost 5–6 l/m² oder Mist vor dem Pflanzen, im Sommer 1–2× flüssig nachdüngen.',
		storageDe: 'Einige Wochen bei 20 °C nachreifen lassen, dann kühl (10–15 °C) und trocken lagern – mehrere Monate haltbar.',
		defaultSourcing: 'SEED',
		outdoor: true,
		heightMinCm: 30,
		heightMaxCm: 60,
		wikiTitle: 'Riesen-Kürbis',
		sourceRef: 'BZfE, Praxis',
		routes: [
			{
				slug: 'vorkultur',
				nameDe: 'Vorkultur → Pflanzung',
				isDefault: true,
				steps: [
					step('PRESOW', 'WINDOWSILL', lf('04-15', '05-05'), 'Kürbis vorziehen', 'BZfE'),
					step('PLANT_OUT', 'BED', lf('05-15', '06-05'), 'Kürbis auspflanzen', 'BZfE', START),
					step('HARVEST', 'BED', ff('08-25', '10-10'), 'Kürbis vor dem ersten Frost ernten', 'BZfE', END)
				]
			}
		]
	},
	{
		slug: 'buschbohne',
		minTempC: 5,
		nameDe: 'Buschbohne',
		nameLat: 'Phaseolus vulgaris var. nanus',
		family: 'huelsenfruechtler',
		feedingType: 'LIGHT',
		lifecycle: 'ANNUAL',
		rowSpacingCm: 45,
		inRowSpacingCm: 7,
		toxicityLevel: 'CAUTION',
		toxicityDe: 'Roh giftig (Phasin) – auch für Hunde und Katzen. Nur gekocht essen, mindestens 10 Minuten.',
		careDe: 'Frostempfindlich, erst ab 10 °C Bodentemperatur säen. In Horsten oder Reihen, 2–3 cm tief. Bindet Stickstoff – kaum Dünger nötig. Düngung: Kaum nötig: bindet Stickstoff selbst; Kompost 1–2 l/m² genügt.',
		storageDe: 'Frisch im Kühlschrank 2–3 Tage. Blanchiert einfrieren oder einkochen.',
		defaultSourcing: 'SEED',
		outdoor: true,
		germTempMinC: 15,
		germTempMaxC: 25,
		minSoilTempSowC: 10,
		heightMinCm: 30,
		heightMaxCm: 50,
		wikiTitle: 'Gartenbohne',
		sourceRef: 'BZfE, Praxis',
		routes: [
			{
				slug: 'direktsaat',
				nameDe: 'Direktsaat',
				isDefault: true,
				steps: [
					step('DIRECT_SOW', 'BED', lf('05-10', '07-15'), 'Buschbohnen säen', 'BZfE', START),
					step('HARVEST', 'BED', after(60, 90), 'Buschbohnen ernten', 'BZfE', END)
				]
			}
		]
	},
	{
		slug: 'stangenbohne',
		minTempC: 5,
		nameDe: 'Stangenbohne',
		nameLat: 'Phaseolus vulgaris var. vulgaris',
		family: 'huelsenfruechtler',
		feedingType: 'LIGHT',
		lifecycle: 'ANNUAL',
		rowSpacingCm: 80,
		inRowSpacingCm: 80,
		toxicityLevel: 'CAUTION',
		toxicityDe: 'Roh giftig (Phasin) – auch für Hunde und Katzen. Nur gekocht essen, mindestens 10 Minuten.',
		careDe: 'Je Stange 6–8 Bohnen im Kreis legen. Stangen 2,5 m hoch. Hohe Kultur an den Nordrand des Beetes setzen. Düngung: Kaum nötig: bindet Stickstoff selbst; Kompost 1–2 l/m² genügt.',
		storageDe: 'Frisch im Kühlschrank 2–3 Tage. Blanchiert einfrieren oder einkochen.',
		defaultSourcing: 'SEED',
		outdoor: true,
		germTempMinC: 15,
		germTempMaxC: 25,
		minSoilTempSowC: 10,
		heightMinCm: 200,
		heightMaxCm: 300,
		wikiTitle: 'Gartenbohne',
		sourceRef: 'BZfE, Praxis',
		routes: [
			{
				slug: 'direktsaat',
				nameDe: 'Direktsaat',
				isDefault: true,
				steps: [
					step('DIRECT_SOW', 'BED', lf('05-15', '07-05'), 'Stangenbohnen säen', 'BZfE', START),
					step('HARVEST', 'BED', after(70, 120), 'Stangenbohnen ernten', 'BZfE', END)
				]
			}
		]
	},
	{
		slug: 'erbse',
		nameDe: 'Erbse',
		nameLat: 'Pisum sativum',
		family: 'huelsenfruechtler',
		feedingType: 'LIGHT',
		lifecycle: 'ANNUAL',
		rowSpacingCm: 40,
		inRowSpacingCm: 4,
		toxicityLevel: 'NONE',
		toxicityDe: 'Unbedenklich. Samen der Duftwicke (Zierpflanze) nicht verwechseln – die ist giftig.',
		careDe: 'Verträgt leichten Frost. Erbsen sind mit sich selbst unverträglich: 4–5 Jahre Anbaupause. Düngung: Keine Düngung nötig, bindet Stickstoff; höchstens etwas Kompost.',
		storageDe: 'Frisch rasch verbrauchen – der Zucker wird schnell zu Stärke. Blanchiert einfrieren.',
		defaultSourcing: 'SEED',
		outdoor: true,
		heightMinCm: 50,
		heightMaxCm: 150,
		wikiTitle: 'Erbse',
		sourceRef: 'BZfE, Praxis',
		routes: [
			{
				slug: 'direktsaat',
				nameDe: 'Direktsaat',
				isDefault: true,
				steps: [
					step('DIRECT_SOW', 'BED', lf('03-15', '06-15'), 'Erbsen säen', 'BZfE', START),
					step('HARVEST', 'BED', after(60, 90), 'Erbsen ernten', 'BZfE', END)
				]
			}
		]
	},
	{
		slug: 'kohlrabi',
		nameDe: 'Kohlrabi',
		nameLat: 'Brassica oleracea var. gongylodes',
		family: 'kreuzbluetler',
		feedingType: 'MEDIUM',
		lifecycle: 'ANNUAL',
		rowSpacingCm: 30,
		inRowSpacingCm: 25,
		toxicityLevel: 'NONE',
		toxicityDe: 'Unbedenklich.',
		careDe: 'Kohlhernie: nicht nach anderen Kreuzblütlern (Kohl, Radieschen, Rucola) – 4 Jahre Pause. Gleichmäßig gießen. Düngung: Kompost 3 l/m² vor dem Pflanzen; gleichmäßig gießen, sonst platzen die Knollen.',
		storageDe: 'Ohne Blätter im Kühlschrank 1–2 Wochen.',
		defaultSourcing: 'SEEDLING',
		outdoor: true,
		heightMinCm: 25,
		heightMaxCm: 40,
		wikiTitle: 'Kohlrabi',
		sourceRef: 'BZfE, Praxis',
		routes: [
			{
				slug: 'pflanzung',
				nameDe: 'Vorkultur → Pflanzung',
				isDefault: true,
				steps: [
					step('PRESOW', 'WINDOWSILL', lf('03-01', '04-15'), 'Kohlrabi vorziehen', 'BZfE'),
					step('PLANT_OUT', 'BED', lf('04-25', '06-15'), 'Kohlrabi pflanzen', 'BZfE', START),
					step('HARVEST', 'BED', after(45, 60), 'Kohlrabi ernten', 'BZfE', END)
				]
			},
			{
				slug: 'direktsaat',
				nameDe: 'Direktsaat',
				steps: [
					step('DIRECT_SOW', 'BED', lf('04-01', '07-15'), 'Kohlrabi säen', 'BZfE', START),
					step('HARVEST', 'BED', after(60, 90), 'Kohlrabi ernten', 'BZfE', END)
				]
			}
		]
	},
	{
		slug: 'rote-bete',
		nameDe: 'Rote Bete',
		nameLat: 'Beta vulgaris subsp. vulgaris var. conditiva',
		family: 'fuchsschwanz',
		feedingType: 'MEDIUM',
		lifecycle: 'ANNUAL',
		rowSpacingCm: 30,
		inRowSpacingCm: 10,
		toxicityLevel: 'NONE',
		toxicityDe: 'Unbedenklich. Färbt Urin rot – harmlos.',
		careDe: 'Samenknäuel ergeben mehrere Pflanzen: auf 10 cm vereinzeln. Düngung: Kompost 2–3 l/m² vor der Saat, kein frischer Mist.',
		storageDe: 'Laub abdrehen (nicht schneiden), in feuchtem Sand kühl lagern – mehrere Monate.',
		defaultSourcing: 'SEED',
		outdoor: true,
		heightMinCm: 25,
		heightMaxCm: 40,
		wikiTitle: 'Rote Bete',
		sourceRef: 'BZfE, Praxis',
		routes: [
			{
				slug: 'direktsaat',
				nameDe: 'Direktsaat',
				isDefault: true,
				steps: [
					step('DIRECT_SOW', 'BED', lf('03-15', '07-05'), 'Rote Bete säen', 'BZfE', START),
					step('HARVEST', 'BED', after(90, 120), 'Rote Bete ernten', 'BZfE', END)
				]
			}
		]
	},
	{
		slug: 'lauch',
		nameDe: 'Lauch',
		nameLat: 'Allium porrum',
		family: 'lauch',
		feedingType: 'HEAVY',
		lifecycle: 'ANNUAL',
		rowSpacingCm: 40,
		inRowSpacingCm: 15,
		toxicityLevel: 'CAUTION',
		toxicityDe: 'Für Menschen unbedenklich; für Hunde und Katzen giftig (Schwefelverbindungen, Blutarmut).',
		careDe: 'Pflanzen in 15 cm tiefe Rillen setzen und anhäufeln – so wird der Schaft weiß. Herbst- und Wintersorten bleiben bis zum Frühjahr im Beet. Düngung: Kompost 4–5 l/m² vor dem Pflanzen, im Sommer 1× nachdüngen.',
		storageDe: 'Im Beet stehen lassen und bei Bedarf ernten; im Kühlschrank 1–2 Wochen.',
		defaultSourcing: 'SEEDLING',
		outdoor: true,
		heightMinCm: 40,
		heightMaxCm: 70,
		wikiTitle: 'Porree',
		sourceRef: 'BZfE, TFA, Praxis',
		routes: [
			{
				slug: 'herbst',
				nameDe: 'Herbstlauch',
				isDefault: true,
				steps: [
					step('PRESOW', 'WINDOWSILL', lf('03-15', '04-05'), 'Lauch vorziehen', 'BZfE'),
					step('PLANT_OUT', 'BED', lf('05-25', '06-30'), 'Lauch pflanzen', 'BZfE', START),
					step('CARE', 'BED', sincePlanting(30, 45), 'Lauch anhäufeln', 'Praxis'),
					step('HARVEST', 'BED', ff('08-25', '12-31'), 'Lauch ernten', 'BZfE', END)
				]
			}
		]
	},
	{
		slug: 'knoblauch',
		nameDe: 'Knoblauch',
		nameLat: 'Allium sativum',
		family: 'lauch',
		feedingType: 'MEDIUM',
		lifecycle: 'ANNUAL',
		rowSpacingCm: 20,
		inRowSpacingCm: 15,
		toxicityLevel: 'CAUTION',
		toxicityDe: 'Für Menschen unbedenklich; für Hunde und Katzen giftig (Schwefelverbindungen, Blutarmut).',
		careDe: 'Zehen 5 cm tief, Spitze nach oben. Herbstpflanzung bringt größere Knollen. Erntereif, wenn ein Drittel des Laubs vergilbt ist. Düngung: Kompost 2 l/m² vor dem Stecken, kein frischer Mist.',
		storageDe: 'Einige Tage luftig trocknen, dann trocken und kühl lagern – mehrere Monate.',
		defaultSourcing: 'SETS',
		outdoor: true,
		heightMinCm: 40,
		heightMaxCm: 80,
		wikiTitle: 'Knoblauch',
		sourceRef: 'BZfE, TFA, Praxis',
		routes: [
			{
				slug: 'herbst',
				nameDe: 'Herbstpflanzung',
				isDefault: true,
				steps: [
					step('PLANT_OUT', 'BED', fixed('09-15', '11-15'), 'Knoblauch stecken', 'Praxis', START),
					step('HARVEST', 'BED', after(210, 250), 'Knoblauch ernten', 'Praxis', END)
				]
			},
			{
				slug: 'fruehjahr',
				nameDe: 'Frühjahrspflanzung',
				steps: [
					step('PLANT_OUT', 'BED', lf('03-01', '04-30'), 'Knoblauch stecken', 'BZfE', START),
					step('HARVEST', 'BED', lf('07-15', '08-31'), 'Knoblauch ernten', 'Praxis', END)
				]
			}
		]
	},
	{
		slug: 'mangold',
		nameDe: 'Mangold',
		nameLat: 'Beta vulgaris subsp. vulgaris var. flavescens',
		family: 'fuchsschwanz',
		feedingType: 'MEDIUM',
		lifecycle: 'ANNUAL',
		rowSpacingCm: 40,
		inRowSpacingCm: 30,
		toxicityLevel: 'NONE',
		toxicityDe: 'Unbedenklich. Enthält Oxalsäure – bei Nierensteinen nur in Maßen.',
		careDe: 'Immer nur die äußeren Blätter ernten, das Herz wächst nach. Zweijährig, wird aber einjährig kultiviert. Düngung: Kompost 3 l/m² vor der Saat, im Sommer 1× nachdüngen.',
		storageDe: 'Im Kühlschrank 2–3 Tage. Blanchiert einfrieren.',
		defaultSourcing: 'SEED',
		outdoor: true,
		heightMinCm: 40,
		heightMaxCm: 60,
		wikiTitle: 'Mangold',
		sourceRef: 'BZfE, Praxis',
		routes: [
			{
				slug: 'direktsaat',
				nameDe: 'Direktsaat',
				isDefault: true,
				steps: [
					step('DIRECT_SOW', 'BED', lf('04-15', '05-31'), 'Mangold säen', 'BZfE', START),
					step('HARVEST', 'BED', ff('07-01', '10-31'), 'Mangold ernten', 'BZfE', END)
				]
			}
		]
	},
	{
		slug: 'spinat',
		nameDe: 'Spinat',
		nameLat: 'Spinacia oleracea',
		family: 'fuchsschwanz',
		feedingType: 'MEDIUM',
		lifecycle: 'ANNUAL',
		rowSpacingCm: 15,
		inRowSpacingCm: 10,
		toxicityLevel: 'NONE',
		toxicityDe: 'Unbedenklich. Gekocht nicht lange warmhalten (Nitrat → Nitrit).',
		careDe: 'Schießt bei langen Tagen und Hitze: im Frühjahr und Herbst säen. Gute Vor- und Nachkultur. Düngung: Kompost 2 l/m² vor der Saat, nicht überdüngen (Nitrat).',
		storageDe: 'Rasch verbrauchen; blanchiert einfrieren.',
		defaultSourcing: 'SEED',
		outdoor: true,
		heightMinCm: 15,
		heightMaxCm: 30,
		wikiTitle: 'Spinat',
		sourceRef: 'BZfE, Praxis',
		routes: [
			{
				slug: 'fruehjahr',
				nameDe: 'Frühjahrssaat',
				isDefault: true,
				steps: [
					step('DIRECT_SOW', 'BED', lf('03-01', '04-15'), 'Spinat säen', 'BZfE', START),
					step('HARVEST', 'BED', after(45, 60), 'Spinat ernten', 'BZfE', END)
				]
			},
			{
				slug: 'herbst',
				nameDe: 'Herbstsaat',
				steps: [
					step('DIRECT_SOW', 'BED', ff('08-01', '09-15'), 'Spinat säen', 'BZfE', START),
					step('HARVEST', 'BED', after(45, 60), 'Spinat ernten', 'BZfE', END)
				]
			}
		]
	},
	{
		slug: 'kopfkohl',
		nameDe: 'Kopfkohl (Weiß-/Rotkohl)',
		nameLat: 'Brassica oleracea var. capitata',
		family: 'kreuzbluetler',
		feedingType: 'HEAVY',
		lifecycle: 'ANNUAL',
		rowSpacingCm: 60,
		inRowSpacingCm: 50,
		toxicityLevel: 'NONE',
		toxicityDe: 'Unbedenklich.',
		careDe: 'Starkzehrer. Kohlhernie: 4 Jahre keine Kreuzblütler auf dem Beet. Gegen Kohlweißling Kulturschutznetz. Düngung: Kompost 5 l/m² oder Mist im Herbst davor, im Sommer 1–2× nachdüngen.',
		storageDe: 'Lagerkohl hält kühl und feucht (Keller) mehrere Monate.',
		defaultSourcing: 'SEEDLING',
		outdoor: true,
		heightMinCm: 40,
		heightMaxCm: 60,
		wikiTitle: 'Kopfkohl',
		sourceRef: 'BZfE, Praxis',
		routes: [
			{
				slug: 'herbst',
				nameDe: 'Herbst- und Lagerkohl',
				isDefault: true,
				steps: [
					step('PRESOW', 'WINDOWSILL', lf('02-25', '03-31'), 'Kohl vorziehen', 'BZfE'),
					step('PLANT_OUT', 'BED', lf('05-01', '05-31'), 'Kohl pflanzen', 'BZfE', START),
					step('HARVEST', 'BED', ff('09-25', '11-30'), 'Kohl ernten', 'BZfE', END)
				]
			}
		]
	},
	{
		slug: 'rhabarber',
		nameDe: 'Rhabarber',
		nameLat: 'Rheum rhabarbarum',
		family: 'knoeterich',
		feedingType: 'HEAVY',
		lifecycle: 'PERENNIAL',
		lifespanYears: 10,
		rowSpacingCm: 120,
		inRowSpacingCm: 120,
		toxicityLevel: 'CAUTION',
		toxicityDe: 'Nur die Stiele essen: Blätter enthalten viel Oxalsäure (Übelkeit, Nierenbelastung) – auch für Haustiere.',
		careDe: 'Bleibt 8–10 Jahre am Platz. Im ersten Jahr nicht ernten. Nur bis Johanni (24. Juni) ernten, Blütenstände ausbrechen. Düngung: Kompost 5 l/m² im Frühjahr, nach der Ernte nochmals 3 l/m².',
		storageDe: 'Im Kühlschrank 1 Woche; geschnitten einfrieren.',
		defaultSourcing: 'SEEDLING',
		outdoor: true,
		heightMinCm: 60,
		heightMaxCm: 100,
		wikiTitle: 'Rhabarber',
		sourceRef: 'BZfE, Praxis',
		routes: [
			{
				slug: 'herbst',
				nameDe: 'Pflanzung im Herbst',
				isDefault: true,
				steps: [
					step('PLANT_OUT', 'BED', fixed('10-01', '11-30'), 'Rhabarber pflanzen', 'BZfE', START),
					step('HARVEST', 'BED', fixed('04-20', '06-24'), 'Rhabarber ernten', 'BZfE')
				]
			},
			{
				slug: 'fruehjahr',
				nameDe: 'Pflanzung im Frühjahr',
				steps: [
					step('PLANT_OUT', 'BED', fixed('03-01', '03-31'), 'Rhabarber pflanzen', 'BZfE', START),
					step('HARVEST', 'BED', fixed('04-20', '06-24'), 'Rhabarber ernten', 'BZfE')
				]
			}
		]
	},
	{
		slug: 'rucola',
		nameDe: 'Rucola',
		nameLat: 'Eruca vesicaria subsp. sativa',
		family: 'kreuzbluetler',
		feedingType: 'LIGHT',
		lifecycle: 'ANNUAL',
		rowSpacingCm: 15,
		inRowSpacingCm: 2,
		toxicityLevel: 'NONE',
		toxicityDe: 'Unbedenklich.',
		careDe: 'Alle 3–4 Wochen nachsäen. Erdflöhe: Boden feucht halten oder Netz. Kreuzblütler – Fruchtfolge mit Kohl beachten. Düngung: Kaum nötig; nicht überdüngen (Nitrat).',
		storageDe: 'Im Kühlschrank 2–3 Tage.',
		defaultSourcing: 'SEED',
		outdoor: true,
		heightMinCm: 20,
		heightMaxCm: 40,
		wikiTitle: 'Garten-Senfrauke',
		sourceRef: 'BZfE, Praxis',
		routes: [
			{
				slug: 'direktsaat',
				nameDe: 'Direktsaat',
				isDefault: true,
				steps: [
					step('DIRECT_SOW', 'BED', lf('04-01', '09-05'), 'Rucola säen', 'BZfE', START),
					step('HARVEST', 'BED', after(30, 45), 'Rucola ernten', 'BZfE', END)
				]
			}
		]
	},
	{
		slug: 'johannisbeere',
		nameDe: 'Johannisbeere',
		nameLat: 'Ribes rubrum / Ribes nigrum',
		family: 'stachelbeer',
		feedingType: 'MEDIUM',
		lifecycle: 'PERENNIAL',
		lifespanYears: 15,
		rowSpacingCm: 150,
		inRowSpacingCm: 100,
		toxicityLevel: 'NONE',
		toxicityDe: 'Alle Teile unbedenklich, auch für Haustiere.',
		careDe: 'Etwas tiefer pflanzen als im Topf. Nach der Ernte die ältesten Triebe bodennah entfernen, 8–10 Triebe stehen lassen. Düngung: März 50–70 g org. Beerendünger je Strauch, mulchen.',
		storageDe: 'Rispen im Kühlschrank 2–3 Tage; gut einzufrieren, zu Saft oder Gelee.',
		defaultSourcing: 'SEEDLING',
		outdoor: true,
		heightMinCm: 120,
		heightMaxCm: 150,
		wikiTitle: 'Rote Johannisbeere',
		sourceRef: 'BZfE, Praxis',
		routes: [
			{
				slug: 'herbst',
				nameDe: 'Pflanzung im Herbst',
				isDefault: true,
				steps: [
					step('PLANT_OUT', 'BED', fixed('10-01', '11-30'), 'Johannisbeeren pflanzen', 'BZfE', START),
					step('PRUNE', 'BED', fixed('08-01', '08-31'), 'Johannisbeeren auslichten', 'Praxis'),
					step('HARVEST', 'BED', fixed('07-01', '08-15'), 'Johannisbeeren ernten', 'BZfE')
				]
			}
		]
	},
	{
		slug: 'stachelbeere',
		nameDe: 'Stachelbeere',
		nameLat: 'Ribes uva-crispa',
		family: 'stachelbeer',
		feedingType: 'MEDIUM',
		lifecycle: 'PERENNIAL',
		lifespanYears: 15,
		rowSpacingCm: 150,
		inRowSpacingCm: 200,
		toxicityLevel: 'NONE',
		toxicityDe: 'Alle Teile unbedenklich; Stacheln – Handschuhe tragen.',
		careDe: 'Mehltau-resistente Sorten wählen. Luftiger Standort und Auslichten nach der Ernte beugen Mehltau vor. Düngung: März 50–70 g org. Beerendünger je Strauch, mulchen.',
		storageDe: 'Im Kühlschrank 1 Woche; einkochen oder einfrieren.',
		defaultSourcing: 'SEEDLING',
		outdoor: true,
		heightMinCm: 80,
		heightMaxCm: 120,
		wikiTitle: 'Stachelbeere',
		sourceRef: 'BZfE, Praxis',
		routes: [
			{
				slug: 'herbst',
				nameDe: 'Pflanzung im Herbst',
				isDefault: true,
				steps: [
					step('PLANT_OUT', 'BED', fixed('10-01', '11-30'), 'Stachelbeeren pflanzen', 'BZfE', START),
					step('PRUNE', 'BED', fixed('08-01', '08-31'), 'Stachelbeeren auslichten', 'Praxis'),
					step('HARVEST', 'BED', fixed('06-20', '07-31'), 'Stachelbeeren ernten', 'BZfE')
				]
			}
		]
	},
	{
		slug: 'jostabeere',
		nameDe: 'Jostabeere',
		nameLat: 'Ribes × nidigrolaria',
		family: 'stachelbeer',
		feedingType: 'MEDIUM',
		lifecycle: 'PERENNIAL',
		lifespanYears: 15,
		rowSpacingCm: 200,
		inRowSpacingCm: 200,
		toxicityLevel: 'NONE',
		toxicityDe: 'Alle Teile unbedenklich, auch für Haustiere.',
		careDe: 'Kreuzung aus Schwarzer Johannisbeere und Stachelbeere, ohne Stacheln, robust gegen Mehltau. Wüchsig: im Winter auslichten. Düngung: März 70–100 g org. Beerendünger je Strauch, mulchen.',
		storageDe: 'Im Kühlschrank wenige Tage; zu Saft, Gelee oder einfrieren.',
		defaultSourcing: 'SEEDLING',
		outdoor: true,
		heightMinCm: 150,
		heightMaxCm: 200,
		wikiTitle: 'Jostabeere',
		sourceRef: 'Praxis',
		routes: [
			{
				slug: 'herbst',
				nameDe: 'Pflanzung im Herbst',
				isDefault: true,
				steps: [
					step('PLANT_OUT', 'BED', fixed('10-01', '11-30'), 'Jostabeeren pflanzen', 'Praxis', START),
					step('PRUNE', 'BED', fixed('02-01', '03-15'), 'Jostabeeren auslichten', 'Praxis'),
					step('HARVEST', 'BED', fixed('07-01', '07-31'), 'Jostabeeren ernten', 'Praxis')
				]
			}
		]
	},
	{
		slug: 'brombeere',
		nameDe: 'Brombeere',
		nameLat: 'Rubus sect. Rubus',
		family: 'rosen',
		feedingType: 'MEDIUM',
		lifecycle: 'PERENNIAL',
		lifespanYears: 15,
		rowSpacingCm: 200,
		inRowSpacingCm: 200,
		toxicityLevel: 'NONE',
		toxicityDe: 'Alle Teile unbedenklich; Stacheln – dornenlose Sorten wählen.',
		careDe: 'Wuchert über Ausläufer und Absenker: dornenlose Gartensorten wählen und Wildtriebe entfernen. Abgetragene Ruten im Spätwinter bodennah schneiden. Düngung: März/April 100 g org. Beerendünger je lfd. m, mulchen.',
		storageDe: 'Kaum lagerfähig: sofort verbrauchen oder einfrieren.',
		defaultSourcing: 'SEEDLING',
		outdoor: true,
		heightMinCm: 150,
		heightMaxCm: 300,
		wikiTitle: 'Brombeeren',
		sourceRef: 'BZfE, Praxis',
		routes: [
			{
				slug: 'herbst',
				nameDe: 'Pflanzung im Herbst',
				isDefault: true,
				steps: [
					step('PLANT_OUT', 'BED', fixed('10-01', '11-30'), 'Brombeeren pflanzen', 'BZfE', START),
					step('PRUNE', 'BED', fixed('02-15', '03-31'), 'Abgetragene Brombeerruten schneiden', 'Praxis'),
					step('HARVEST', 'BED', fixed('08-01', '10-31'), 'Brombeeren ernten', 'BZfE')
				]
			}
		]
	},
	{
		slug: 'heidelbeere',
		nameDe: 'Heidelbeere',
		nameLat: 'Vaccinium corymbosum',
		family: 'heidekraut',
		feedingType: 'LIGHT',
		lifecycle: 'PERENNIAL',
		lifespanYears: 20,
		rowSpacingCm: 200,
		inRowSpacingCm: 150,
		toxicityLevel: 'NONE',
		toxicityDe: 'Alle Teile unbedenklich, auch für Haustiere.',
		careDe: 'Braucht sauren Boden: Pflanzloch mit Rhododendronerde füllen oder im Kübel ziehen. Nur mit Regenwasser gießen. Zwei Sorten für bessere Befruchtung. Düngung: April 30–50 g Rhododendron- oder Beerendünger, kalkfrei; Rindenmulch.',
		storageDe: 'Im Kühlschrank 1–2 Wochen; gut einzufrieren.',
		defaultSourcing: 'SEEDLING',
		outdoor: true,
		heightMinCm: 100,
		heightMaxCm: 200,
		wikiTitle: 'Amerikanische Heidelbeere',
		sourceRef: 'BZfE, Praxis',
		routes: [
			{
				slug: 'herbst',
				nameDe: 'Pflanzung im Herbst',
				isDefault: true,
				steps: [
					step('PLANT_OUT', 'BED', fixed('10-01', '11-30'), 'Heidelbeeren pflanzen', 'BZfE', START),
					step('PRUNE', 'BED', fixed('02-15', '03-31'), 'Heidelbeeren auslichten', 'Praxis'),
					step('HARVEST', 'BED', fixed('07-15', '09-05'), 'Heidelbeeren ernten', 'BZfE')
				]
			}
		]
	},
	{
		slug: 'aronia',
		nameDe: 'Aronia',
		nameLat: 'Aronia melanocarpa',
		family: 'rosen',
		feedingType: 'LIGHT',
		lifecycle: 'PERENNIAL',
		lifespanYears: 20,
		rowSpacingCm: 150,
		inRowSpacingCm: 150,
		toxicityLevel: 'CAUTION',
		toxicityDe: 'Roh nur in kleinen Mengen: Samen enthalten wenig Amygdalin (Blausäure); verarbeitet unbedenklich.',
		careDe: 'Sehr robust und frosthart. Alle paar Jahre im Winter alte Triebe herausschneiden. Düngung: Kompost 2–3 l/m² im Frühjahr genügt.',
		storageDe: 'Im Kühlschrank 1–2 Wochen; zu Saft, Marmelade oder getrocknet.',
		defaultSourcing: 'SEEDLING',
		outdoor: true,
		heightMinCm: 150,
		heightMaxCm: 200,
		wikiTitle: 'Kahle Apfelbeere',
		sourceRef: 'Praxis',
		routes: [
			{
				slug: 'herbst',
				nameDe: 'Pflanzung im Herbst',
				isDefault: true,
				steps: [
					step('PLANT_OUT', 'BED', fixed('10-01', '11-30'), 'Aronia pflanzen', 'Praxis', START),
					step('PRUNE', 'BED', fixed('02-01', '03-15'), 'Aronia auslichten', 'Praxis'),
					step('HARVEST', 'BED', fixed('08-15', '09-30'), 'Aronia ernten', 'Praxis')
				]
			}
		]
	},
	{
		slug: 'apfel',
		nameDe: 'Apfel',
		nameLat: 'Malus domestica',
		family: 'rosen',
		feedingType: 'MEDIUM',
		lifecycle: 'PERENNIAL',
		lifespanYears: 30,
		rowSpacingCm: 300,
		inRowSpacingCm: 130,
		toxicityLevel: 'CAUTION',
		toxicityDe: 'Fruchtfleisch essbar; Kerne enthalten wenig Amygdalin – in Gartenmengen harmlos, nicht zerkauen.',
		careDe: 'Schwach wachsende Unterlage (M 9, M 26) wählen. Zweite Apfelsorte in der Nähe für die Befruchtung. Düngung: Kompost 3 l/m² auf die Baumscheibe im März, Baumscheibe frei halten.',
		storageDe: 'Lageräpfel kühl (2–4 °C) und feucht im Keller, mehrere Monate. Nicht neben Gemüse lagern (Ethylen).',
		defaultSourcing: 'SEEDLING',
		outdoor: true,
		heightMinCm: 200,
		heightMaxCm: 300,
		wikiTitle: 'Kulturapfel',
		sourceRef: 'BZfE, Praxis',
		routes: [
			{
				slug: 'herbst',
				nameDe: 'Pflanzung im Herbst',
				isDefault: true,
				steps: [
					step('PLANT_OUT', 'BED', fixed('10-15', '11-30'), 'Apfel pflanzen', 'BZfE', START),
					step('PRUNE', 'BED', fixed('02-01', '03-15'), 'Apfelbaum schneiden (Winterschnitt)', 'Praxis'),
					step('HARVEST', 'BED', fixed('08-15', '10-31'), 'Apfel ernten', 'Praxis')
				]
			}
		]
	},
	{
		slug: 'birne',
		nameDe: 'Birne',
		nameLat: 'Pyrus communis',
		family: 'rosen',
		feedingType: 'MEDIUM',
		lifecycle: 'PERENNIAL',
		lifespanYears: 30,
		rowSpacingCm: 300,
		inRowSpacingCm: 150,
		toxicityLevel: 'CAUTION',
		toxicityDe: 'Fruchtfleisch essbar; Kerne enthalten wenig Amygdalin – in Gartenmengen harmlos, nicht zerkauen.',
		careDe: 'Auf Quittenunterlage bleibt sie klein. Wärmebedürftiger als Apfel. Gitterrost: keinen Wacholder in der Nähe. Düngung: Kompost 3 l/m² auf die Baumscheibe im März, Baumscheibe frei halten.',
		storageDe: 'Kühl lagern und im Zimmer nachreifen lassen; Lagerbirnen bis Winter.',
		defaultSourcing: 'SEEDLING',
		outdoor: true,
		heightMinCm: 250,
		heightMaxCm: 350,
		wikiTitle: 'Birnen',
		sourceRef: 'BZfE, Praxis',
		routes: [
			{
				slug: 'herbst',
				nameDe: 'Pflanzung im Herbst',
				isDefault: true,
				steps: [
					step('PLANT_OUT', 'BED', fixed('10-15', '11-30'), 'Birne pflanzen', 'BZfE', START),
					step('PRUNE', 'BED', fixed('02-01', '03-15'), 'Birnbaum schneiden (Winterschnitt)', 'Praxis'),
					step('HARVEST', 'BED', fixed('08-01', '10-15'), 'Birne ernten', 'Praxis')
				]
			}
		]
	},
	{
		slug: 'kirsche',
		nameDe: 'Kirsche',
		nameLat: 'Prunus avium',
		family: 'rosen',
		feedingType: 'MEDIUM',
		lifecycle: 'PERENNIAL',
		lifespanYears: 30,
		rowSpacingCm: 300,
		inRowSpacingCm: 200,
		toxicityLevel: 'CAUTION',
		toxicityDe: 'Fruchtfleisch essbar; Kerne enthalten Amygdalin (Blausäure) – nicht zerbeißen, Hunde und Katzen fernhalten.',
		careDe: 'Schwach wachsende Unterlage (GiSelA 5). Sommerschnitt direkt nach der Ernte – Wunden heilen dann besser. Sauerkirschen sind selbstfruchtbar. Düngung: Kompost 3 l/m² auf die Baumscheibe im März, Baumscheibe frei halten.',
		storageDe: 'Kaum lagerfähig: im Kühlschrank 2–3 Tage, einkochen oder einfrieren.',
		defaultSourcing: 'SEEDLING',
		outdoor: true,
		heightMinCm: 250,
		heightMaxCm: 400,
		wikiTitle: 'Süßkirsche',
		sourceRef: 'BZfE, Praxis',
		routes: [
			{
				slug: 'herbst',
				nameDe: 'Pflanzung im Herbst',
				isDefault: true,
				steps: [
					step('PLANT_OUT', 'BED', fixed('10-15', '11-30'), 'Kirsche pflanzen', 'BZfE', START),
					step('PRUNE', 'BED', fixed('08-01', '08-31'), 'Kirsche nach der Ernte schneiden', 'Praxis'),
					step('HARVEST', 'BED', fixed('06-01', '07-31'), 'Kirsche ernten', 'BZfE')
				]
			}
		]
	},
	{
		slug: 'pflaume',
		nameDe: 'Pflaume',
		nameLat: 'Prunus domestica',
		family: 'rosen',
		feedingType: 'MEDIUM',
		lifecycle: 'PERENNIAL',
		lifespanYears: 30,
		rowSpacingCm: 200,
		inRowSpacingCm: 200,
		toxicityLevel: 'CAUTION',
		toxicityDe: 'Fruchtfleisch essbar; Kerne enthalten Amygdalin (Blausäure) – nicht zerbeißen, Hunde und Katzen fernhalten.',
		careDe: 'Gilt auch für Zwetschgen. Spindel auf schwacher Unterlage. Wurzelausläufer der Unterlage entfernen. Düngung: Kompost 3 l/m² auf die Baumscheibe im März, Baumscheibe frei halten.',
		storageDe: 'Im Kühlschrank wenige Tage; einkochen, einfrieren oder backen.',
		defaultSourcing: 'SEEDLING',
		outdoor: true,
		heightMinCm: 250,
		heightMaxCm: 350,
		wikiTitle: 'Pflaume',
		sourceRef: 'BZfE, Praxis',
		routes: [
			{
				slug: 'herbst',
				nameDe: 'Pflanzung im Herbst',
				isDefault: true,
				steps: [
					step('PLANT_OUT', 'BED', fixed('10-15', '11-30'), 'Pflaume pflanzen', 'BZfE', START),
					step('PRUNE', 'BED', fixed('08-15', '09-15'), 'Pflaumenbaum nach der Ernte auslichten', 'Praxis'),
					step('HARVEST', 'BED', fixed('08-01', '09-30'), 'Pflaume ernten', 'Praxis')
				]
			}
		]
	},
	{
		slug: 'mirabelle',
		nameDe: 'Mirabelle',
		nameLat: 'Prunus domestica subsp. syriaca',
		family: 'rosen',
		feedingType: 'MEDIUM',
		lifecycle: 'PERENNIAL',
		lifespanYears: 30,
		rowSpacingCm: 300,
		inRowSpacingCm: 300,
		toxicityLevel: 'CAUTION',
		toxicityDe: 'Fruchtfleisch essbar; Kerne enthalten Amygdalin (Blausäure) – nicht zerbeißen, Hunde und Katzen fernhalten.',
		careDe: 'Wärmeliebend, selbstfruchtbar. Wenig Schnitt nötig. Düngung: Kompost 3 l/m² auf die Baumscheibe im März, Baumscheibe frei halten.',
		storageDe: 'Kaum lagerfähig: rasch verbrauchen, einkochen oder einfrieren.',
		defaultSourcing: 'SEEDLING',
		outdoor: true,
		heightMinCm: 300,
		heightMaxCm: 400,
		wikiTitle: 'Mirabelle',
		sourceRef: 'Praxis',
		routes: [
			{
				slug: 'herbst',
				nameDe: 'Pflanzung im Herbst',
				isDefault: true,
				steps: [
					step('PLANT_OUT', 'BED', fixed('10-15', '11-30'), 'Mirabelle pflanzen', 'BZfE', START),
					step('PRUNE', 'BED', fixed('08-15', '09-15'), 'Mirabelle nach der Ernte auslichten', 'Praxis'),
					step('HARVEST', 'BED', fixed('08-01', '09-15'), 'Mirabelle ernten', 'Praxis')
				]
			}
		]
	},
	{
		slug: 'pfirsich',
		nameDe: 'Pfirsich',
		nameLat: 'Prunus persica',
		family: 'rosen',
		feedingType: 'MEDIUM',
		lifecycle: 'PERENNIAL',
		lifespanYears: 30,
		rowSpacingCm: 300,
		inRowSpacingCm: 300,
		toxicityLevel: 'CAUTION',
		toxicityDe: 'Fruchtfleisch essbar; Kerne enthalten Amygdalin (Blausäure) – nicht zerbeißen, Hunde und Katzen fernhalten.',
		careDe: 'Kräuselkrankheit: resistente Sorten wählen, regengeschützt pflanzen. Trägt am einjährigen Holz, daher jährlich schneiden. Düngung: Kompost 3 l/m² auf die Baumscheibe im März, Baumscheibe frei halten.',
		storageDe: 'Im Kühlschrank 2–3 Tage; einkochen.',
		defaultSourcing: 'SEEDLING',
		outdoor: true,
		heightMinCm: 250,
		heightMaxCm: 350,
		wikiTitle: 'Pfirsich',
		sourceRef: 'Praxis',
		routes: [
			{
				slug: 'herbst',
				nameDe: 'Pflanzung im Herbst',
				isDefault: true,
				steps: [
					step('PLANT_OUT', 'BED', fixed('10-15', '11-30'), 'Pfirsich pflanzen', 'BZfE', START),
					step('PRUNE', 'BED', fixed('03-15', '04-30'), 'Pfirsich zur Blüte schneiden', 'Praxis'),
					step('HARVEST', 'BED', fixed('07-15', '09-15'), 'Pfirsich ernten', 'Praxis')
				]
			}
		]
	},
	{
		slug: 'petersilie',
		nameDe: 'Petersilie',
		nameLat: 'Petroselinum crispum',
		family: 'doldenbluetler',
		feedingType: 'MEDIUM',
		lifecycle: 'ANNUAL',
		rowSpacingCm: 20,
		inRowSpacingCm: 5,
		toxicityLevel: 'NONE',
		toxicityDe: 'In Küchenmengen unbedenklich. Nicht mit Hundspetersilie verwechseln (giftig).',
		careDe: 'Keimt langsam (3–4 Wochen). Zweijährig: im 2. Jahr schießt sie. Mit sich selbst unverträglich – jedes Jahr neuer Platz. Düngung: Kompost 2 l/m² vor der Saat.',
		storageDe: 'Frisch in Wasser; gehackt einfrieren.',
		defaultSourcing: 'SEED',
		outdoor: true,
		heightMinCm: 20,
		heightMaxCm: 30,
		wikiTitle: 'Petersilie',
		sourceRef: 'BZfE, Praxis',
		routes: [
			{
				slug: 'direktsaat',
				nameDe: 'Direktsaat',
				isDefault: true,
				steps: [
					step('DIRECT_SOW', 'BED', lf('03-01', '05-31'), 'Petersilie säen', 'BZfE', START),
					step('HARVEST', 'BED', ff('05-15', '12-15'), 'Petersilie ernten', 'BZfE', END)
				]
			}
		]
	},
	{
		slug: 'schnittlauch',
		nameDe: 'Schnittlauch',
		nameLat: 'Allium schoenoprasum',
		family: 'lauch',
		feedingType: 'LIGHT',
		lifecycle: 'PERENNIAL',
		lifespanYears: 5,
		rowSpacingCm: 25,
		inRowSpacingCm: 20,
		toxicityLevel: 'CAUTION',
		toxicityDe: 'Für Menschen unbedenklich; für Hunde und Katzen in größeren Mengen giftig (Schwefelverbindungen).',
		careDe: 'Alle 3–4 Jahre teilen. Blüten sind essbar, aber zum Ernten der Halme Blütenknospen ausschneiden. Düngung: Kompost 2 l/m² im Frühjahr.',
		storageDe: 'Geschnitten einfrieren – trocknen lohnt nicht.',
		defaultSourcing: 'SEEDLING',
		outdoor: true,
		heightMinCm: 20,
		heightMaxCm: 40,
		wikiTitle: 'Schnittlauch',
		sourceRef: 'BZfE, Praxis',
		routes: [
			{
				slug: 'pflanzung',
				nameDe: 'Pflanzung',
				isDefault: true,
				steps: [
					step('PLANT_OUT', 'BED', fixed('04-01', '05-31'), 'Schnittlauch pflanzen', 'BZfE', START),
					step('HARVEST', 'BED', fixed('05-01', '11-15'), 'Schnittlauch ernten', 'BZfE')
				]
			}
		]
	},
	{
		slug: 'basilikum',
		minTempC: 8,
		nameDe: 'Basilikum',
		nameLat: 'Ocimum basilicum',
		family: 'lippenbluetler',
		feedingType: 'MEDIUM',
		lifecycle: 'ANNUAL',
		rowSpacingCm: 25,
		inRowSpacingCm: 25,
		toxicityLevel: 'NONE',
		toxicityDe: 'Unbedenklich.',
		careDe: 'Sehr kälteempfindlich, erst ab Mitte Mai raus. Triebspitzen ernten statt einzelner Blätter, Blüten auskneifen. Düngung: Kompost 2 l/m², im Sommer alle 4 Wochen leicht nachdüngen.',
		storageDe: 'Nicht in den Kühlschrank; in Öl oder als Pesto einfrieren.',
		defaultSourcing: 'SEEDLING',
		outdoor: true,
		germTempMinC: 20,
		germTempMaxC: 25,
		heightMinCm: 20,
		heightMaxCm: 50,
		wikiTitle: 'Basilikum',
		sourceRef: 'BZfE, Praxis',
		routes: [
			{
				slug: 'vorkultur',
				nameDe: 'Vorkultur → Pflanzung',
				isDefault: true,
				steps: [
					step('PRESOW', 'WINDOWSILL', lf('03-15', '04-15'), 'Basilikum vorziehen', 'BZfE'),
					step('PLANT_OUT', 'BED', lf('05-15', '06-15'), 'Basilikum auspflanzen', 'BZfE', START),
					step('HARVEST', 'BED', lf('06-01', '09-30'), 'Basilikum ernten', 'BZfE', END)
				]
			}
		]
	},
	{
		slug: 'dill',
		nameDe: 'Dill',
		nameLat: 'Anethum graveolens',
		family: 'doldenbluetler',
		feedingType: 'LIGHT',
		lifecycle: 'ANNUAL',
		rowSpacingCm: 30,
		inRowSpacingCm: 30,
		toxicityLevel: 'NONE',
		toxicityDe: 'Unbedenklich.',
		careDe: 'Verträgt kein Umpflanzen: direkt säen. Alle 3–4 Wochen nachsäen. Fördert Keimung von Möhren. Düngung: Keine Düngung nötig.',
		storageDe: 'Gehackt einfrieren; Samen trocknen.',
		defaultSourcing: 'SEED',
		outdoor: true,
		heightMinCm: 60,
		heightMaxCm: 120,
		wikiTitle: 'Dill',
		sourceRef: 'BZfE, Praxis',
		routes: [
			{
				slug: 'direktsaat',
				nameDe: 'Direktsaat',
				isDefault: true,
				steps: [
					step('DIRECT_SOW', 'BED', lf('04-01', '08-15'), 'Dill säen', 'BZfE', START),
					step('HARVEST', 'BED', after(42, 60), 'Dill ernten', 'BZfE', END)
				]
			}
		]
	},
	{
		slug: 'thymian',
		nameDe: 'Thymian',
		nameLat: 'Thymus vulgaris',
		family: 'lippenbluetler',
		feedingType: 'LIGHT',
		lifecycle: 'PERENNIAL',
		lifespanYears: 5,
		rowSpacingCm: 20,
		inRowSpacingCm: 20,
		toxicityLevel: 'NONE',
		toxicityDe: 'Unbedenklich.',
		careDe: 'Halbstrauch: im Frühjahr um ein Drittel zurückschneiden, nicht ins alte Holz. Keine Staunässe. Düngung: Keine Düngung nötig, magerer Boden steigert das Aroma.',
		storageDe: 'Zweige getrocknet aufbewahren.',
		defaultSourcing: 'SEEDLING',
		outdoor: true,
		heightMinCm: 15,
		heightMaxCm: 30,
		wikiTitle: 'Echter Thymian',
		sourceRef: 'BZfE, Praxis',
		routes: [
			{
				slug: 'pflanzung',
				nameDe: 'Pflanzung',
				isDefault: true,
				steps: [
					step('PLANT_OUT', 'BED', fixed('04-15', '05-31'), 'Thymian pflanzen', 'BZfE', START),
					step('HARVEST', 'BED', fixed('05-01', '08-31'), 'Thymian ernten', 'BZfE')
				]
			}
		]
	},
	{
		slug: 'salbei',
		nameDe: 'Salbei',
		nameLat: 'Salvia officinalis',
		family: 'lippenbluetler',
		feedingType: 'LIGHT',
		lifecycle: 'PERENNIAL',
		lifespanYears: 6,
		rowSpacingCm: 30,
		inRowSpacingCm: 40,
		toxicityLevel: 'NONE',
		toxicityDe: 'In Küchenmengen unbedenklich; ätherisches Öl (Thujon) nicht hoch dosieren.',
		careDe: 'Halbstrauch: im April um ein Drittel zurückschneiden, damit er nicht verholzt. Junge Pflanzen im Winter mit Reisig schützen. Düngung: Kompost 1 l/m² im Frühjahr genügt.',
		storageDe: 'Blätter trocknen.',
		defaultSourcing: 'SEEDLING',
		outdoor: true,
		heightMinCm: 40,
		heightMaxCm: 60,
		wikiTitle: 'Echter Salbei',
		sourceRef: 'BZfE, Praxis',
		routes: [
			{
				slug: 'pflanzung',
				nameDe: 'Pflanzung',
				isDefault: true,
				steps: [
					step('PLANT_OUT', 'BED', fixed('05-15', '06-30'), 'Salbei pflanzen', 'BZfE', START),
					step('PRUNE', 'BED', fixed('04-01', '04-30'), 'Salbei zurückschneiden', 'Praxis'),
					step('HARVEST', 'BED', fixed('05-01', '10-31'), 'Salbei ernten', 'BZfE')
				]
			}
		]
	},
	{
		slug: 'rosmarin',
		nameDe: 'Rosmarin',
		nameLat: 'Salvia rosmarinus',
		family: 'lippenbluetler',
		feedingType: 'LIGHT',
		lifecycle: 'PERENNIAL',
		lifespanYears: 10,
		rowSpacingCm: 50,
		inRowSpacingCm: 50,
		toxicityLevel: 'NONE',
		toxicityDe: 'Unbedenklich.',
		careDe: 'Nur wenige Sorten sind bedingt winterhart. Im Topf hell und kühl (5–10 °C) überwintern, kaum gießen. Düngung: Mai 1× Kräuterdünger nach Packung, sonst nichts.',
		storageDe: 'Zweige trocknen oder frisch einfrieren.',
		defaultSourcing: 'SEEDLING',
		outdoor: true,
		heightMinCm: 50,
		heightMaxCm: 100,
		wikiTitle: 'Rosmarin',
		sourceRef: 'BZfE, Praxis',
		routes: [
			{
				slug: 'pflanzung',
				nameDe: 'Pflanzung',
				isDefault: true,
				steps: [
					step('PLANT_OUT', 'BED', fixed('04-20', '07-15'), 'Rosmarin pflanzen', 'BZfE', START),
					step('HARVEST', 'BED', fixed('04-15', '09-30'), 'Rosmarin ernten', 'BZfE')
				]
			}
		]
	},
	{
		slug: 'oregano',
		nameDe: 'Oregano',
		nameLat: 'Origanum vulgare',
		family: 'lippenbluetler',
		feedingType: 'LIGHT',
		lifecycle: 'PERENNIAL',
		lifespanYears: 5,
		rowSpacingCm: 20,
		inRowSpacingCm: 15,
		toxicityLevel: 'NONE',
		toxicityDe: 'Unbedenklich.',
		careDe: 'Winterhart. Nach der Blüte zurückschneiden. Bienenweide. Düngung: Keine Düngung nötig.',
		storageDe: 'Kurz vor der Blüte ernten und trocknen – getrocknet aromatischer.',
		defaultSourcing: 'SEEDLING',
		outdoor: true,
		heightMinCm: 30,
		heightMaxCm: 60,
		wikiTitle: 'Oregano',
		sourceRef: 'BZfE, Praxis',
		routes: [
			{
				slug: 'pflanzung',
				nameDe: 'Pflanzung',
				isDefault: true,
				steps: [
					step('PLANT_OUT', 'BED', fixed('05-01', '06-30'), 'Oregano pflanzen', 'BZfE', START),
					step('HARVEST', 'BED', fixed('06-01', '08-31'), 'Oregano ernten', 'BZfE')
				]
			}
		]
	},
	{
		slug: 'zitronenmelisse',
		nameDe: 'Zitronenmelisse',
		nameLat: 'Melissa officinalis',
		family: 'lippenbluetler',
		feedingType: 'LIGHT',
		lifecycle: 'PERENNIAL',
		lifespanYears: 8,
		rowSpacingCm: 30,
		inRowSpacingCm: 30,
		toxicityLevel: 'NONE',
		toxicityDe: 'Unbedenklich.',
		careDe: 'Sät sich stark aus: Blüten vor der Samenreife abschneiden. Nach der ersten Ernte bodennah schneiden, treibt neu aus. Düngung: Kompost 1–2 l/m² im Frühjahr.',
		storageDe: 'Blätter trocknen (verlieren Aroma) oder frisch einfrieren.',
		defaultSourcing: 'SEEDLING',
		outdoor: true,
		heightMinCm: 50,
		heightMaxCm: 80,
		wikiTitle: 'Zitronenmelisse',
		sourceRef: 'BZfE, Praxis',
		routes: [
			{
				slug: 'pflanzung',
				nameDe: 'Pflanzung',
				isDefault: true,
				steps: [
					step('PLANT_OUT', 'BED', fixed('05-15', '09-30'), 'Zitronenmelisse pflanzen', 'BZfE', START),
					step('HARVEST', 'BED', fixed('06-15', '09-30'), 'Zitronenmelisse ernten', 'BZfE')
				]
			}
		]
	},
	{
		slug: 'pfefferminze',
		nameDe: 'Pfefferminze',
		nameLat: 'Mentha × piperita',
		family: 'lippenbluetler',
		feedingType: 'LIGHT',
		lifecycle: 'PERENNIAL',
		lifespanYears: 5,
		rowSpacingCm: 30,
		inRowSpacingCm: 30,
		toxicityLevel: 'NONE',
		toxicityDe: 'Unbedenklich.',
		careDe: 'Bildet lange Ausläufer: Wurzelsperre oder Topf. Alle 3–4 Jahre an neuen Platz (Minzrost). Düngung: Kompost 2 l/m² im Frühjahr.',
		storageDe: 'Blätter trocknen für Tee.',
		defaultSourcing: 'SEEDLING',
		outdoor: true,
		heightMinCm: 30,
		heightMaxCm: 80,
		wikiTitle: 'Pfeffer-Minze',
		sourceRef: 'BZfE, Praxis',
		routes: [
			{
				slug: 'pflanzung',
				nameDe: 'Pflanzung',
				isDefault: true,
				steps: [
					step('PLANT_OUT', 'BED', fixed('04-01', '05-31'), 'Pfefferminze pflanzen', 'BZfE', START),
					step('HARVEST', 'BED', fixed('06-01', '10-31'), 'Pfefferminze ernten', 'BZfE')
				]
			}
		]
	},
	{
		slug: 'liebstoeckel',
		nameDe: 'Liebstöckel',
		nameLat: 'Levisticum officinale',
		family: 'doldenbluetler',
		feedingType: 'MEDIUM',
		lifecycle: 'PERENNIAL',
		lifespanYears: 10,
		rowSpacingCm: 50,
		inRowSpacingCm: 50,
		toxicityLevel: 'NONE',
		toxicityDe: 'Unbedenklich.',
		careDe: 'Wird sehr groß – eine Pflanze reicht. Steht gern am Beetrand, nicht zwischen Gemüse. Düngung: Kompost 3 l/m² im Frühjahr.',
		storageDe: 'Blätter trocknen oder einfrieren.',
		defaultSourcing: 'SEEDLING',
		outdoor: true,
		heightMinCm: 100,
		heightMaxCm: 200,
		wikiTitle: 'Liebstöckel',
		sourceRef: 'BZfE, Praxis',
		routes: [
			{
				slug: 'pflanzung',
				nameDe: 'Pflanzung',
				isDefault: true,
				steps: [
					step('PLANT_OUT', 'BED', fixed('03-15', '04-30'), 'Liebstöckel pflanzen', 'BZfE', START),
					step('HARVEST', 'BED', fixed('05-15', '09-30'), 'Liebstöckel ernten', 'BZfE')
				]
			}
		]
	},
	{
		slug: 'bohnenkraut',
		nameDe: 'Bohnenkraut',
		nameLat: 'Satureja hortensis',
		family: 'lippenbluetler',
		feedingType: 'LIGHT',
		lifecycle: 'ANNUAL',
		rowSpacingCm: 25,
		inRowSpacingCm: 25,
		toxicityLevel: 'NONE',
		toxicityDe: 'Unbedenklich.',
		careDe: 'Lichtkeimer, nur andrücken. Klassischer Nachbar der Bohnen – soll Bohnenblattläuse fernhalten. Düngung: Keine Düngung nötig.',
		storageDe: 'Kurz vor der Blüte ernten und trocknen.',
		defaultSourcing: 'SEED',
		outdoor: true,
		heightMinCm: 20,
		heightMaxCm: 40,
		wikiTitle: 'Sommer-Bohnenkraut',
		sourceRef: 'BZfE, Praxis',
		routes: [
			{
				slug: 'direktsaat',
				nameDe: 'Direktsaat',
				isDefault: true,
				steps: [
					step('DIRECT_SOW', 'BED', lf('05-15', '06-15'), 'Bohnenkraut säen', 'BZfE', START),
					step('HARVEST', 'BED', after(45, 90), 'Bohnenkraut ernten', 'BZfE', END)
				]
			}
		]
	},
	{
		slug: 'majoran',
		minTempC: 3,
		nameDe: 'Majoran',
		nameLat: 'Origanum majorana',
		family: 'lippenbluetler',
		feedingType: 'LIGHT',
		lifecycle: 'ANNUAL',
		rowSpacingCm: 20,
		inRowSpacingCm: 20,
		toxicityLevel: 'NONE',
		toxicityDe: 'Unbedenklich.',
		careDe: 'Nicht winterhart, wird einjährig kultiviert. Lichtkeimer, keimt langsam. Düngung: Kompost 1 l/m², sonst keine Düngung.',
		storageDe: 'Zur Blüte ernten und trocknen.',
		defaultSourcing: 'SEEDLING',
		outdoor: true,
		germTempMinC: 15,
		germTempMaxC: 20,
		heightMinCm: 20,
		heightMaxCm: 40,
		wikiTitle: 'Majoran',
		sourceRef: 'Praxis',
		routes: [
			{
				slug: 'vorkultur',
				nameDe: 'Vorkultur → Pflanzung',
				isDefault: true,
				steps: [
					step('PRESOW', 'WINDOWSILL', lf('03-01', '04-15'), 'Majoran vorziehen', 'Praxis'),
					step('PLANT_OUT', 'BED', lf('05-15', '06-15'), 'Majoran auspflanzen', 'Praxis', START),
					step('HARVEST', 'BED', lf('07-01', '09-30'), 'Majoran ernten', 'Praxis', END)
				]
			}
		]
	},
	{
		slug: 'borretsch',
		nameDe: 'Borretsch',
		nameLat: 'Borago officinalis',
		family: 'raublatt',
		feedingType: 'LIGHT',
		lifecycle: 'ANNUAL',
		rowSpacingCm: 40,
		inRowSpacingCm: 40,
		toxicityLevel: 'CAUTION',
		toxicityDe: 'Enthält Pyrrolizidinalkaloide: Blätter und Blüten nur gelegentlich und in kleinen Mengen essen.',
		careDe: 'Bienenmagnet, sät sich selbst aus. Verträgt kein Umpflanzen. Düngung: Keine Düngung nötig.',
		storageDe: 'Frisch verwenden.',
		defaultSourcing: 'SEED',
		outdoor: true,
		heightMinCm: 40,
		heightMaxCm: 80,
		wikiTitle: 'Borretsch',
		sourceRef: 'Praxis',
		routes: [
			{
				slug: 'direktsaat',
				nameDe: 'Direktsaat',
				isDefault: true,
				steps: [
					step('DIRECT_SOW', 'BED', lf('04-15', '06-30'), 'Borretsch säen', 'Praxis', START),
					step('HARVEST', 'BED', after(42, 70), 'Borretsch ernten', 'Praxis', END)
				]
			}
		]
	},
	{
		slug: 'lavendel',
		nameDe: 'Lavendel',
		nameLat: 'Lavandula angustifolia',
		family: 'lippenbluetler',
		feedingType: 'LIGHT',
		lifecycle: 'PERENNIAL',
		lifespanYears: 10,
		rowSpacingCm: 40,
		inRowSpacingCm: 40,
		toxicityLevel: 'CAUTION',
		toxicityDe: 'Für Menschen unbedenklich; ätherisches Öl ist für Katzen schädlich – Blüten nicht fressen lassen.',
		careDe: 'Echter Lavendel ist winterhart. Im Frühjahr um ein Drittel und nach der Blüte leicht zurückschneiden, nie ins alte Holz. Düngung: Keine Düngung nötig.',
		storageDe: 'Blütenstände kopfüber trocknen.',
		defaultSourcing: 'SEEDLING',
		outdoor: true,
		heightMinCm: 40,
		heightMaxCm: 60,
		wikiTitle: 'Echter Lavendel',
		sourceRef: 'Praxis',
		routes: [
			{
				slug: 'pflanzung',
				nameDe: 'Pflanzung',
				isDefault: true,
				steps: [
					step('PLANT_OUT', 'BED', fixed('04-15', '05-31'), 'Lavendel pflanzen', 'Praxis', START),
					step('PRUNE', 'BED', fixed('03-15', '04-15'), 'Lavendel um ein Drittel zurückschneiden', 'Praxis'),
					step('HARVEST', 'BED', fixed('06-20', '07-31'), 'Lavendelblüten ernten', 'Praxis')
				]
			}
		]
	},
	{
		slug: 'ringelblume',
		nameDe: 'Ringelblume',
		nameLat: 'Calendula officinalis',
		family: 'korbbluetler',
		feedingType: 'LIGHT',
		lifecycle: 'ANNUAL',
		rowSpacingCm: 30,
		inRowSpacingCm: 25,
		toxicityLevel: 'NONE',
		toxicityDe: 'Unbedenklich, Blüten essbar.',
		careDe: 'Bienenweide, lockt Nützlinge an und soll Nematoden im Boden mindern. Sät sich selbst aus. Verblühtes abschneiden verlängert die Blüte. Düngung: Keine Düngung nötig.',
		storageDe: 'Blüten trocknen (Tee, Salbe).',
		defaultSourcing: 'SEED',
		outdoor: true,
		heightMinCm: 30,
		heightMaxCm: 60,
		wikiTitle: 'Ringelblume',
		sourceRef: 'Praxis',
		routes: [
			{
				slug: 'direktsaat',
				nameDe: 'Direktsaat',
				isDefault: true,
				steps: [
					step('DIRECT_SOW', 'BED', lf('04-01', '06-15'), 'Ringelblumen säen', 'Praxis', START),
					step('HARVEST', 'BED', after(50, 70), 'Ringelblumenblüten ernten', 'Praxis', END)
				]
			}
		]
	},
	{
		slug: 'kapuzinerkresse',
		minTempC: 2,
		nameDe: 'Kapuzinerkresse',
		nameLat: 'Tropaeolum majus',
		family: 'kapuzinerkresse',
		feedingType: 'LIGHT',
		lifecycle: 'ANNUAL',
		rowSpacingCm: 30,
		inRowSpacingCm: 30,
		toxicityLevel: 'NONE',
		toxicityDe: 'Unbedenklich, Blätter, Blüten und Knospen essbar (scharf).',
		careDe: 'Frostempfindlich. Lockt Blattläuse von Nachbarn weg (Fangpflanze). Passt als Bodendecker unter Obst und Beeren. Düngung: Keine Düngung – sonst viel Laub, wenig Blüten.',
		storageDe: 'Frisch verwenden; Knospen wie Kapern einlegen.',
		defaultSourcing: 'SEED',
		outdoor: true,
		heightMinCm: 20,
		heightMaxCm: 30,
		wikiTitle: 'Große Kapuzinerkresse',
		sourceRef: 'BZfE, Praxis',
		routes: [
			{
				slug: 'direktsaat',
				nameDe: 'Direktsaat',
				isDefault: true,
				steps: [
					step('DIRECT_SOW', 'BED', lf('05-01', '06-15'), 'Kapuzinerkresse säen', 'BZfE', START),
					step('HARVEST', 'BED', after(42, 60), 'Kapuzinerkresse ernten', 'BZfE', END)
				]
			}
		]
	},
	{
		slug: 'tagetes',
		minTempC: 2,
		nameDe: 'Tagetes',
		nameLat: 'Tagetes patula',
		family: 'korbbluetler',
		feedingType: 'LIGHT',
		lifecycle: 'ANNUAL',
		rowSpacingCm: 25,
		inRowSpacingCm: 25,
		toxicityLevel: 'CAUTION',
		toxicityDe: 'Pflanzensaft kann Haut reizen; nicht essen. Für Haustiere leicht giftig.',
		careDe: 'Frostempfindlich. Wurzeln sollen bodenbürtige Nematoden mindern – dafür dicht und ganze Saison pflanzen. Zieht Schnecken an (Lockpflanze). Düngung: Keine Düngung nötig.',
		defaultSourcing: 'SEEDLING',
		outdoor: true,
		heightMinCm: 20,
		heightMaxCm: 50,
		wikiTitle: 'Tagetes',
		sourceRef: 'Praxis',
		routes: [
			{
				slug: 'vorkultur',
				nameDe: 'Vorkultur → Pflanzung',
				isDefault: true,
				steps: [
					step('PRESOW', 'WINDOWSILL', lf('03-15', '04-15'), 'Tagetes vorziehen', 'Praxis'),
					step('PLANT_OUT', 'BED', lf('05-15', '06-05'), 'Tagetes auspflanzen', 'Praxis', START)
				]
			}
		]
	}
];

// ── Neighbours (spec §5.4) ───────────────────────────────────────────────
const good = (a: string, b: string, sourceRef = 'BUND'): CompanionData => ({ a, b, relation: 'GOOD', sourceRef });
const bad = (a: string, b: string, sourceRef = 'BUND'): CompanionData => ({ a, b, relation: 'BAD', sourceRef });

export const COMPANIONS: CompanionData[] = [
	good('tomate', 'moehre'),
	good('tomate', 'salat'),
	good('tomate', 'radieschen'),
	good('tomate', 'paprika', 'Hornbach'),
	bad('tomate', 'kartoffel'),
	bad('tomate', 'gurke', 'Hornbach'),
	good('gurke', 'zwiebel'),
	good('gurke', 'salat'),
	good('gurke', 'paprika'),
	bad('gurke', 'radieschen'),
	good('salat', 'zwiebel'),
	good('salat', 'radieschen'),
	good('salat', 'erdbeere'),
	good('radieschen', 'moehre'),
	good('radieschen', 'erdbeere'),
	good('zwiebel', 'moehre'),
	good('zwiebel', 'erdbeere'),
	good('moehre', 'paprika'),
	bad('erdbeere', 'kartoffel'),
	bad('erdbeere', 'tomate'),
	bad('erdbeere', 'himbeere'),
	bad('himbeere', 'kartoffel', 'Praxis'),
	bad('himbeere', 'tomate', 'Praxis'),
	bad('erdbeere', 'sommerhimbeere'),
	bad('sommerhimbeere', 'kartoffel', 'Praxis'),
	bad('sommerhimbeere', 'tomate', 'Praxis'),
	good('erdbeere', 'paprika'),
	good('zwiebel', 'paprika'),
	// Chili: not listed separately in BUND, takes the Paprika values (same genus)
	good('chili', 'tomate', 'Hornbach'),
	good('chili', 'moehre'),
	good('chili', 'zwiebel'),
	good('chili', 'gurke'),
	good('chili', 'erdbeere'),
	// Kleingarten-Liste (Dez. 2026): Paare aus der Mischkultur-Tabelle der Steckbrief-Skill
	good('basilikum', 'gurke', 'Mischkultur'),
	good('basilikum', 'mangold', 'Mischkultur'),
	good('basilikum', 'paprika', 'Mischkultur'),
	bad('basilikum', 'rosmarin', 'Mischkultur'),
	good('basilikum', 'tomate', 'Mischkultur'),
	good('basilikum', 'zucchini', 'Mischkultur'),
	good('bohnenkraut', 'buschbohne', 'Mischkultur'),
	good('borretsch', 'erdbeere', 'Mischkultur'),
	good('borretsch', 'kuerbis', 'Mischkultur'),
	good('borretsch', 'tomate', 'Mischkultur'),
	bad('buschbohne', 'erbse', 'Mischkultur'),
	good('buschbohne', 'erdbeere', 'Mischkultur'),
	good('buschbohne', 'gurke', 'Mischkultur'),
	good('buschbohne', 'kartoffel', 'Mischkultur'),
	bad('buschbohne', 'knoblauch', 'Mischkultur'),
	good('buschbohne', 'kohlrabi', 'Mischkultur'),
	good('buschbohne', 'kopfkohl', 'Mischkultur'),
	good('buschbohne', 'kuerbis', 'Mischkultur'),
	bad('buschbohne', 'lauch', 'Mischkultur'),
	good('buschbohne', 'mangold', 'Mischkultur'),
	good('buschbohne', 'oregano', 'Mischkultur'),
	good('buschbohne', 'radieschen', 'Mischkultur'),
	good('buschbohne', 'rhabarber', 'Mischkultur'),
	good('buschbohne', 'rosmarin', 'Mischkultur'),
	good('buschbohne', 'rote-bete', 'Mischkultur'),
	good('buschbohne', 'salat', 'Mischkultur'),
	bad('buschbohne', 'schnittlauch', 'Mischkultur'),
	good('buschbohne', 'spinat', 'Mischkultur'),
	good('buschbohne', 'zucchini', 'Mischkultur'),
	bad('buschbohne', 'zwiebel', 'Mischkultur'),
	good('dill', 'erbse', 'Mischkultur'),
	good('dill', 'gurke', 'Mischkultur'),
	good('dill', 'kopfkohl', 'Mischkultur'),
	bad('dill', 'kuerbis', 'Mischkultur'),
	good('dill', 'moehre', 'Mischkultur'),
	bad('dill', 'petersilie', 'Mischkultur'),
	good('dill', 'rote-bete', 'Mischkultur'),
	good('dill', 'salat', 'Mischkultur'),
	good('dill', 'zwiebel', 'Mischkultur'),
	good('erbse', 'gurke', 'Mischkultur'),
	bad('erbse', 'kartoffel', 'Mischkultur'),
	bad('erbse', 'knoblauch', 'Mischkultur'),
	good('erbse', 'kohlrabi', 'Mischkultur'),
	good('erbse', 'kopfkohl', 'Mischkultur'),
	bad('erbse', 'lauch', 'Mischkultur'),
	good('erbse', 'moehre', 'Mischkultur'),
	bad('erbse', 'paprika', 'Mischkultur'),
	good('erbse', 'radieschen', 'Mischkultur'),
	good('erbse', 'salat', 'Mischkultur'),
	good('erbse', 'salbei', 'Mischkultur'),
	bad('erbse', 'schnittlauch', 'Mischkultur'),
	bad('erbse', 'tomate', 'Mischkultur'),
	bad('erbse', 'zwiebel', 'Mischkultur'),
	good('erdbeere', 'knoblauch', 'Mischkultur'),
	bad('erdbeere', 'kopfkohl', 'Mischkultur'),
	good('erdbeere', 'lauch', 'Mischkultur'),
	good('erdbeere', 'petersilie', 'Mischkultur'),
	good('erdbeere', 'schnittlauch', 'Mischkultur'),
	good('erdbeere', 'spinat', 'Mischkultur'),
	good('erdbeere', 'thymian', 'Mischkultur'),
	good('erdbeere', 'zitronenmelisse', 'Mischkultur'),
	good('gurke', 'kapuzinerkresse', 'Mischkultur'),
	good('gurke', 'knoblauch', 'Mischkultur'),
	good('gurke', 'kopfkohl', 'Mischkultur'),
	bad('gurke', 'kuerbis', 'Mischkultur'),
	good('gurke', 'oregano', 'Mischkultur'),
	bad('gurke', 'rosmarin', 'Mischkultur'),
	bad('gurke', 'salbei', 'Mischkultur'),
	good('gurke', 'zitronenmelisse', 'Mischkultur'),
	bad('gurke', 'zucchini', 'Mischkultur'),
	good('himbeere', 'knoblauch', 'Mischkultur'),
	good('himbeere', 'ringelblume', 'Mischkultur'),
	good('kapuzinerkresse', 'kartoffel', 'Mischkultur'),
	good('kapuzinerkresse', 'kopfkohl', 'Mischkultur'),
	good('kapuzinerkresse', 'kuerbis', 'Mischkultur'),
	good('kapuzinerkresse', 'paprika', 'Mischkultur'),
	good('kapuzinerkresse', 'radieschen', 'Mischkultur'),
	good('kapuzinerkresse', 'tomate', 'Mischkultur'),
	good('kapuzinerkresse', 'zucchini', 'Mischkultur'),
	good('kartoffel', 'kohlrabi', 'Mischkultur'),
	good('kartoffel', 'kopfkohl', 'Mischkultur'),
	bad('kartoffel', 'kuerbis', 'Mischkultur'),
	bad('kartoffel', 'rhabarber', 'Mischkultur'),
	bad('kartoffel', 'rote-bete', 'Mischkultur'),
	good('kartoffel', 'spinat', 'Mischkultur'),
	bad('kartoffel', 'zucchini', 'Mischkultur'),
	bad('knoblauch', 'kopfkohl', 'Mischkultur'),
	bad('knoblauch', 'lauch', 'Mischkultur'),
	good('knoblauch', 'moehre', 'Mischkultur'),
	good('knoblauch', 'petersilie', 'Mischkultur'),
	good('knoblauch', 'tomate', 'Mischkultur'),
	bad('knoblauch', 'zwiebel', 'Mischkultur'),
	good('kohlrabi', 'lauch', 'Mischkultur'),
	good('kohlrabi', 'pfefferminze', 'Mischkultur'),
	good('kohlrabi', 'rote-bete', 'Mischkultur'),
	good('kohlrabi', 'salat', 'Mischkultur'),
	good('kohlrabi', 'spinat', 'Mischkultur'),
	good('kopfkohl', 'mangold', 'Mischkultur'),
	good('kopfkohl', 'pfefferminze', 'Mischkultur'),
	good('kopfkohl', 'rhabarber', 'Mischkultur'),
	good('kopfkohl', 'rote-bete', 'Mischkultur'),
	good('kopfkohl', 'salat', 'Mischkultur'),
	good('kopfkohl', 'salbei', 'Mischkultur'),
	bad('kopfkohl', 'schnittlauch', 'Mischkultur'),
	good('kopfkohl', 'spinat', 'Mischkultur'),
	good('kopfkohl', 'thymian', 'Mischkultur'),
	good('kopfkohl', 'zitronenmelisse', 'Mischkultur'),
	bad('kopfkohl', 'zwiebel', 'Mischkultur'),
	good('kuerbis', 'oregano', 'Mischkultur'),
	good('kuerbis', 'thymian', 'Mischkultur'),
	bad('kuerbis', 'zucchini', 'Mischkultur'),
	good('lauch', 'moehre', 'Mischkultur'),
	bad('lauch', 'rote-bete', 'Mischkultur'),
	good('lauch', 'tomate', 'Mischkultur'),
	good('mangold', 'moehre', 'Mischkultur'),
	good('mangold', 'radieschen', 'Mischkultur'),
	bad('mangold', 'rote-bete', 'Mischkultur'),
	good('mangold', 'salat', 'Mischkultur'),
	bad('mangold', 'spinat', 'Mischkultur'),
	good('mangold', 'zucchini', 'Mischkultur'),
	bad('moehre', 'petersilie', 'Mischkultur'),
	good('moehre', 'rosmarin', 'Mischkultur'),
	bad('moehre', 'rote-bete', 'Mischkultur'),
	good('moehre', 'salbei', 'Mischkultur'),
	good('moehre', 'schnittlauch', 'Mischkultur'),
	good('oregano', 'zucchini', 'Mischkultur'),
	bad('petersilie', 'pfefferminze', 'Mischkultur'),
	good('petersilie', 'radieschen', 'Mischkultur'),
	bad('petersilie', 'salat', 'Mischkultur'),
	good('petersilie', 'tomate', 'Mischkultur'),
	good('petersilie', 'zwiebel', 'Mischkultur'),
	good('pfefferminze', 'tomate', 'Mischkultur'),
	good('radieschen', 'spinat', 'Mischkultur'),
	good('rhabarber', 'salat', 'Mischkultur'),
	good('rhabarber', 'spinat', 'Mischkultur'),
	good('rosmarin', 'salbei', 'Mischkultur'),
	good('rosmarin', 'thymian', 'Mischkultur'),
	good('rote-bete', 'salat', 'Mischkultur'),
	bad('rote-bete', 'spinat', 'Mischkultur'),
	bad('rote-bete', 'tomate', 'Mischkultur'),
	good('rote-bete', 'zwiebel', 'Mischkultur'),
	good('salat', 'schnittlauch', 'Mischkultur'),
	good('salat', 'thymian', 'Mischkultur'),
	good('salat', 'zitronenmelisse', 'Mischkultur'),
	good('salbei', 'thymian', 'Mischkultur'),
	bad('salbei', 'zwiebel', 'Mischkultur'),
	good('schnittlauch', 'tomate', 'Mischkultur'),
	good('spinat', 'tomate', 'Mischkultur'),
	good('tomate', 'zitronenmelisse', 'Mischkultur'),
	good('zucchini', 'zwiebel', 'Mischkultur')
];
