import { describe, expect, it } from 'vitest';
import { budgetLineOf } from './budget';
import { buildSeed } from './seed';
import { QUOTE_DUE, TRADE_MEDIA_CAMPAIGN, addPlacements } from './seed-media';
import { SEED_BUDGETS } from './seed-content';

const build = () => { let n = 0; return buildSeed(() => `id${n++}`); };

describe('trade media placements', () => {
  it('plans two placements in each of France, Germany and the UK for € 16.470, within the trade media line', () => {
    const items = build().items.filter((i) => i.campaign === TRADE_MEDIA_CAMPAIGN);
    expect(items).toHaveLength(6);
    expect(items.map((i) => i.countries[0]).sort()).toEqual(['DE', 'DE', 'FR', 'FR', 'GB', 'GB']);
    expect(items.every((i) => budgetLineOf(i) === 'vakmedia' && i.owner === 'Nele' && i.translations?.en?.title)).toBe(true);
    const total = items.reduce((n, i) => n + (i.budgetPlanned ?? 0), 0);
    expect(total).toBe(16470);
    expect(total).toBeLessThanOrEqual(SEED_BUDGETS.find((b) => b.line === 'vakmedia')!.amount);
  });

  it('asks Nele for quotes from the titles without published rates this week, and adds the PR steps', () => {
    const { items, todos } = build();
    const quotes = todos.filter((t) => t.dueDate === QUOTE_DUE && t.title.startsWith('Offerte'));
    expect(quotes.map((t) => items.find((i) => i.id === t.itemId)?.medium).sort()).toEqual(['Chemist+Druggist', 'Le Moniteur des pharmacies']);
    expect(quotes.every((t) => t.owner === 'Nele')).toBe(true);
    const pz = items.find((i) => i.medium === 'Pharmazeutische Zeitung')!;
    expect(todos.filter((t) => t.itemId === pz.id).map((t) => t.title)).toContain('Aanleveren bij het medium');
  });

  it('adds nothing to data that already has the placements', () => {
    expect(addPlacements(build(), () => 'x')).toEqual({ items: [], todos: [] });
  });
});
