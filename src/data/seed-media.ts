import { daysBetween } from './dates';
import { todosFromTemplate } from './schedule';
import { TEAM } from './team';
import type { Audience, IsoDate, Item, Todo } from './types';

export const TRADE_MEDIA_CAMPAIGN = 'Vakmedia 2027';
const TRADE_MEDIA_CAMPAIGN_EN = 'Trade media 2027';

/** Due date of the quote requests for the titles that publish no rates. */
export const QUOTE_DUE: IsoDate = '2026-12-04';
const QUOTE = { nl: 'Offerte en mediakit 2027 aanvragen', en: 'Request a quote and the 2027 media kit' };

interface Placement {
  medium: string;
  channel: 'Advertentie' | 'Advertorial';
  date: IsoDate;
  country: string;
  language: string;
  audiences: Audience[];
  budget: number;
  /** The title publishes no rates: the amount is an estimate until the quote is in. */
  quote?: boolean;
  nl: { title: string; description: string };
  en: { title: string; description: string };
}

const APOTHEKERS: Audience[] = ['apothekers'];
const PRODUCENTEN: Audience[] = ['producenten'];

/** Two placements per country around the fair where Medipim has a stand; together they spend the trade media line of 2027. */
export const PLACEMENTS: Placement[] = [
  {
    medium: 'Le Moniteur des pharmacies', channel: 'Advertentie', date: '2027-03-01', country: 'FR', language: 'fr', audiences: APOTHEKERS, budget: 3500, quote: true,
    nl: { title: 'Le Moniteur des pharmacies – nieuwsbriefbanners rond PharmagoraPlus', description: 'Pakket banners in de nieuwsbrief van Le Moniteur des pharmacies (55.168 lezers, 25% opent) in de twee weken voor PharmagoraPlus, met een uitnodiging naar de stand. Het bedrag is een schatting tot de offerte binnen is.' },
    en: { title: 'Le Moniteur des pharmacies – newsletter banners around PharmagoraPlus', description: 'A package of banners in the Le Moniteur des pharmacies newsletter (55,168 readers, 25% open it) in the two weeks before PharmagoraPlus, inviting readers to the stand. The amount is an estimate until the quote is in.' },
  },
  {
    medium: 'Pharmaceutiques', channel: 'Advertentie', date: '2027-03-08', country: 'FR', language: 'fr', audiences: PRODUCENTEN, budget: 1900,
    nl: { title: 'Pharmaceutiques – banner in het persoverzicht', description: 'Een week banner in het dagelijkse persoverzicht van Pharmaceutiques (20.000+ lezers in de farma-industrie), in de week van PharmagoraPlus, met een Franstalige klantcase voor merken.' },
    en: { title: 'Pharmaceutiques – banner in the press review', description: 'A week of banners in the Pharmaceutiques daily press review (20,000+ readers in the pharma industry), in the week of PharmagoraPlus, with a French-language customer case for brands.' },
  },
  {
    medium: 'Pharma Relations', channel: 'Advertorial', date: '2027-09-14', country: 'DE', language: 'de', audiences: PRODUCENTEN, budget: 2600,
    nl: { title: 'Pharma Relations – advertorial en nieuwsbriefbanner', description: 'Advertorial van één pagina (€ 1.650) en een banner in de wekelijkse nieuwsbrief (vanaf € 950) voor marketingbeslissers in de Duitse farma, twee weken voor Expopharm.' },
    en: { title: 'Pharma Relations – advertorial and newsletter banner', description: 'A one-page advertorial (€ 1,650) and a banner in the weekly newsletter (from € 950) for marketing decision-makers in German pharma, two weeks before Expopharm.' },
  },
  {
    medium: 'Pharmazeutische Zeitung', channel: 'Advertentie', date: '2027-09-23', country: 'DE', language: 'de', audiences: APOTHEKERS, budget: 3470,
    nl: { title: 'Pharmazeutische Zeitung – 1/3 pagina voor Expopharm', description: 'Advertentie op 1/3 pagina in de Pharmazeutische Zeitung (43.776 exemplaren, het grootste apotheekblad van Duitsland) in het nummer voor Expopharm, met een uitnodiging naar de stand. Tarief 2026: € 3.470.' },
    en: { title: 'Pharmazeutische Zeitung – 1/3 page before Expopharm', description: 'A 1/3-page ad in the Pharmazeutische Zeitung (43,776 copies, the largest pharmacy title in Germany) in the issue before Expopharm, inviting readers to the stand. 2026 rate: € 3,470.' },
  },
  {
    medium: 'Chemist+Druggist', channel: 'Advertentie', date: '2027-10-04', country: 'GB', language: 'en', audiences: APOTHEKERS, budget: 3000, quote: true,
    nl: { title: 'Chemist+Druggist – nieuwsbriefplaatsingen rond The Pharmacy Show', description: 'Plaatsingen in de nieuwsbrief van Chemist+Druggist (114.000 unieke bezoekers per maand) in de week voor The Pharmacy Show, met een uitnodiging naar de stand. Het bedrag is een schatting tot de offerte binnen is.' },
    en: { title: 'Chemist+Druggist – newsletter placements around The Pharmacy Show', description: 'Placements in the Chemist+Druggist newsletter (114,000 unique visitors a month) in the week before The Pharmacy Show, inviting readers to the stand. The amount is an estimate until the quote is in.' },
  },
  {
    medium: 'pharmaphorum Deep Dive', channel: 'Advertorial', date: '2027-10-05', country: 'GB', language: 'en', audiences: PRODUCENTEN, budget: 2000,
    nl: { title: 'pharmaphorum – gesponsord artikel', description: 'Gesponsord artikel op pharmaphorum (£ 1.750, tarief 2024) met een Engelstalige case over productdata voor merken, in de week van The Pharmacy Show.' },
    en: { title: 'pharmaphorum – sponsored feature', description: 'A sponsored feature on pharmaphorum (£ 1,750, 2024 rate) with an English-language case on product data for brands, in the week of The Pharmacy Show.' },
  },
];

