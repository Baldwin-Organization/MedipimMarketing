import { boostPosts } from './budget';
import { todosFromTemplate } from './schedule';
import { WEEKLY_CHANNEL } from './seed-weekly';
import { TEAM } from './team';
import type { Contents } from './repository';
import type { Audience, ContentPiece, ContentStatus, IsoDate, Item, ItemStatus, Todo } from './types';

export const PHARMACY_TIPS_CAMPAIGN = 'Tips voor Belgische apotheken';
const PHARMACY_TIPS_CAMPAIGN_EN = 'Tips for Belgian pharmacies';
/** Features of the Belgian platform: for pharmacists in Belgium only, in both national languages. */
export const PHARMACY_TIPS_COUNTRIES = ['BE'];
export const PHARMACY_TIPS_LANGUAGES = ['nl', 'fr'];
const APOTHEKERS: Audience[] = ['apothekers'];

interface Tip {
  id: string;
  /** A Thursday next to the weekly Tuesday post; the antibiotics post goes out two weeks before the rule applies. */
  date: IsoDate;
  pillar: string;
  status?: ItemStatus;
  contentStatus?: ContentStatus;
  nl: { title: string; description: string };
  en: { title: string; description: string };
}

/** Practical tips from the pharmacy team ("Medipim marketing machine", December 2026). */
export const PHARMACY_TIPS: Tip[] = [
  {
    id: 'content-be-antibiotics', date: '2026-12-18', pillar: 'pillar-data', contentStatus: 'in_productie',
    nl: { title: 'Antibiotica per eenheid afleveren: zo helpt Medipim', description: 'Vanaf 1 januari 2027 levert de apotheek voor terugbetaalde antibiotica in vaste orale vorm uit ATC-klasse J01 het exacte voorgeschreven aantal eenheden af. Cefalexine, lincomycine, norfloxacine, ofloxacine, roxithromycine, siropen en niet-terugbetaalde antibiotica vallen erbuiten. Toon waar je de J01-antibiotica vindt (categorie Infecties > Antibiotica en de ATC-code op de productfiche) en hoe je de bijsluiter voor de patiënt opent en afdrukt wanneer je een verpakking opent. Vermeld dat niet elk product in die categorie onder de maatregel valt. Bronnen: BCFI Folia en het KB van 18 oktober 2026.' },
    en: { title: 'Dispensing antibiotics per unit: how Medipim helps', description: 'From 1 January 2027 pharmacies dispense the exact prescribed number of units for reimbursed solid oral antibiotics in ATC class J01. Cefalexin, lincomycin, norfloxacin, ofloxacin, roxithromycin, syrups and non-reimbursed antibiotics are excluded. Show where to find the J01 antibiotics (category Infections > Antibiotics and the ATC code on the product sheet) and how to open and print the patient leaflet when you open a pack. Mention that not every product in that category falls under the rule. Sources: BCFI Folia and the Royal Decree of 18 October 2026.' },
  },
  {
    id: 'content-be-cnk-from-ean', date: '2027-01-14', pillar: 'pillar-product',
    nl: { title: 'Wist je dat … je de CNK-code vindt door de barcode te scannen?', description: 'Staat er geen CNK-code op de verpakking, scan dan de EAN-barcode in de zoekbalk en je krijgt meteen het product met zijn CNK-code. Dat komt vaak voor bij medische hulpmiddelen zoals verband en bij sommige beautyproducten. Het voorbeeld uit de apotheek moet nog gekozen worden.' },
    en: { title: 'Did you know … you find the CNK code by scanning the barcode?', description: 'If there is no CNK code on the pack, scan the EAN barcode into the search bar and you get the product with its CNK code straight away. This often happens with medical devices such as dressings and with some beauty products. The example from the pharmacy still needs to be chosen.' },
  },
  {
    id: 'content-be-active-ingredient', date: '2027-02-04', pillar: 'pillar-product',
    nl: { title: 'Geen alternatief via VOS Switch? Zoek op het actief bestanddeel', description: 'VOS Switch toont alleen producten met exact dezelfde dosering. Vicks droge hoest bevat bijvoorbeeld 1,33 mg/ml dextromethorfan, en geen enkele andere siroop heeft precies die dosering. Klik je op het actief bestanddeel dextromethorfanhydrobromide, of kies je naast VOS Switch voor "Gerelateerde producten (actieve bestanddelen)", dan vind je wel alternatieven. Een opstap naar de Academy-video over VOS Switch in augustus.' },
    en: { title: 'No alternative through VOS Switch? Search by active ingredient', description: 'VOS Switch only shows products with exactly the same dosage. Vicks dry cough, for example, contains 1.33 mg/ml dextromethorphan, and no other syrup has exactly that dosage. Click the active ingredient dextromethorphan hydrobromide, or choose "Related products (active ingredients)" next to VOS Switch, and you do find alternatives. A first step towards the Academy video on VOS Switch in August.' },
  },
  {
    id: 'content-be-category-search', date: '2027-02-25', pillar: 'pillar-product',
    nl: { title: 'Wist je dat … je ook in de categorieën kan zoeken?', description: 'In plaats van de categorieën open te klikken, typ je een woord in het categoriefilter. Wie "prostaat" typt, ziet meteen de twee categorieën: die met geneesmiddelen en die zonder. Een vervolg op de Academy-post over de Medipim-, ATC- en BCFI-categorie van begin februari.' },
    en: { title: 'Did you know … you can also search the categories?', description: 'Instead of clicking the categories open, type a word in the category filter. Type "prostate" and you see both categories at once: the one with medicines and the one without. A follow-up to the Academy post on the Medipim, ATC and BCFI category from early February.' },
  },
  {
    id: 'content-be-brand', date: '2027-03-18', pillar: 'pillar-product',
    nl: { title: 'Wist je dat … je met één klik alle producten van een merk of firma ziet?', description: 'Klik op de merk- of firmanaam boven de productnaam en je ziet het hele gamma, bijvoorbeeld alles van La Roche-Posay of alles van de firma L\'Oréal.' },
    en: { title: 'Did you know … one click shows every product of a brand or company?', description: 'Click the brand or company name above the product name and you see the whole range, for example everything from La Roche-Posay or everything from the company L\'Oréal.' },
  },
  {
    id: 'content-be-availability-dates', date: '2027-04-08', pillar: 'pillar-data',
    nl: { title: 'Onbeschikbaar: sinds wanneer, en tot wanneer?', description: 'Waar je in Medipim ziet dat een product onbeschikbaar is, sinds wanneer, en wanneer het naar verwachting terug in de handel komt. De informatie komt van Farmastatus (FAGG) en kan afwijken van de werkelijke stock in je apotheek of bij je groothandel. Vult de Academy-video over beschikbaarheid van januari aan.' },
    en: { title: 'Unavailable: since when, and until when?', description: 'Where Medipim shows that a product is unavailable, since when, and when it is expected back on the market. The information comes from Farmastatus (FAMHP) and can differ from the actual stock in your pharmacy or at your wholesaler. Adds to the Academy video on availability from January.' },
  },
  {
    id: 'content-be-pill-colour', date: '2027-06-10', pillar: 'pillar-product', status: 'idee',
    nl: { title: 'Wist je dat … je een pil terugvindt op kleur en actief bestanddeel?', description: 'Een vervolg op de post over de pilfoto van begin juni: combineer een actief bestanddeel met de kleur van de tablet en zie snel welk geneesmiddel een patiënt in handen heeft. Pas publiceren als de kleurdata volledig is: Viagra vind je nu bijvoorbeeld niet terug als "blauw".' },
    en: { title: 'Did you know … you can find a pill by colour and active ingredient?', description: 'A follow-up to the post on the pill image from early June: combine an active ingredient with the colour of the tablet and quickly see which medicine a patient is holding. Only publish once the colour data is complete: Viagra, for example, cannot be found as "blue" yet.' },
  },
];

