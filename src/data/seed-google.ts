import { daysBetween } from './dates';
import { EXISTING_MARKETS } from './dimensions';
import { SEARCH_CAMPAIGNS } from './seed-budget';
import { TEAM } from './team';
import type { Audience, IsoDate, Item, Todo, TodoPhase } from './types';

/**
 * Google Ads 2027 as reviewed on 3 December 2026 (Medipim_Google_Ads_2027_EN.docx): a Search campaign per focus market
 * with ad groups for manufacturers and brands, wholesalers and software and API, a brand campaign across the nine
 * markets, and a launch track from December to the March review. Remarketing starts at a ceiling of € 4,000; the rest
 * of the Google line stays free for the March review.
 */
export const GOOGLE_ADS = 'Google Ads 2027: zoekcampagnes FR, DE, AT, UK';
const GOOGLE_ADS_EN = 'Google Ads 2027: Search campaigns FR, DE, AT, UK';

const LAUNCH: IsoDate = '2027-02-01';
const END: IsoDate = '2027-12-31';
const AUDIENCES: Audience[] = ['producenten', 'groothandels'];
const PRODUCTS: Item['productTypes'] = ['geneesmiddelen', 'cosmetica', 'voeding', 'baby'];

/** The first remarketing ceiling for 2027, raised at the March review when audiences and leads allow. */
export const REMARKETING_CEILING = 4000;

interface CountrySearch {
  country: string;
  budget: number;
  languages: string[];
  nl: { name: string; focus: string; pages: string };
  en: { name: string; focus: string; pages: string };
}

const COUNTRY_SEARCH: CountrySearch[] = [
  {
    country: 'FR', budget: 5500, languages: ['fr'],
    nl: { name: 'Frankrijk', focus: 'Leidende markt: eerst fabrikanten en merken (verpakkingswissels en merkcontent), integraties met apotheeksoftware als test. CIP/ACL alleen noemen waar de pagina de Franse dekking toont.', pages: '/fr-fr/solutions/fabricants-et-marques/, /fr-fr/solutions/grossistes/, /fr-fr/solutions/editeurs-de-logiciels-et-boutiques-en-ligne/ en /fr-fr/demo-et-devis/' },
    en: { name: 'France', focus: 'Lead market: manufacturers and brands first (pack updates and brand content), integrations with pharmacy software as a test. Mention CIP/ACL only where the page shows French coverage.', pages: '/fr-fr/solutions/fabricants-et-marques/, /fr-fr/solutions/grossistes/, /fr-fr/solutions/editeurs-de-logiciels-et-boutiques-en-ligne/ and /fr-fr/demo-et-devis/' },
  },
  {
    country: 'DE', budget: 4500, languages: ['de'],
    nl: { name: 'Duitsland', focus: 'De contentlaag naast de bestaande stamgegevens: packshots, productteksten en catalogusverrijking. PZN-zoektermen alleen testen als ze ook op API, beelden of verrijking wijzen.', pages: '/de-de/loesungen/hersteller-und-marken/, /de-de/loesungen/grosshaendler/, /de-de/loesungen/softwareunternehmen-und-webshops/ en /de-de/demo-und-angebot/' },
    en: { name: 'Germany', focus: 'The content layer next to the existing master data: pack shots, product copy and catalogue enrichment. Test PZN queries only when they also point to API, images or enrichment.', pages: '/de-de/loesungen/hersteller-und-marken/, /de-de/loesungen/grosshaendler/, /de-de/loesungen/softwareunternehmen-und-webshops/ and /de-de/demo-und-angebot/' },
  },
  {
    country: 'AT', budget: 2000, languages: ['de'],
    nl: { name: 'Oostenrijk', focus: 'Eigen campagne in het Duits met een eigen plafond, voorbeelden met Oostenrijkse verpakkingen. Eerst nagaan welke Oostenrijkse productcodes en feeds we dekken; start met de sterkste groep volgens de Keyword Planner en zet de andere aan als het volume dat rechtvaardigt.', pages: '/at-de/loesungen/hersteller-und-marken/, /at-de/loesungen/grosshaendler/, /at-de/loesungen/softwareunternehmen-und-webshops/ en /at-de/demo-und-angebot/' },
    en: { name: 'Austria', focus: 'Own campaign in German with its own ceiling, examples with Austrian packs. Confirm which Austrian identifiers and feeds we cover first; start with the strongest group in Keyword Planner and activate the others when volume justifies it.', pages: '/at-de/loesungen/hersteller-und-marken/, /at-de/loesungen/grosshaendler/, /at-de/loesungen/softwareunternehmen-und-webshops/ and /at-de/demo-und-angebot/' },
  },
  {
    country: 'GB', budget: 4500, languages: ['en'],
    nl: { name: 'Verenigd Koninkrijk', focus: 'Test van de vraag naar catalogus- en productcontent voor apotheken en OTC, en integraties. PIP- of GTIN-zoektermen pas toevoegen als bevestigd is welke codes de UK-feed heeft. Alleen uitbreiden met gekwalificeerde vraag.', pages: '/uk-en/solutions/manufacturers-and-brands/, /uk-en/solutions/wholesalers/, /uk-en/solutions/software-companies-and-webshops/ en /uk-en/demo-and-quote/' },
    en: { name: 'United Kingdom', focus: 'A test of demand for pharmacy and OTC catalogue and product content, and integrations. Add PIP or GTIN queries only once it is confirmed which identifiers the UK feed has. Expand only with qualified demand.', pages: '/uk-en/solutions/manufacturers-and-brands/, /uk-en/solutions/wholesalers/, /uk-en/solutions/software-companies-and-webshops/ and /uk-en/demo-and-quote/' },
  },
];