function placementItem(p: Placement, id: string, now: string): Item {
  return {
    id,
    type: 'pr',
    title: p.nl.title,
    description: p.nl.description,
    channel: p.channel,
    medium: p.medium,
    date: p.date,
    status: 'gepland',
    budgetPlanned: p.budget,
    owner: TEAM.tekst,
    campaign: TRADE_MEDIA_CAMPAIGN,
    audiences: p.audiences,
    productTypes: ['geneesmiddelen'],
    countries: [p.country],
    languages: [p.language],
    translations: { en: { ...p.en, campaign: TRADE_MEDIA_CAMPAIGN_EN } },
    createdAt: now,
    updatedAt: now,
  };
}

/** The trade media placements with the default PR to-dos, and a quote request for the titles without published rates. */
export function buildPlacements(makeId: () => string, now: string, skip: (p: Placement) => boolean = () => false): { items: Item[]; todos: Todo[] } {
  const items: Item[] = [];
  const todos: Todo[] = [];
  for (const p of PLACEMENTS.filter((p) => !skip(p))) {
    const item = placementItem(p, makeId(), now);
    items.push(item);
    if (p.quote) {
      todos.push({ id: makeId(), itemId: item.id, title: QUOTE.nl, dueDate: QUOTE_DUE, done: false, offsetDays: daysBetween(item.date, QUOTE_DUE), owner: TEAM.tekst, translations: { en: { title: QUOTE.en } } });
    }
    todos.push(...todosFromTemplate(item, makeId));
  }
  return { items, todos };
}

/** The placements, for data seeded before them; one already planned in that medium under the trade media campaign is left alone. */
export function addPlacements(data: { items: Item[] }, makeId: () => string): { items: Item[]; todos: Todo[] } {
  const planned = (p: Placement) => data.items.some((i) => i.type === 'pr' && i.medium === p.medium && i.campaign === TRADE_MEDIA_CAMPAIGN);
  return buildPlacements(makeId, new Date().toISOString(), planned);
}
