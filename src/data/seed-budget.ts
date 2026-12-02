import { budgetLineOf, yearOf } from './budget';
import { EXISTING_MARKETS } from './dimensions';
import { todosFromTemplate } from './schedule';
import { TEAM } from './team';
import { AGENCY_SHARE } from './seed-content';
import type { Audience, Budget, BudgetLine, IsoDate, Item, Todo } from './types';

/** The 2027 e-mail and Google lines before the e-mail surplus moved to Google. */
export const EMAIL_GOOGLE_BEFORE = { email: 12350, google: 16470 };
export const EMAIL_GOOGLE_AFTER = { email: 5000, google: 23820 };

/** The e-mail surplus to Google for 2027, when both lines still hold the earlier amounts. */
export function emailToGoogle(budgets: Budget[]): Budget[] {
  const of = (line: Budget['line']) => budgets.find((b) => b.year === 2027 && b.line === line);
  const email = of('email');
  const google = of('google');
  if (email?.amount !== EMAIL_GOOGLE_BEFORE.email || google?.amount !== EMAIL_GOOGLE_BEFORE.google) return [];
  return [{ ...email, amount: EMAIL_GOOGLE_AFTER.email }, { ...google, amount: EMAIL_GOOGLE_AFTER.google }];
}

interface SearchCampaign {
  title: string;
  date: IsoDate;
  budget: number;
  audiences: Audience[];
  languages: string[];
  description: string;
  en: { title: string; description: string };
}

/** Search campaigns next to the retargeting; together with it they spend the Google line of 2027. */
export const SEARCH_CAMPAIGNS: SearchCampaign[] = [
  {
    title: 'Google Ads zoekcampagne – producenten en merken',
    date: '2027-02-01',
    budget: 4350,
    audiences: ['producenten'],
    languages: ['nl', 'fr', 'de', 'en', 'es'],
    description: 'Zoekcampagne op Google Ads voor fabrikanten en merken die hun productinformatie, beelden en prijzen tot bij apotheken en groothandels willen krijgen: zoektermen rond productdata, productfiches, beelden aanleveren en prijslijsten indienen, met een landingspagina voor merken. Loopt naast de retargeting en bereikt wie Medipim nog niet kent.',
    en: {
      title: 'Google Ads search campaign – manufacturers and brands',
      description: 'Google Ads search campaign for manufacturers and brands that want their product information, images and prices to reach pharmacies and wholesalers: search terms around product data, product sheets, supplying images and submitting price lists, with a landing page for brands. Runs next to the retargeting and reaches people who do not know Medipim yet.',
    },
  },
  {
    title: 'Google Ads zoekcampagne – softwarehuizen',
    date: '2027-03-01',
    budget: 3000,
    audiences: [],
    languages: ['nl', 'fr', 'de', 'en'],
    description: 'Zoekcampagne op Google Ads voor bouwers van apotheek-, groothandels- en webshopsoftware die farmaceutische productdata willen integreren: zoektermen rond een productdatabank, product-API en productdata per EAN of CNK, met een landingspagina over de Medipim-API. Loopt naast de retargeting en bereikt wie Medipim nog niet kent.',
    en: {
      title: 'Google Ads search campaign – software companies',
      description: 'Google Ads search campaign for builders of pharmacy, wholesale and web shop software that want to integrate pharmaceutical product data: search terms around a product database, a product API and product data per EAN or CNK, with a landing page about the Medipim API. Runs next to the retargeting and reaches people who do not know Medipim yet.',
    },
  },
];

function searchItem(c: SearchCampaign, id: string, now: string): Item {
  return {
    id,
    type: 'campaign',
    title: c.title,
    description: c.description,
    channel: 'Google Ads',
    date: c.date,
    endDate: '2027-12-31',
    status: 'gepland',
    budgetPlanned: c.budget,
    owner: TEAM.advertenties,
    campaign: '',
    audiences: c.audiences,
    productTypes: ['geneesmiddelen', 'cosmetica', 'voeding', 'baby'],
    countries: EXISTING_MARKETS,
    languages: c.languages,
    translations: { en: c.en },
    createdAt: now,
    updatedAt: now,
  };
}

/** The search campaigns with the default campaign to-dos; a campaign already there under its title is left alone. */
export function searchCampaigns(data: { items: Item[] }, makeId: () => string, now = new Date().toISOString()): { items: Item[]; todos: Todo[] } {
  const items = SEARCH_CAMPAIGNS
    .filter((c) => !data.items.some((i) => i.type === 'campaign' && i.title === c.title))
    .map((c) => searchItem(c, makeId(), now));
  return { items, todos: items.flatMap((i) => todosFromTemplate(i, makeId)) };
}