const cap = (country: string) => (['FR', 'AT'].includes(country) ? '3,00' : '3,50');
const capEn = (country: string) => (['FR', 'AT'].includes(country) ? '3.00' : '3.50');
const code = (country: string) => (country === 'GB' ? 'UK' : country);

const searchText = (c: CountrySearch) => ({
  title: `Google Ads zoekcampagne – ${c.nl.name} (MP | ${code(c.country)} | Search)`,
  description: `Zoekcampagne op Google Zoeken (zoekpartners uit) voor nieuwe zakelijke aanvragen, met drie advertentiegroepen die het campagnebudget delen: fabrikanten en merken, groothandels, en software en API. ${c.nl.focus} Start met "Maximaal aantal klikken" en een voorlopige max. CPC van € ${cap(c.country)}; per campagne overschakelen naar "Maximaal aantal conversies" zodra meting en leadkwaliteit stabiel zijn. Woordgroep en exact, koppen niet vastgezet. Bestemmingen: ${c.nl.pages}. Primaire conversie: geslaagde demo- of offerteaanvraag; gekwalificeerde leads uit Teamleader eerst als secundaire conversie. Details in het voorstel Google Ads 2027.`,
  en: {
    title: `Google Ads search campaign – ${c.en.name} (MP | ${code(c.country)} | Search)`,
    description: `Search campaign on Google Search (search partners off) for new business enquiries, with three ad groups sharing the campaign budget: manufacturers and brands, wholesalers, and software and API. ${c.en.focus} Start with Maximise Clicks and a provisional max. CPC of € ${capEn(c.country)}; switch each campaign to Maximise Conversions once tracking and lead quality are stable. Phrase and exact match, headlines unpinned. Destinations: ${c.en.pages}. Primary conversion: a successful demo or quote request; qualified leads from Teamleader as a secondary conversion at first. Details in the Google Ads 2027 proposal.`,
  },
});

const BRAND = {
  budget: 600,
  title: 'Google Ads merkcampagne – Medipim (MP | ALL | Brand)',
  description: 'Aparte merkcampagne op [medipim] in de negen markten, met lokale bestemmingen en waar nodig aparte taalgroepen. Woordgroep alleen testen als het zoektermenrapport nuttige varianten toont. Navigatieverkeer en vragen van bestaande klanten volgen we apart van acquisitie.',
  en: {
    title: 'Google Ads brand campaign – Medipim (MP | ALL | Brand)',
    description: 'Separate brand campaign on [medipim] in the nine markets, with local destinations and separate language groups where needed. Test phrase match only if the search terms report shows useful variants. Navigational traffic and existing-customer enquiries are tracked apart from acquisition.',
  },
};

