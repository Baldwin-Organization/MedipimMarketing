import { isExistingMarket } from './dimensions';
import type { Source } from './impact';
import type { ProspectCondition, ProspectField, ProspectFilter } from './types';

/** CRM audiences offered here: wholesalers, manufacturers, pharmacy software. Hospitals and agencies stay in the CRM. */
export type CrmAudience = 'gh' | 'pr' | 'sw';
export const CRM_AUDIENCES: CrmAudience[] = ['gh', 'pr', 'sw'];

/** A contact with an e-mail address in the MediMapper CRM, as /api/crm/prospects sends it (see `server/crm.mjs`). */
export interface Prospect {
  id: string;
  concernId: string;
  /** The concern: the group the CRM folds wholesalers, manufacturers or software houses into. */
  organisation: string;
  /** The legal entity named with the contact, when it differs from the concern. */
  entity: string | null;
  audience: CrmAudience;
  /**
   * What the organisation is across all its CRM records: the audiences joined with "+" in the order of
   * `CRM_AUDIENCES`, e.g. "gh" for a pure wholesaler or "gh+pr" for a wholesaler that also manufactures.
   */
  profile: string;
  segment: string | null;
  /** A, B, C, "geen doelgroep" or none, as in the CRM. */
  priority: string | null;
  hq: string | null;
  /** The contact's country, or the head office's when the contact has none. ISO 3166-1 alpha-2. */
  country: string | null;
  website: string | null;
  name: string | null;
  title: string | null;
  role: string | null;
  /** "persoon", "persoonlijk adres" (personal address without a name) or "functioneel" (shared mailbox). */
  kind: string | null;
  email: string;
  /** How the address was checked, e.g. "bevestigd op bronpagina". */
  emailCheck: string | null;
  phone: string | null;
  linkedin: string | null;
  origin: 'werkboek' | 'bizzy' | 'handmatig';
}

export interface ProspectsData {
  /** When the CRM was last imported. */
  builtAt: string | null;
  /** Addresses left out because their organisation objected to prospecting. */
  excludedObjection: number;
  contacts: Prospect[];
}

export async function fetchProspects(): Promise<Source<ProspectsData>> {
  try {
    const res = await fetch('/api/crm/prospects');
    const body = await res.json().catch(() => ({}));
    if (res.ok) return { state: 'ready', data: body as ProspectsData };
    return { state: body.error === 'not_configured' ? 'not_configured' : 'error', message: body.message };
  } catch (err) {
    return { state: 'error', message: err instanceof Error ? err.message : String(err) };
  }
}

export const PROSPECT_FIELDS: ProspectField[] = ['audience', 'profile', 'country', 'market', 'priority', 'segment', 'role', 'kind', 'emailCheck', 'origin'];

/** A new filter starts on an audience to pick and without the addresses the CRM could not find on their source page. */
export const newFilterConditions = (): ProspectCondition[] => [
  { field: 'audience', values: [] },
  { field: 'emailCheck', exclude: true, values: ['niet gevonden op bronpagina'] },
];

/** Priorities the CRM gives a concern; everything else counts as none. */
const PRIORITIES = ['A', 'B', 'C'];

/** The value a condition on `field` compares; an empty string when the prospect has none. */
export function fieldValue(p: Prospect, field: ProspectField): string {
  switch (field) {
    case 'market': return p.country ? (isExistingMarket(p.country) ? 'bestaand' : 'nieuw') : '';
    case 'priority': return p.priority && PRIORITIES.includes(p.priority) ? p.priority : '';
    default: return p[field] ?? '';
  }
}

/** Lower case without accents, so "Pharmacie" finds "pharmacie" and "Apotheke" finds "apothéke". */
export const fold = (text: string) => text.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

const searchText = (p: Prospect) => fold([p.organisation, p.entity, p.name, p.title, p.email, p.website].filter(Boolean).join(' '));

export function matchesCondition(p: Prospect, c: ProspectCondition): boolean {
  if (!c.values.length) return true;
  const hit = c.values.includes(fieldValue(p, c.field));
  return c.exclude ? !hit : hit;
}

