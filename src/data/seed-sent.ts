import { TEAM } from './team';
import type { Audience, IsoDate, Item } from './types';

const PRICE_LISTS = { nl: 'Prijslijsten 2027', en: '2027 price lists' };
const API_V4 = { nl: 'API v3 naar v4', en: 'API v3 to v4' };
export const SENT_CAMPAIGNS = [PRICE_LISTS.nl, API_V4.nl];

interface SentMailing {
  channel: 'Nieuwsbrief industrie' | 'Productupdate';
  date: IsoDate;
  audiences: Audience[];
  languages: string[];
  campaign?: { nl: string; en: string };
  nl: { title: string; description: string };
  en: { title: string; description: string };
}

const INDUSTRY: Audience[] = ['producenten'];
/** The API clients are software houses, wholesalers and manufacturers that pull data from the Belgian platform. */
const API_CLIENTS: Audience[] = ['groothandels', 'producenten'];

/** Mailings Nele sent on her own to the Belgian market in November 2026, with the results from the newsletter tool. */
export const SENT_MAILINGS: SentMailing[] = [
  {
    channel: 'Productupdate', date: '2026-11-10', audiences: INDUSTRY, languages: ['nl'],
    nl: { title: 'BE-NL industrie – volgorde van afbeeldingen instellen', description: 'Mailing aan de Nederlandstalige Belgische industrie over het instellen van de volgorde van productafbeeldingen (herstelde versie). 527 ontvangers, 30,8% opende, 4,3% klikte.' },
    en: { title: 'BE-NL industry – setting the image order', description: 'Mailing to the Dutch-speaking Belgian industry on setting the order of product images (corrected version). 527 recipients, 30.8% opened, 4.3% clicked.' },
  },
  {
    channel: 'Productupdate', date: '2026-11-17', audiences: API_CLIENTS, languages: [], campaign: API_V4,
    nl: { title: 'BE API-klanten – migratie van v3 naar v4', description: 'Mailing aan de Belgische API-klanten: API v3 wordt uitgefaseerd, de overstap naar v4. 183 ontvangers, 62,6% opende, 6,6% klikte.' },
    en: { title: 'BE API clients – migration from v3 to v4', description: 'Mailing to the Belgian API clients: API v3 is being phased out, moving to v4. 183 recipients, 62.6% opened, 6.6% clicked.' },
  },
  {
    channel: 'Productupdate', date: '2026-11-18', audiences: API_CLIENTS, languages: [], campaign: API_V4,
    nl: { title: 'BE API-klanten – migratie van v3 naar v4 (extra lijst)', description: 'Dezelfde mailing over de uitfasering van API v3 aan een extra lijst API-klanten. 10 ontvangers, 60% opende, niemand klikte.' },
    en: { title: 'BE API clients – migration from v3 to v4 (extra list)', description: 'The same mailing on phasing out API v3, to an extra list of API clients. 10 recipients, 60% opened, no clicks.' },
  },
  {
    channel: 'Nieuwsbrief industrie', date: '2026-11-30', audiences: INDUSTRY, languages: ['nl'], campaign: PRICE_LISTS,
    nl: { title: 'BE-NL industrie – prijslijsten 2027 indienen', description: 'Mailing aan de Nederlandstalige Belgische industrie over het indienen van de prijslijsten 2027, met Medipim als het platform om dat te doen. 639 ontvangers, 29,4% opende, 5,6% klikte.' },
    en: { title: 'BE-NL industry – submitting the 2027 price lists', description: 'Mailing to the Dutch-speaking Belgian industry on submitting the 2027 price lists, with Medipim as the platform to do it. 639 recipients, 29.4% opened, 5.6% clicked.' },
  },
  {
    channel: 'Nieuwsbrief industrie', date: '2026-11-30', audiences: INDUSTRY, languages: ['fr'], campaign: PRICE_LISTS,
    nl: { title: 'BE-FR industrie – prijslijsten 2027 indienen', description: 'Mailing aan de Franstalige Belgische industrie over het indienen van de prijslijsten 2027, met Medipim als het platform om dat te doen. 254 ontvangers, 23,6% opende, 3,5% klikte.' },
    en: { title: 'BE-FR industry – submitting the 2027 price lists', description: 'Mailing to the French-speaking Belgian industry on submitting the 2027 price lists, with Medipim as the platform to do it. 254 recipients, 23.6% opened, 3.5% clicked.' },
  },
];

function sentItem(m: SentMailing, id: string, now: string): Item {
  return {
    id,
    type: 'email',
    title: m.nl.title,
    description: m.nl.description,
    channel: m.channel,
    date: m.date,
    status: 'klaar',
    owner: TEAM.mailing,
    campaign: m.campaign?.nl ?? '',
    audiences: m.audiences,
    productTypes: ['geneesmiddelen'],
    countries: ['BE'],
    languages: m.languages,
    translations: { en: { ...m.en, ...(m.campaign && { campaign: m.campaign.en }) } },
    createdAt: now,
    updatedAt: now,
  };
}

/** The sent mailings, done and without to-dos; one already in the calendar with the same title and date is left alone. */
export function buildSentMailings(makeId: () => string, now: string, existing: Item[] = []): Item[] {
  const present = (m: SentMailing) => existing.some((i) => i.title === m.nl.title && i.date === m.date);
  return SENT_MAILINGS.filter((m) => !present(m)).map((m) => sentItem(m, makeId(), now));
}