const LAUNCH_TEXT = {
  title: 'Google Ads zoekcampagnes 2027 – opstart en evaluatie',
  description: 'Van meting en lead-afspraken in december tot de herverdeling eind maart: Keyword Planner per markt, de bestaande oplossingspagina’s verbeteren, gepauzeerd bouwen en testen, lanceren op 1 februari en twee keer per week zoektermen nakijken in de eerste maand. Eind maart gaan de reserve van € 5.217 en het plafond van de retargeting naar de groepen met relevante zoekopdrachten, geloofwaardige leadkwaliteit en ruimte om te besteden.',
  en: {
    title: 'Google Ads search campaigns 2027 – launch and review',
    description: 'From measurement and lead agreements in December to the reallocation at the end of March: Keyword Planner per market, improving the existing solution pages, building and testing paused, launching on 1 February and reviewing search terms twice a week in the first month. At the end of March the € 5,217 reserve and the remarketing ceiling go to the groups with relevant queries, credible lead quality and room to spend.',
  },
};

interface Step { dueDate: IsoDate; nl: string; en: string; owner: string; phase?: TodoPhase }

const LAUNCH_STEPS: Step[] = [
  { dueDate: '2026-12-15', nl: 'Google-tag, CMP en GA4 nakijken voor de zoekcampagnes', en: 'Review the Google tag, CMP and GA4 for the search campaigns', owner: TEAM.advertenties },
  { dueDate: '2026-12-18', nl: 'Leadfases, attributievelden en CRM-import (Teamleader) afspreken', en: 'Agree lead stages, attribution fields and the CRM import (Teamleader)', owner: TEAM.advertenties },
  { dueDate: '2027-01-08', nl: 'Keyword Planner per markt en intentie: volume en CPC nakijken, zoekwoorden en eerste groepen kiezen', en: 'Keyword Planner by market and intent: review volume and CPC, refine keywords and pick the first groups', owner: TEAM.advertenties },
  { dueDate: '2027-01-27', nl: 'Advertenties en bestemmingen toetsen aan het Google-beleid voor gezondheidszorg en geneesmiddelen', en: 'Check ads and destinations against Google’s healthcare and restricted drug terms policies', owner: TEAM.advertenties },
  { dueDate: '2027-01-29', nl: 'Review van de gepauzeerde campagnes, advertenties en bestemmingen', en: 'Review the paused campaigns, ads and destinations', owner: TEAM.ceo },
  { dueDate: '2027-02-01', nl: 'Klaar staande zoek- en merkcampagnes lanceren', en: 'Launch the ready search and brand campaigns', owner: TEAM.advertenties, phase: 'verdelen' },
  { dueDate: '2027-02-05', nl: 'Zoektermen nakijken en uitsluitingen aanvullen (eerste maand twee keer per week)', en: 'Review search terms and add negatives (twice a week in the first month)', owner: TEAM.advertenties },
  { dueDate: '2027-03-15', nl: 'Biedstrategie per campagne herzien waar de data het toelaat', en: 'Review the bidding per campaign where the data supports it', owner: TEAM.advertenties },
  { dueDate: '2027-03-31', nl: 'Evaluatie Q1: reserve en retargeting-plafond herverdelen en de Marketing Machine bijwerken', en: 'Q1 review: reallocate the reserve and remarketing ceiling and update the Marketing Machine', owner: TEAM.ceo },
];

