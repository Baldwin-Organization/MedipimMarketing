import { describe, expect, it } from 'vitest';
import { applyFilter, exportFileName, exportRows, fieldValue, splitName, uniqueByEmail, valueCounts, type Prospect } from './prospects';

const prospect = (p: Partial<Prospect>): Prospect => ({
  id: 'c1', concernId: 'GH-1', organisation: 'Phoenix', entity: null, audience: 'gh', profile: 'gh', segment: 'Binnenlandse groothandel met exportrecht',
  priority: 'A', hq: 'DE', country: 'DE', website: null, name: null, title: null, role: null, kind: 'functioneel',
  email: 'info@phoenix.de', emailCheck: 'bevestigd op bronpagina', phone: null, linkedin: null, origin: 'werkboek', ...p,
});

const contacts = [
  prospect({ id: 'a', email: 'info@phoenix.de' }),
  prospect({ id: 'b', organisation: 'Sanofi', audience: 'pr', profile: 'gh+pr', country: 'FR', priority: 'B', name: 'Claire Dubois', kind: 'persoon', email: 'claire.dubois@sanofi.com' }),
  prospect({ id: 'c', organisation: 'Pharmagest', audience: 'sw', profile: 'sw', country: 'FR', priority: 'geen doelgroep', email: 'contact@pharmagest.fr', emailCheck: 'niet gevonden op bronpagina' }),
  prospect({ id: 'd', organisation: 'Alliance Healthcare Česko', country: 'CZ', priority: null, email: 'obchod@alliance.cz' }),
];

describe('prospect filters', () => {
  it('reads market and priority from the country and the CRM priority', () => {
    expect(fieldValue(contacts[0], 'market')).toBe('bestaand');
    expect(fieldValue(contacts[3], 'market')).toBe('nieuw');
    expect(fieldValue(contacts[2], 'priority')).toBe('');
    expect(fieldValue(prospect({ country: null }), 'market')).toBe('');
  });

  it('combines conditions: any value within one, all conditions together', () => {
    const ids = (f: Parameters<typeof applyFilter>[1]) => applyFilter(contacts, f).map((p) => p.id);
    expect(ids({ search: '', conditions: [{ field: 'country', values: ['FR', 'CZ'] }] })).toEqual(['b', 'c', 'd']);
    expect(ids({ search: '', conditions: [{ field: 'country', values: ['FR', 'CZ'] }, { field: 'audience', values: ['gh'] }] })).toEqual(['d']);
    expect(ids({ search: '', conditions: [{ field: 'emailCheck', exclude: true, values: ['niet gevonden op bronpagina'] }] })).toEqual(['a', 'b', 'd']);
    expect(ids({ search: '', conditions: [{ field: 'priority', values: [''] }] })).toEqual(['c', 'd']);
  });

  it('tells pure wholesalers from organisations that also manufacture', () => {
    const ids = (f: Parameters<typeof applyFilter>[1]) => applyFilter(contacts, f).map((p) => p.id);
    expect(ids({ search: '', conditions: [{ field: 'profile', values: ['gh'] }] })).toEqual(['a', 'd']);
    expect(ids({ search: '', conditions: [{ field: 'profile', exclude: true, values: ['gh'] }] })).toEqual(['b', 'c']);
  });

  it('ignores conditions without values', () => {
    expect(applyFilter(contacts, { search: '', conditions: [{ field: 'role', values: [] }] })).toHaveLength(4);
  });

  it('searches every word, without accents or case', () => {
    expect(applyFilter(contacts, { search: 'ceSKO alliance', conditions: [] }).map((p) => p.id)).toEqual(['d']);
    expect(applyFilter(contacts, { search: 'dubois sanofi', conditions: [] }).map((p) => p.id)).toEqual(['b']);
  });

  it('counts values, most first', () => {
    expect(valueCounts(contacts, 'country')).toEqual([['FR', 2], ['CZ', 1], ['DE', 1]]);
  });
});

describe('export', () => {
  it('keeps one row per address, preferring a named person', () => {
    const twice = [prospect({ id: 'x', email: 'Sales@acme.com' }), prospect({ id: 'y', email: 'sales@acme.com ', name: 'Ann Peeters', kind: 'persoon' })];
    expect(uniqueByEmail(twice).map((p) => p.id)).toEqual(['y']);
  });

  it('splits names into a first name and the rest', () => {
    expect(splitName('Jan van den Berg')).toEqual({ first: 'Jan', last: 'van den Berg' });
    expect(splitName('  Claire  ')).toEqual({ first: 'Claire', last: '' });
    expect(splitName(null)).toEqual({ first: '', last: '' });
  });

  it('writes labelled rows, priority A first, then by organisation ignoring punctuation', () => {
    const rows = exportRows([...contacts, prospect({ organisation: '"Aurora" Pharma', priority: 'A', email: 'a@aurora.bg' })], { audience: (a) => a.toUpperCase(), country: (c) => `land ${c}`, kind: (k) => k, emailCheck: (e) => e, profile: (p) => `profiel ${p}` });
    expect(rows.map((r) => r.organisation)).toEqual(['"Aurora" Pharma', 'Phoenix', 'Sanofi', 'Alliance Healthcare Česko', 'Pharmagest']);
    expect(rows[2]).toMatchObject({ email: 'claire.dubois@sanofi.com', firstName: 'Claire', lastName: 'Dubois', audience: 'PR', profile: 'profiel gh+pr', country: 'land FR', priority: 'B', crmId: 'GH-1' });
  });

  it('names the file after the filter', () => {
    expect(exportFileName('Groothandels: DE/AT', '2026-11-30')).toBe('Groothandels- DE-AT 2026-11-30.xlsx');
    expect(exportFileName('  ', '2026-11-30')).toBe('crm-prospects 2026-11-30.xlsx');
  });
});