/** The prospects that meet every condition and contain every search word. */
export function applyFilter(contacts: Prospect[], filter: Pick<ProspectFilter, 'conditions' | 'search'>): Prospect[] {
  const words = fold(filter.search).split(/\s+/).filter(Boolean);
  const conditions = filter.conditions.filter((c) => c.values.length);
  return contacts.filter((p) => {
    if (!conditions.every((c) => matchesCondition(p, c))) return false;
    if (!words.length) return true;
    const text = searchText(p);
    return words.every((w) => text.includes(w));
  });
}

/** How many prospects have each value of a field, most first; prospects without a value count under "". */
export function valueCounts(contacts: Prospect[], field: ProspectField): [string, number][] {
  const counts = new Map<string, number>();
  for (const p of contacts) {
    const v = fieldValue(p, field);
    counts.set(v, (counts.get(v) ?? 0) + 1);
  }
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

/** Reachable people first: a named person, then a personal address, then shared mailboxes. */
const reach = (p: Prospect) => (p.name ? 0 : p.kind === 'functioneel' ? 2 : 1);

/** One prospect per e-mail address, case-insensitive; a named person wins over a mailbox with the same address. */
export function uniqueByEmail(contacts: Prospect[]): Prospect[] {
  const best = new Map<string, Prospect>();
  for (const p of contacts) {
    const key = p.email.trim().toLowerCase();
    const current = best.get(key);
    if (!current || reach(p) < reach(current)) best.set(key, p);
  }
  return [...best.values()];
}

/** A first name and the rest as last name; the CRM keeps names whole, so "Jan van den Berg" gives "Jan" and "van den Berg". */
export function splitName(name: string | null): { first: string; last: string } {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return { first: '', last: '' };
  return { first: parts[0], last: parts.slice(1).join(' ') };
}

const names = new Intl.Collator('nl', { sensitivity: 'base', ignorePunctuation: true });
const priorityRank = (p: Prospect) => { const i = PRIORITIES.indexOf(fieldValue(p, 'priority')); return i < 0 ? PRIORITIES.length : i; };

/** Priority A first, then by organisation and name, ignoring quotes and other punctuation in front of a name. */
export const byPriority = (a: Prospect, b: Prospect) =>
  priorityRank(a) - priorityRank(b) || names.compare(a.organisation, b.organisation) || names.compare(a.name ?? '', b.name ?? '') || a.email.localeCompare(b.email);

/** Columns of the Excel export, in the order a newsletter tool reads them: the address first. */
export const EXPORT_COLUMNS = [
  'email', 'firstName', 'lastName', 'name', 'title', 'role', 'organisation', 'entity', 'audience', 'profile', 'segment',
  'country', 'priority', 'kind', 'emailCheck', 'website', 'phone', 'linkedin', 'crmId',
] as const;
export type ExportColumn = (typeof EXPORT_COLUMNS)[number];

/** One row per unique address, priority A first, with labels from `label` for coded values. */
export function exportRows(
  contacts: Prospect[],
  label: { audience: (a: CrmAudience) => string; country: (c: string) => string; kind: (k: string) => string; emailCheck: (e: string) => string; profile: (p: string) => string },
): Record<ExportColumn, string>[] {
  return uniqueByEmail(contacts)
    .sort(byPriority)
    .map((p) => {
      const { first, last } = splitName(p.name);
      return {
        email: p.email.trim(),
        firstName: first,
        lastName: last,
        name: p.name ?? '',
        title: p.title ?? '',
        role: p.role ?? '',
        organisation: p.organisation,
        entity: p.entity ?? '',
        audience: label.audience(p.audience),
        profile: p.profile ? label.profile(p.profile) : '',
        segment: p.segment ?? '',
        country: p.country ? label.country(p.country) : '',
        priority: fieldValue(p, 'priority'),
        kind: p.kind ? label.kind(p.kind) : '',
        emailCheck: p.emailCheck ? label.emailCheck(p.emailCheck) : '',
        website: p.website ?? '',
        phone: p.phone ?? '',
        linkedin: p.linkedin ?? '',
        crmId: p.concernId,
      };
    });
}

/** A file name for the export: the filter's name without characters file systems refuse. */
export function exportFileName(name: string, today: string): string {
  const base = name.trim().replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ') || 'crm-prospects';
  return `${base} ${today}.xlsx`;
}
