import { describe, expect, it } from 'vitest';
import { byLine } from './budget';
import { buildSeed, decemberStart, googleFromDecember, rebalance2027, remarketingCeiling } from './seed';
import { GOOGLE_ADS, googleAds2027 } from './seed-google';
import { SEARCH_CAMPAIGNS, agencyFeeFor, agencyWithoutFairs, spread } from './seed-budget';
import { BUDGET_2027_AGENCY_WITHIN, SEED_BUDGETS } from './seed-content';
import type { Budget, Item, Todo } from './types';

const seed = () => { let n = 0; return buildSeed(() => `id${n++}`); };
const line = (data: { items: Item[]; budgets: Budget[] }, l: string) => byLine(data.items, data.budgets, 2027).rows.find((r) => r.line === l)!;
const amounts = (budgets: Budget[]) => Object.fromEntries(budgets.filter((b) => b.year === 2027).map((b) => [b.line, b.amount]));

describe('2027 budget plan', () => {
  it('plans Google Ads 2027 as reviewed, and the agency fee at 10% without the fairs, in the seed', () => {
    const data = seed();
    expect(amounts(data.budgets)).toEqual({
      beurzen_exposant: 60000, beurzen_bezoeker: 22000, email: 5524, linkedin: 16373, google: 26317, vakmedia: 18196,
      lidmaatschappen: 9104, chatgpt: 10916, agency: 10729, reserve: 10135,
    });
    expect(data.budgets.reduce((n, b) => n + b.amount, 0)).toBe(189294);
    expect(agencyFeeFor(data.budgets, 2027)).toBe(10729);
    expect(line(data, 'google')).toMatchObject({ budget: 26317, planned: 21100 });
    expect(line(data, 'agency')).toMatchObject({ budget: 10729, planned: 10729 });
    expect(data.items.some((i) => SEARCH_CAMPAIGNS.some((c) => c.title === i.title))).toBe(false);
    const google = data.items.filter((i) => i.campaign === GOOGLE_ADS);
    expect(google.map((i) => [i.title.replace(/^.*\((MP \|.*)\)$/, '$1'), i.budgetPlanned, i.countries.join(), i.owner])).toEqual([
      ['Google Ads zoekcampagnes 2027 – opstart en evaluatie', undefined, 'FR,DE,AT,GB', 'Ioana'],
      ['MP | FR | Search', 5500, 'FR', 'Ioana'],
      ['MP | DE | Search', 4500, 'DE', 'Ioana'],
      ['MP | AT | Search', 2000, 'AT', 'Ioana'],
      ['MP | UK | Search', 4500, 'GB', 'Ioana'],
      ['MP | ALL | Brand', 600, 'BE,FR,DE,GB,LU,AT,ES,US,AU', 'Ioana'],
    ]);
    expect(google.filter((i) => i.budgetPlanned).every((i) => i.date === '2026-12-07' && i.budgetYear === 2027)).toBe(true);
    expect(google.filter((i) => i.countries.length === 1).every((i) => data.todos.filter((t) => t.itemId === i.id).length === 3)).toBe(true);
    expect(data.todos.filter((t) => t.itemId === google[0].id).map((t) => t.owner)).toContain('Maarten');
    const retargeting = data.items.find((i) => i.title.startsWith('Google retargeting websitebezoekers (9'))!;
    expect(retargeting.budgetPlanned).toBe(4000);
    expect(retargeting.description).toContain('plafond van € 4.000');
    expect(data.items.find((i) => i.channel === 'Marketingbureau')!.description).toContain('zonder de beurzen');
  });

  it('splits an amount in whole euros in proportion, the rounding to the largest remainders', () => {
    expect(spread(8200, [5000, 14820, 23820, 16470, 8240, 9880])).toEqual([524, 1553, 2497, 1726, 864, 1036]);
    expect(spread(10, [1, 1, 1])).toEqual([4, 3, 3]);
    expect(spread(5, [0, 0])).toEqual([0, 0]);
  });

  it('brings older data to the seeded plan once, keeping amounts someone changed', () => {
    const fresh = seed();
    const added = new Set(fresh.items.filter((i) => i.campaign === GOOGLE_ADS || i.channel === 'Marketingbureau').map((i) => i.id));
    const retargeting = fresh.items.find((i) => i.title.startsWith('Google retargeting websitebezoekers (9'))!;
    const agencyItem = fresh.items.find((i) => i.channel === 'Marketingbureau')!;
    const older = {
      items: fresh.items.filter((i) => !added.has(i.id)).map((i) => (i.id === retargeting.id
        ? {
          ...i,
          date: '2027-01-01',
          budgetYear: undefined,
          budgetPlanned: 16470,
          description: i.description.replace(/Daarnaast lopen .*?gekwalificeerde leads\./, 'Het is de enige Google-campagne en krijgt het volledige Google-budget.').replace(/ Start op maandag 7 december 2026.*$/, ''),
          translations: { ...i.translations, en: { ...i.translations?.en, description: i.translations?.en?.description?.replace(/Search campaigns in .*?qualified leads\./, 'It is the only Google campaign and gets the whole Google budget.').replace(/ Starts on Monday 7 December 2026.*$/, '') } },
        }
        : i)),
      todos: fresh.todos.filter((t) => !added.has(t.itemId)),
      budgets: fresh.budgets.map((b) => ({ ...b, amount: b.line === 'agency' ? 18929 : BUDGET_2027_AGENCY_WITHIN[b.line] ?? b.amount })),
    };

    let m = 0;
    const first = rebalance2027(older, () => `m${m++}`);
    expect(first.budgets!.map((b) => [b.line, b.amount])).toEqual([['email', 5000], ['google', 23820]]);
    expect(first.items!.map((i) => i.title)).toEqual([...SEARCH_CAMPAIGNS.map((c) => c.title), retargeting.title, agencyItem.title]);
    expect(first.items!.find((i) => i.id === retargeting.id)!.description).toContain('Daarnaast lopen zoekcampagnes voor producenten en softwarehuizen');

    const merge = <T extends { id: string }>(base: T[], changes: T[]) => [...base.filter((b) => !changes.some((c) => c.id === b.id)), ...changes];
    const middle = { items: merge(older.items, first.items!), todos: [...older.todos, ...first.todos!], budgets: merge(older.budgets, first.budgets!) };
    const second = agencyWithoutFairs(middle);
    const after = { items: merge(middle.items, second.items), todos: middle.todos, budgets: merge(middle.budgets, second.budgets) };
    expect(amounts(after.budgets)).toEqual(amounts(SEED_BUDGETS));
    const fee = after.items.find((i) => i.channel === 'Marketingbureau')!;
    expect(fee).toMatchObject({ budgetPlanned: 10729, description: agencyItem.description });
    expect(fee.translations?.en?.description).toBe(agencyItem.translations?.en?.description);

    expect(rebalance2027(after, () => 'x')).toEqual({ budgets: [], items: [], todos: [] });

    let g = 0;
    const third = googleAds2027(after, () => `g${g++}`);
    expect(third.deleteItems).toHaveLength(2);
    const ceiling = remarketingCeiling(after.items);
    const kept = { items: merge(after.items.filter((i) => !third.deleteItems.includes(i.id)), [...third.items, ...ceiling]), todos: [...after.todos.filter((t) => !third.deleteItems.includes(t.itemId)), ...third.todos] };
    const fourth = decemberStart(kept, () => `d${g++}`);
    const started = { items: merge(kept.items, fourth.items), todos: merge(kept.todos, fourth.todos) };
    const fifth = googleFromDecember(started);
    expect(fifth.deleteItems).toHaveLength(1);
    const gone = new Set(fifth.deleteItems);
    const final = {
      items: merge(started.items, fifth.items!).filter((i) => !gone.has(i.id)),
      todos: merge(started.todos, fifth.todos!).filter((t) => !gone.has(t.itemId)),
      budgets: after.budgets,
    };
    const shape = (i: Item) => `${i.title}|${i.date}|${i.budgetPlanned ?? ''}|${i.countries.join()}|${i.description}`;
    const googleOf = (d: { items: Item[] }) => d.items.filter((i) => i.campaign === GOOGLE_ADS);
    expect(googleOf(final).map(shape).sort()).toEqual(googleOf(fresh).map(shape).sort());
    const todoShape = (d: { items: Item[]; todos: Todo[] }) => d.todos.filter((t) => googleOf(d).some((i) => i.id === t.itemId))
      .map((t) => `${d.items.find((i) => i.id === t.itemId)!.title}|${t.title}|${t.dueDate}|${t.offsetDays}|${t.phase ?? ''}|${t.owner}`).sort();
    expect(todoShape(final)).toEqual(todoShape(fresh));
    const finalRetargeting = final.items.find((i) => i.id === retargeting.id)!;
    expect([finalRetargeting.date, finalRetargeting.budgetPlanned, finalRetargeting.description, finalRetargeting.translations?.en?.description]).toEqual(['2026-12-07', 4000, retargeting.description, retargeting.translations?.en?.description]);
    expect(decemberStart(final, () => 'x')).toEqual({ items: [], todos: [] });
    expect(googleFromDecember(final)).toEqual({ items: [], todos: [], deleteItems: [] });
    expect(line(final, 'google')).toMatchObject(line(fresh, 'google'));
    expect(googleAds2027(final, () => 'x')).toEqual({ items: [], todos: [], deleteItems: [] });
    expect(remarketingCeiling(final.items)).toEqual([]);
    expect(remarketingCeiling(final.items.map((i) => (i.id === retargeting.id ? { ...i, budgetPlanned: 7000 } : i)))).toEqual([]);
    expect(agencyWithoutFairs(after)).toEqual({ budgets: [], items: [] });

    const editedFee = { ...middle, budgets: middle.budgets.map((b) => (b.line === 'agency' ? { ...b, amount: 15000 } : b)) };
    expect(agencyWithoutFairs(editedFee)).toEqual({ budgets: [], items: [] });
    const editedEmail = { ...older, budgets: older.budgets.map((b) => (b.line === 'email' ? { ...b, amount: 9000 } : b)) };
    expect(rebalance2027(editedEmail, () => 'x').budgets).toEqual([]);
  });
});

describe('LinkedIn boosts in the seed', () => {
  it('boosts every 2027 post within the LinkedIn line, next to the three LinkedIn Ads waves', () => {
    const data = seed();
    const posts = data.items.filter((i) => i.type === 'social' && i.date.startsWith('2027'));
    expect(posts.length).toBeGreaterThan(50);
    expect(posts.every((i) => i.budgetPlanned === 125)).toBe(true);
    const linkedin = line(data, 'linkedin');
    expect(linkedin.planned).toBe(6000 + posts.length * 125);
    expect(linkedin.planned).toBeLessThanOrEqual(linkedin.budget);
    expect(data.items.filter((i) => i.type === 'social' && i.status === 'klaar').every((i) => i.budgetPlanned == null)).toBe(true);
  });
});