export const AGENCY_CHANNEL = 'Marketingbureau';
const AGENCY_TEXT = {
  title: 'Servicekost marketingbureau 2027',
  description: 'Jaarlijkse servicekost van het marketingbureau: 10% van het marketingbudget 2027 zonder de beurzen, binnen dat budget.',
  en: { title: 'Marketing agency service fee 2027', description: 'Yearly service fee of the marketing agency: 10% of the 2027 marketing budget without the fairs, within that budget.' },
};
const AGENCY_TEXT_BEFORE = { nl: '10% van het marketingbudget 2027, binnen', en: '10% of the 2027 marketing budget, within' };

const FAIR_LINES: BudgetLine[] = ['beurzen_exposant', 'beurzen_bezoeker'];
/** The lines that take the difference when the agency fee changes; the fairs and the reserve stay. */
const SPREAD_LINES: BudgetLine[] = ['email', 'linkedin', 'google', 'vakmedia', 'lidmaatschappen', 'chatgpt'];

/** The agency's share of a year's total budget without the fairs, the fee itself included. */
export function agencyFeeFor(budgets: Budget[], year: number): number {
  const inYear = budgets.filter((b) => b.year === year);
  const base = inYear.filter((b) => !FAIR_LINES.includes(b.line)).reduce((n, b) => n + b.amount, 0);
  return Math.round(AGENCY_SHARE * base);
}

/** Splits `amount` in whole euros in proportion to `weights`, the rounding going to the largest remainders. */
export function spread(amount: number, weights: number[]): number[] {
  const total = weights.reduce((n, w) => n + w, 0);
  if (!total) return weights.map(() => 0);
  const exact = weights.map((w) => (amount * w) / total);
  const parts = exact.map(Math.floor);
  const order = exact.map((e, i) => [e - Math.floor(e), i]).sort((a, b) => b[0] - a[0]);
  const rest = amount - parts.reduce((n, p) => n + p, 0);
  for (let k = 0; k < rest; k++) parts[order[k][1]]++;
  return parts;
}

/**
 * The 2027 agency fee at 10% of the budget without the fairs, for data where it is still 10% of the whole budget: the
 * difference goes in proportion to the e-mail, LinkedIn, Google, trade media, membership and ChatGPT lines, and the fee
 * item follows when nobody changed its amount. Edited fees stay as they are.
 */
export function agencyWithoutFairs(data: { items: Item[]; budgets: Budget[] }, now = new Date().toISOString()): { budgets: Budget[]; items: Item[] } {
  const inYear = data.budgets.filter((b) => b.year === 2027);
  const agency = inYear.find((b) => b.line === 'agency');
  const total = inYear.reduce((n, b) => n + b.amount, 0);
  if (!agency || agency.amount !== Math.round(AGENCY_SHARE * total)) return { budgets: [], items: [] };
  const fee = agencyFeeFor(data.budgets, 2027);
  const lines = inYear.filter((b) => SPREAD_LINES.includes(b.line));
  const extra = spread(agency.amount - fee, lines.map((b) => b.amount));
  const items = data.items
    .filter((i) => i.channel === AGENCY_CHANNEL && yearOf(i) === 2027 && i.budgetPlanned === agency.amount)
    .map((i) => ({
      ...i,
      budgetPlanned: fee,
      description: i.description.replace(AGENCY_TEXT_BEFORE.nl, '10% van het marketingbudget 2027 zonder de beurzen, binnen'),
      translations: { ...i.translations, en: { ...i.translations?.en, description: i.translations?.en?.description?.replace(AGENCY_TEXT_BEFORE.en, '10% of the 2027 marketing budget without the fairs, within') } },
      updatedAt: now,
    }));
  return { budgets: [{ ...agency, amount: fee }, ...lines.map((b, k) => ({ ...b, amount: b.amount + extra[k] }))], items };
}

/**
 * The agency's service fee for 2027 as planned, at the amount of its budget line. Skipped when that line has no budget
 * or already has an item.
 */
export function agencyFee(data: { items: Item[]; budgets: Budget[] }, makeId: () => string, now = new Date().toISOString()): Item[] {
  const amount = data.budgets.find((b) => b.year === 2027 && b.line === 'agency')?.amount;
  if (!amount || data.items.some((i) => yearOf(i) === 2027 && budgetLineOf(i) === 'agency')) return [];
  return [{
    id: makeId(),
    type: 'campaign',
    title: AGENCY_TEXT.title,
    description: AGENCY_TEXT.description,
    channel: AGENCY_CHANNEL,
    date: '2027-01-01',
    endDate: '2027-12-31',
    status: 'gepland',
    budgetPlanned: amount,
    owner: TEAM.ceo,
    campaign: '',
    audiences: [],
    productTypes: [],
    countries: [],
    languages: [],
    translations: { en: AGENCY_TEXT.en },
    createdAt: now,
    updatedAt: now,
  }];
}
