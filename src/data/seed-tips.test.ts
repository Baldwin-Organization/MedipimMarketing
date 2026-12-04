import { describe, expect, it } from 'vitest';
import { buildSeed } from './seed';
import { PHARMACY_TIPS, PHARMACY_TIPS_CAMPAIGN, addPharmacyTips } from './seed-tips';

const build = () => { let n = 0; return buildSeed(() => `id${n++}`); };

describe('tips for Belgian pharmacies', () => {
  it('plans every tip once, for Belgian pharmacists in Dutch and French, linked to its content piece', () => {
    const { items, content } = build();
    const posts = items.filter((i) => i.campaign === PHARMACY_TIPS_CAMPAIGN);
    expect(posts.map((i) => i.contentId).sort()).toEqual(PHARMACY_TIPS.map((t) => t.id).sort());
    expect(posts.every((i) => i.countries.join() === 'BE' && i.languages.join() === 'nl,fr' && i.audiences.join() === 'apothekers')).toBe(true);
    expect(PHARMACY_TIPS.every((t) => content.find((p) => p.id === t.id)?.month === t.date.slice(0, 7))).toBe(true);
  });

  it('comes on top of the weekly Tuesday post, which keeps its dates', () => {
    const { items } = build();
    const dateOf = (contentId: string) => items.find((i) => i.contentId === contentId)?.date;
    expect([dateOf('content-why-data'), dateOf('content-girp-trends'), dateOf('content-dyk-photos')]).toEqual(['2027-01-12', '2027-05-25', '2027-06-01']);
  });

  it('publishes the antibiotics post on 18 December, with the copy in both languages due today', () => {
    const { items, todos } = build();
    const post = items.find((i) => i.contentId === 'content-be-antibiotics')!;
    expect(post.date).toBe('2026-12-18');
    const copy = todos.filter((t) => t.itemId === post.id && t.title === 'Copy schrijven');
    expect(copy.map((t) => [t.language, t.dueDate, t.owner])).toEqual([['nl', '2026-12-04', 'Nele'], ['fr', '2026-12-04', 'Nele']]);
  });

  it('keeps the colour search an idea until the colour data is complete', () => {
    const post = build().items.find((i) => i.contentId === 'content-be-pill-colour')!;
    expect(post.status).toBe('idee');
  });

  it('adds the tips with a boost to older data, and nothing once they are there', () => {
    const data = build();
    const ids = new Set(PHARMACY_TIPS.map((t) => t.id));
    const older = { ...data, content: data.content.filter((p) => !ids.has(p.id)) };
    const added = addPharmacyTips(older, () => 'x');
    expect(added.content).toHaveLength(PHARMACY_TIPS.length);
    expect(added.items.every((i) => i.budgetPlanned === 125)).toBe(true);
    expect(addPharmacyTips(data, () => 'x')).toEqual({ content: [], items: [], todos: [] });
  });
});