const countrySteps = (c: CountrySearch): Step[] => [
  { dueDate: '2027-01-22', nl: `Oplossingspagina’s ${c.nl.name} verbeteren: oude en nieuwe verpakking, fiche vóór en na verrijking, voorbeeld met API-velden, demo-knop bovenaan`, en: `Improve the ${c.en.name} solution pages: old versus new pack, record before and after enrichment, sample API fields, demo CTA near the top`, owner: TEAM.advertenties, phase: 'maken' },
  { dueDate: '2027-01-22', nl: 'Advertentieteksten laten nalezen door een moedertaalspreker', en: 'Have the ad copy reviewed by a native speaker', owner: TEAM.advertenties, phase: 'maken' },
  { dueDate: '2027-01-27', nl: 'Campagne gepauzeerd bouwen; eind-URL’s, mobiele formulieren, tracking en offline import testen', en: 'Build the campaign paused; test final URLs, mobile forms, tracking and the offline import', owner: TEAM.advertenties, phase: 'verdelen' },
];

const base = (now: string) => ({
  type: 'campaign' as const,
  channel: 'Google Ads',
  status: 'gepland' as const,
  owner: TEAM.advertenties,
  campaign: GOOGLE_ADS,
  productTypes: PRODUCTS,
  createdAt: now,
  updatedAt: now,
});

const stepTodo = (item: Item, s: Step, id: string): Todo => ({
  id, itemId: item.id, title: s.nl, dueDate: s.dueDate, done: false, offsetDays: daysBetween(item.date, s.dueDate), owner: s.owner,
  ...(s.phase && { phase: s.phase }), translations: { en: { title: s.en } },
});

/** Every Google Ads 2027 item with its to-dos. */
export function buildGoogleAds(makeId: () => string, now: string): { items: Item[]; todos: Todo[] } {
  const items: Item[] = [];
  const todos: Todo[] = [];
  const launch: Item = {
    ...base(now), id: makeId(), title: LAUNCH_TEXT.title, description: LAUNCH_TEXT.description, date: '2026-12-14', endDate: '2027-03-31',
    audiences: AUDIENCES, countries: ['FR', 'DE', 'AT', 'GB'], languages: ['fr', 'de', 'en'],
    translations: { en: { ...LAUNCH_TEXT.en, campaign: GOOGLE_ADS_EN } },
  };
  items.push(launch);
  todos.push(...LAUNCH_STEPS.map((s) => stepTodo(launch, s, makeId())));
  for (const c of COUNTRY_SEARCH) {
    const text = searchText(c);
    const item: Item = {
      ...base(now), id: makeId(), title: text.title, description: text.description, date: LAUNCH, endDate: END, budgetPlanned: c.budget,
      audiences: AUDIENCES, countries: [c.country], languages: c.languages,
      translations: { en: { ...text.en, campaign: GOOGLE_ADS_EN } },
    };
    items.push(item);
    todos.push(...countrySteps(c).map((s) => stepTodo(item, s, makeId())));
  }
  items.push({
    ...base(now), id: makeId(), title: BRAND.title, description: BRAND.description, date: LAUNCH, endDate: END, budgetPlanned: BRAND.budget,
    audiences: ['producenten', 'groothandels', 'apothekers', 'ziekenhuizen'], countries: EXISTING_MARKETS, languages: ['nl', 'fr', 'de', 'en', 'es'],
    translations: { en: { ...BRAND.en, campaign: GOOGLE_ADS_EN } },
  });
  return { items, todos };
}

/**
 * Google Ads 2027 for data seeded before the review: adds the items once (skipped when anything is grouped under it) and
 * removes the two audience-led search campaigns they replace, unless someone finished one or booked costs on it.
 */
export function googleAds2027(data: { items: Item[] }, makeId: () => string): { items: Item[]; todos: Todo[]; deleteItems: string[] } {
  const replaced = SEARCH_CAMPAIGNS.map((c) => c.title);
  const deleteItems = data.items
    .filter((i) => i.type === 'campaign' && replaced.includes(i.title) && i.status !== 'klaar' && i.budgetActual == null)
    .map((i) => i.id);
  if (data.items.some((i) => i.campaign === GOOGLE_ADS)) return { items: [], todos: [], deleteItems };
  return { ...buildGoogleAds(makeId, new Date().toISOString()), deleteItems };
}