function tipPiece(tip: Tip, now: string): ContentPiece {
  return {
    id: tip.id,
    title: tip.nl.title,
    description: tip.nl.description,
    pillarId: tip.pillar,
    format: 'post',
    status: tip.contentStatus ?? 'idee',
    audiences: APOTHEKERS,
    owner: TEAM.tekst,
    month: tip.date.slice(0, 7),
    translations: { en: tip.en },
    createdAt: now,
    updatedAt: now,
  };
}

function tipItem(tip: Tip, id: string, now: string): Item {
  return {
    id,
    type: 'social',
    title: tip.nl.title,
    description: tip.nl.description,
    channel: WEEKLY_CHANNEL,
    date: tip.date,
    time: '10:00',
    status: tip.status ?? 'gepland',
    owner: TEAM.tekst,
    campaign: PHARMACY_TIPS_CAMPAIGN,
    audiences: APOTHEKERS,
    productTypes: [],
    countries: PHARMACY_TIPS_COUNTRIES,
    languages: PHARMACY_TIPS_LANGUAGES,
    translations: { en: { ...tip.en, campaign: PHARMACY_TIPS_CAMPAIGN_EN } },
    contentId: tip.id,
    createdAt: now,
    updatedAt: now,
  };
}

/** The tips as content pieces with a post on their own date and the default to-dos per language. */
export function buildPharmacyTips(makeId: () => string, now: string, skip: (tip: Tip) => boolean = () => false): Pick<Contents, 'content' | 'items' | 'todos'> {
  const tips = PHARMACY_TIPS.filter((tip) => !skip(tip));
  const items = tips.map((tip) => tipItem(tip, makeId(), now));
  const todos: Todo[] = items.flatMap((item) => todosFromTemplate(item, makeId));
  return { content: tips.map((tip) => tipPiece(tip, now)), items, todos };
}

/** The tips, for data seeded before them, with the usual LinkedIn boost; a tip already in the content library is left alone. */
export function addPharmacyTips(data: Pick<Contents, 'content' | 'pillars'>, makeId: () => string): Pick<Contents, 'content' | 'items' | 'todos'> {
  const now = new Date().toISOString();
  const skip = (tip: Tip) => data.content.some((p) => p.id === tip.id) || !data.pillars.some((p) => p.id === tip.pillar);
  const tips = buildPharmacyTips(makeId, now, skip);
  return { ...tips, items: boostPosts(tips.items, now) };
}
