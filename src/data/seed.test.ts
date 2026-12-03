import { describe, expect, it } from 'vitest';
import { GOOGLE_ADS } from './seed-google';
import { EXHIBITOR_BUDGET, addBudgetAndContent, agencyBudgets, agencyWithinBudget, addEvents, addVisits, addSeedTranslations, buildSeed, distributorPays, droppedEvents, duplicateEvents, eventsNotGoing, exhibitorBudgets, googleFromDecember, markExhibitors, markVisitors, addRetargeting, estimateEventBudgets, markViaMeditech, meditechAttends, reestimateVisits, mailLanguages, offHolidays, productionWeeks, removeMedimapper, retargetingInAllMarkets, splitRetargeting, teamChanges, startMidDecember, visitVital } from './seed';
import { beforeWeekend, daysBetween, shiftIso } from './dates';
import { PREVIOUS_OFFSETS } from './templates';
import { HOLIDAYS } from './dates';
import { visitorPostTexts } from './seed-events';
import { outboundWaveDates } from './seed-outbound';
import { moveItem } from './schedule';
import type { Budget, Item, Todo } from './types';
import { contentIdeasUpdate, weeklyFillUpdate } from './seed-content';
import { SENT_MAILINGS } from './seed-sent';

const seed = () => {
  let n = 0;
  return buildSeed(() => `id${n++}`).items.filter((i) => i.type === 'event');
};

describe('event participation', () => {
  it('marks the three exhibitor events with their budget, GIRP, Vital and Infarma as visited and leaves the rest undecided', () => {
    const events = seed();
    const exhibiting = events.filter((e) => e.participation === 'exposant');
    expect(exhibiting.map((e) => e.title).sort()).toEqual(['Expopharm', 'PharmagoraPlus', 'The Pharmacy Show']);
    expect(exhibiting.every((e) => e.status === 'gepland' && e.budgetPlanned === EXHIBITOR_BUDGET)).toBe(true);
    expect(events.filter((e) => e.participation === 'bezoeker').map((e) => [e.title, e.status])).toEqual([['Infarma', 'gepland'], ['APP Conference and Trade Exhibition', 'gepland'], ['Vital Annual Conference', 'gepland'], ['GIRP PharmaConnect 2027', 'gepland'], ['Pharmacy Connect', 'gepland']]);
    expect(events.filter((e) => e.participation === 'geen').map((e) => [e.title, e.status, e.budgetPlanned])).toEqual([
      ['World Health Expo Dubai', 'idee', undefined],
      ['Cann-Reg 2027', 'idee', undefined],
      ['Global Cannabis Regulatory Summit', 'idee', undefined],
      ['ICBC Berlin', 'idee', undefined],
    ]);
    expect(events.filter((e) => !e.participation)).toHaveLength(events.length - 12);
    expect(events.filter((e) => e.budgetPlanned)).toHaveLength(6);
  });

  it('updates existing data that predates the decision, once', () => {
    const old = seed().map(({ participation: _, ...e }) => ({ ...e, status: 'idee' as const }));
    const updated = markExhibitors(old);
    expect(updated).toHaveLength(3);
    expect(updated.every((e) => e.participation === 'exposant' && e.status === 'gepland')).toBe(true);
    expect(markExhibitors(seed())).toHaveLength(0);
  });

  it('keeps a participation that was already chosen', () => {
    const events = seed().map((e) => (e.title === 'Expopharm' ? { ...e, participation: 'bezoeker' as const } : e));
    expect(markExhibitors(events).some((e) => e.title === 'Expopharm')).toBe(false);
  });
});

describe('exhibitor budgets', () => {
  /** Events as seeded when five events had a stand and none had an amount. */
  const fiveStands = () => seed().map(({ budgetPlanned: _, ...e }) =>
    ['APP Conference and Trade Exhibition', 'GIRP PharmaConnect 2027'].includes(e.title) ? { ...e, participation: 'exposant' as const, status: 'gepland' as const } : e);

  it('gives the three stands their budget and takes the other two off the exhibitor line', () => {
    const updated = new Map(exhibitorBudgets(fiveStands()).map((e) => [e.title, e]));
    expect([...updated.keys()].sort()).toEqual(['APP Conference and Trade Exhibition', 'Expopharm', 'GIRP PharmaConnect 2027', 'PharmagoraPlus', 'The Pharmacy Show']);
    for (const title of ['Expopharm', 'PharmagoraPlus', 'The Pharmacy Show']) {
      expect(updated.get(title)).toMatchObject({ participation: 'exposant', budgetPlanned: EXHIBITOR_BUDGET });
    }
    for (const title of ['APP Conference and Trade Exhibition', 'GIRP PharmaConnect 2027']) {
      expect(updated.get(title)!.participation).toBeUndefined();
      expect(updated.get(title)!.status).toBe('idee');
    }
    expect(exhibitorBudgets(seed())).toHaveLength(0);
  });

  it('keeps amounts and participation someone entered', () => {
    const events = fiveStands().map((e) => {
      if (e.title === 'Expopharm') return { ...e, budgetPlanned: 35000 };
      if (e.title === 'The Pharmacy Show') return { ...e, participation: 'bezoeker' as const };
      if (e.title === 'GIRP PharmaConnect 2027') return { ...e, budgetPlanned: 8000 };
      return e;
    });
    const titles = exhibitorBudgets(events).map((e) => e.title).sort();
    expect(titles).toEqual(['APP Conference and Trade Exhibition', 'PharmagoraPlus']);
  });
});

describe('visited conferences', () => {
  it('marks GIRP as visited once it is off the exhibitor line, and only once', () => {
    const fiveStands = seed().map(({ budgetPlanned: _, ...e }) =>
      e.title === 'GIRP PharmaConnect 2027' ? { ...e, participation: 'exposant' as const, status: 'gepland' as const } : e);
    const afterBudgets = fiveStands.map((e) => exhibitorBudgets(fiveStands).find((u) => u.id === e.id) ?? e);
    const updated = markVisitors(afterBudgets);
    expect(updated.map((e) => [e.title, e.participation, e.status])).toEqual([['GIRP PharmaConnect 2027', 'bezoeker', 'gepland']]);
    expect(markVisitors(seed())).toHaveLength(0);
  });

  it('keeps a participation that was already chosen', () => {
    const events = seed().map((e) => (e.title === 'GIRP PharmaConnect 2027' ? { ...e, participation: 'geen' as const } : e));
    expect(markVisitors(events)).toHaveLength(0);
  });
});

describe('bilingual seed', () => {
  const all = () => {
    let n = 0;
    return buildSeed(() => `id${n++}`).items;
  };

  it('has English text for every seed item', () => {
    for (const i of all()) {
      const en = i.translations?.en;
      expect(en?.title, i.title).toBeTruthy();
      expect(en?.description, i.title).toBeTruthy();
      expect(en?.description).not.toBe(i.description);
      if (i.type === 'event') expect(en?.location, i.title).toBeTruthy();
      if (i.campaign === 'Nieuwe UX Belgisch platform') expect(en?.campaign).toBe('New UX Belgian platform');
      else if (i.campaign) expect(en?.campaign, i.title).toBeTruthy();
    }
    expect(all().find((i) => i.title.endsWith('(datum te bevestigen)'))?.translations?.en?.title).toMatch(/\(date to be confirmed\)$/);
  });

  it('adds translations to data seeded before them, except for edited text', () => {
    const old = all().map(({ translations: _, ...i }) => i);
    old[0] = { ...old[0], description: 'Eigen notitie' };
    const updated = addSeedTranslations(old);
    expect(updated).toHaveLength(old.length);
    expect(updated[0].translations?.en?.title).toBe(old[0].title);
    expect(updated[0].translations?.en?.description).toBeUndefined();
    expect(updated[1].translations?.en?.description).toBeTruthy();
    expect(addSeedTranslations(all())).toHaveLength(0);
  });
});

describe('budget plan and content mix', () => {
  const full = () => buildSeed(() => Math.random().toString(36));

  it('seeds the 2027 budget of € 189,294 with the agency at 10% of it without the fairs, and a content mix that adds up to 100%', () => {
    const { budgets, pillars, content, items } = full();
    expect(budgets.reduce((n, b) => n + b.amount, 0)).toBe(189294);
    expect(budgets.find((b) => b.line === 'agency')?.amount).toBe(Math.round(0.1 * (189294 - 60000 - 22000)));
    expect(budgets.find((b) => b.line === 'beurzen_exposant')?.amount).toBe(60000);
    expect(budgets.find((b) => b.line === 'beurzen_bezoeker')?.amount).toBe(22000);
    expect(pillars.reduce((n, p) => n + p.target, 0)).toBe(100);
    expect(content.every((c) => pillars.some((p) => p.id === c.pillarId) && c.translations?.en?.title)).toBe(true);
    expect(items.filter((i) => i.contentId === 'content-ux-launch')).toHaveLength(3);
  });

  it('adds them to existing data only where that part is still empty', () => {
    const { items, todos } = full();
    const old = { items: items.map(({ contentId: _c, ...i }) => i), todos, budgets: [], pillars: [], content: [], revenues: [], prospectFilters: [] };
    const changes = addBudgetAndContent(old);
    expect(changes.budgets).toHaveLength(10);
    expect(changes.pillars).toHaveLength(5);
    expect(changes.items?.every((i) => i.contentId)).toBe(true);
    expect(changes.items).toHaveLength(3);

    const filled = full();
    const none = addBudgetAndContent(filled);
    expect([none.budgets, none.pillars, none.content, none.items].every((list) => list?.length === 0)).toBe(true);
  });
});

describe('content ideas from the team', () => {
  it('adds the new ideas and revises only seed pieces nobody edited', () => {
    const { content, pillars } = buildSeed(() => 'x');
    const before = content
      .filter((p) => !['content-did-you-know', 'content-photography'].includes(p.id))
      .map((p) => (p.id === 'content-customer-quotes' ? { ...p, title: 'old', description: 'Reeks van vier LinkedIn-posts met telkens één citaat van een klant en een portretfoto.' } : p))
      .map((p) => (p.id === 'content-behind-scenes' ? { ...p, description: 'Door het team aangepast' } : p));
    const changes = contentIdeasUpdate(before, pillars, '');
    expect(changes.map((p) => p.id).sort()).toEqual(['content-customer-quotes', 'content-did-you-know', 'content-photography']);
    expect(changes.find((p) => p.id === 'content-customer-quotes')).toMatchObject({ title: 'Een klant aan het woord', recurring: true });
    expect(contentIdeasUpdate(content, pillars, '')).toHaveLength(0);
  });
});

describe('events in the Gulf region', () => {
  it('seeds DUPHAT and CPHI Middle East undecided, WHX not attended, and adds them once to older data', () => {
    let n = 0;
    const { items } = buildSeed(() => `id${n++}`);
    const gulf = items.filter((i) => ['World Health Expo Dubai', 'DUPHAT 2027', 'CPHI Middle East'].includes(i.title));
    expect(gulf.map((i) => [i.title, i.countries, i.participation, i.status])).toEqual([
      ['World Health Expo Dubai', ['AE'], 'geen', 'idee'],
      ['DUPHAT 2027', ['AE'], undefined, 'idee'],
      ['CPHI Middle East', ['SA'], undefined, 'idee'],
    ]);
    expect(gulf.every((i) => i.translations?.en?.description)).toBe(true);

    const old = items.filter((i) => !gulf.includes(i));
    expect(addEvents(old, () => 'new')).toHaveLength(3);
    expect(addEvents(items, () => 'new')).toHaveLength(0);
  });

  it('removes the copies a doubled update added, keeping the one someone worked on', () => {
    const events = seed();
    const copies = addEvents(events.filter((e) => !['World Health Expo Dubai', 'DUPHAT 2027', 'CPHI Middle East'].includes(e.title)), (() => {
      let n = 0;
      return () => `copy${n++}`;
    })());
    expect(duplicateEvents([...events, ...copies], [])).toEqual(copies.filter((c) => !c.participation).map((c) => c.id));
    expect(duplicateEvents(events, [])).toHaveLength(0);

    const duphat = events.find((e) => e.title === 'DUPHAT 2027')!;
    const copy = copies.find((e) => e.title === 'DUPHAT 2027')!;
    const edited = { ...copy, owner: 'Nele', updatedAt: 'later' };
    expect(duplicateEvents([duphat, edited], [])).toEqual([duphat.id]);
    expect(duplicateEvents([{ ...duphat, owner: 'Kjell', updatedAt: 'later' }, edited], [])).toEqual([]);
  });
});

describe('Pharmacy Connect', () => {
  it('seeds it in Sydney, Meditech going, and adds only it once to older data', () => {
    let n = 0;
    const { items } = buildSeed(() => `id${n++}`);
    const pc = items.find((i) => i.title === 'Pharmacy Connect')!;
    expect([pc.date, pc.endDate, pc.countries, pc.participation, pc.status]).toEqual(['2027-09-07', '2027-09-09', ['AU'], 'bezoeker', 'gepland']);
    expect(pc.translations?.en?.location).toBe('Sydney, Australia');

    const old = items.filter((i) => i !== pc);
    expect(addEvents(old, () => 'new', ['Pharmacy Connect']).map((i) => i.title)).toEqual(['Pharmacy Connect']);
    expect(addEvents(items, () => 'new', ['Pharmacy Connect'])).toHaveLength(0);
  });
});

describe('weekly rhythm 2027', () => {
  it('adds the single posts per pillar once, to data that predates them', () => {
    const { content, pillars } = buildSeed(() => 'x');
    const fill = content.filter((p) => /^content-(dyk|sq|mf|cq|team)-|^content-(autumn-fairs|year-review)$/.test(p.id));
    expect(fill).toHaveLength(28);
    const perPillar = Object.fromEntries(pillars.map((p) => [p.id, fill.filter((c) => c.pillarId === p.id).length]));
    expect(perPillar).toEqual({ 'pillar-product': 11, 'pillar-data': 3, 'pillar-customers': 8, 'pillar-sector': 2, 'pillar-team': 4 });
    expect(fill.every((p) => p.month?.startsWith('2027') && !p.recurring && p.translations?.en?.title)).toBe(true);

    const old = content.filter((p) => !fill.includes(p));
    expect(weeklyFillUpdate(old, pillars, '')).toHaveLength(28);
    expect(weeklyFillUpdate(content, pillars, '')).toHaveLength(0);
  });
});

describe('Google retargeting campaign', () => {
  const build = () => { let n = 0; return buildSeed(() => `id${n++}`); };

  const googleAds = (items: Item[]) => items.filter((i) => i.type === 'campaign' && i.channel === 'Google Ads');

  const retargetingOf = (items: Item[]) => items.find((i) => i.title === 'Google retargeting websitebezoekers (9 markten)')!;

  it('runs on Google Ads in the nine markets from 7 December 2026, with its costs in 2027', () => {
    const data = build();
    expect(googleAds(data.items).filter((i) => i.title.startsWith('Google retargeting'))).toHaveLength(1);
    const campaign = retargetingOf(data.items);
    const markets = { countries: ['BE', 'FR', 'DE', 'GB', 'LU', 'AT', 'ES', 'US', 'AU'], languages: ['nl', 'fr', 'de', 'en', 'es'], status: 'gepland', owner: 'Ioana' };
    expect(campaign).toMatchObject({ ...markets, date: '2026-12-07', endDate: '2027-12-31', budgetYear: 2027, budgetPlanned: 4000 });
    expect(campaign.translations?.en?.title).toBeTruthy();
    const todos = data.todos.filter((t) => t.itemId === campaign.id);
    expect(todos.map((t) => [t.title, t.dueDate]).sort()).toEqual([
      ['Advertenties maken per taal (NL, FR, DE, EN, ES)', '2026-12-03'],
      ['Frequentielimiet instellen en campagne starten', '2026-12-07'],
      ['Google-tag en Consent Mode v2 nakijken op medipim.com', '2026-12-01'],
      ['Remarketingdoelgroep per markt aanmaken', '2026-12-02'],
      ['Tussentijdse evaluatie en bijsturen', '2027-01-15'],
    ]);
    expect(todos.every((t) => t.translations?.en?.title && t.offsetDays === daysBetween(campaign.date, t.dueDate))).toBe(true);
  });

  it('splits a campaign seeded with the whole budget from 17 December, once, keeping the set-up to-dos', () => {
    const data = build();
    expect(splitRetargeting(data, () => 'x')).toEqual({ items: [], todos: [] });
    const { budgetYear: _, ...campaign } = retargetingOf(data.items);
    const older = { ...campaign, date: '2026-12-17', budgetPlanned: 16470 };
    const items = data.items.map((i) => (i.id === campaign.id ? older : i));
    let n = 0;
    const changes = splitRetargeting({ items }, () => `new${n++}`);
    expect(changes.items.map((i) => [i.id, i.date, i.endDate, i.budgetPlanned])).toEqual([[campaign.id, '2026-12-17', '2026-12-31', 600], ['new0', '2027-01-01', '2027-12-31', 16470]]);
    expect(changes.items[0].title).toBe('Google retargeting websitebezoekers – opstart december 2026');
    expect(changes.todos.map((t) => [t.itemId, t.dueDate, t.owner])).toEqual([['new0', '2027-01-15', 'Ioana']]);
    expect(splitRetargeting({ items: items.map((i) => (i.id === campaign.id ? { ...older, budgetPlanned: 12000 } : i)) }, () => 'x').items).toEqual([]);
  });

  it('moves older data from four markets to nine, once, keeping an amount someone entered', () => {
    const data = build();
    expect(retargetingInAllMarkets(data)).toEqual({ items: [], todos: [] });
    const campaign = retargetingOf(data.items);
    const { title } = campaign;
    const older = { ...campaign, title: 'Google retargeting websitebezoekers (BE, FR, AU, DE)', countries: ['BE', 'FR', 'AU', 'DE'], budgetPlanned: 9000 };
    const todos = data.todos.map((t) => (t.itemId === campaign.id && t.title === 'Remarketingdoelgroep per markt aanmaken' ? { ...t, title: 'Remarketingdoelgroep per land aanmaken (BE, FR, AU, DE)' } : t));
    const changes = retargetingInAllMarkets({ items: data.items.map((i) => (i.id === campaign.id ? older : i)), todos });
    expect(changes.items.map((i) => [i.title, i.countries.length, i.budgetPlanned])).toEqual([[title, 9, 9000]]);
    expect(changes.todos.map((t) => t.title)).toEqual(['Remarketingdoelgroep per markt aanmaken']);
    expect(addRetargeting({ ...data, items: data.items.map((i) => (i.id === campaign.id ? older : i)) })).toEqual({});
  });

  it('takes over the December set-up, once, unless someone booked costs on it', () => {
    const data = build();
    const { budgetYear: _, ...campaign } = retargetingOf(data.items);
    const before = (text = '') => text.replace(/ (Start op maandag|Starts on Monday) 7 December 2026.*$/i, '');
    const older = { ...campaign, date: '2027-01-04', description: before(campaign.description), translations: { en: { ...campaign.translations?.en, description: before(campaign.translations?.en?.description) } } };
    const setup = { ...older, id: 'setup', title: 'Google retargeting websitebezoekers – opstart december 2026', date: '2026-12-07', endDate: '2026-12-23', budgetPlanned: 600 };
    const items = [...data.items.map((i) => (i.id === campaign.id ? older : i)), setup];
    const todos = data.todos.map((t) => (t.itemId === campaign.id && t.title !== 'Tussentijdse evaluatie en bijsturen' ? { ...t, itemId: 'setup', offsetDays: 0 } : t));
    const changes = googleFromDecember({ items, todos });
    expect(changes.deleteItems).toEqual(['setup']);
    expect(changes.items!.map((i) => [i.id, i.date, i.budgetYear, i.description, i.translations?.en?.description])).toEqual([[campaign.id, '2026-12-07', 2027, campaign.description, campaign.translations?.en?.description]]);
    const shape = (t: Todo) => [t.itemId, t.title, t.dueDate, t.offsetDays];
    expect(changes.todos!.map(shape).sort()).toEqual(data.todos.filter((t) => t.itemId === campaign.id).map(shape).sort());
    expect(googleFromDecember({ items: items.map((i) => (i.id === 'setup' ? { ...i, budgetActual: 450 } : i)), todos }).deleteItems).toEqual([]);
  });

  it('is added once to data that predates it', () => {
    const data = build();
    expect(addRetargeting(data)).toEqual({});
    const old = { ...data, items: data.items.filter((i) => i.type !== 'campaign'), todos: [] };
    const added = addRetargeting(old);
    expect(added.items).toHaveLength(2);
    expect(added.todos!.every((t) => added.items!.some((i) => i.id === t.itemId))).toBe(true);
  });
});

describe('Medipim only', () => {
  it('seeds no Medimapper anywhere, and rewrites it to Medipim in older data', () => {
    let n = 0;
    const data = buildSeed(() => `id${n++}`);
    expect(JSON.stringify(data)).not.toMatch(/Medimapper/);

    const piece = data.content.find((p) => p.id === 'content-medimapper-numbers')!;
    const pillar = data.pillars.find((p) => p.id === 'pillar-data')!;
    const todo = data.todos[0];
    const old = {
      items: [{ ...data.items[0], description: 'Uitnodiging om af te spreken over Medimapper en grensoverschrijdende productdata.' }],
      todos: [{ ...todo, title: 'Medimapper-demo en one-pager klaarzetten', translations: { en: { title: 'Prepare the Medimapper demo and one-pager' } } }],
      content: [{ ...piece, title: 'Medimapper: de Europese markt in cijfers', translations: { en: { title: 'Medimapper: the European market in numbers' } } }],
      pillars: [{ ...pillar, description: 'Kwaliteit van productdata, standaarden zoals GS1 en SNOMED, regelgeving en marktinzichten uit Medimapper.' }],
    };
    const changes = removeMedimapper(old);
    expect(JSON.stringify(changes)).not.toMatch(/Medimapper/);
    expect(changes.items?.[0].description).toBe('Uitnodiging om af te spreken over Medipim en grensoverschrijdende productdata.');
    expect([changes.todos?.[0].title, changes.todos?.[0].translations?.en?.title]).toEqual(['Medipim-demo en one-pager klaarzetten', 'Prepare the Medipim demo and one-pager']);
    expect([changes.content?.[0].title, changes.content?.[0].translations?.en?.title]).toEqual([piece.title, piece.translations?.en?.title]);
    expect(changes.pillars?.[0].description).toBe(pillar.description);
    expect(removeMedimapper(data)).toEqual({ items: [], todos: [], content: [], pillars: [] });
  });
});

describe('start in the week of 14 December 2026', () => {
  const build = () => { let n = 0; return buildSeed(() => `id${n++}`); };

  it('plans nothing before 14 December but the announcement and the mailings that went out, and no to-do before the first production week', () => {
    const data = build();
    const sent = new Set(SENT_MAILINGS.map((m) => m.nl.title));
    const early = data.items.filter((i) => i.date < '2026-12-14' && i.channel !== 'Google Ads');
    expect(early.filter((i) => !sent.has(i.title)).map((i) => [i.title, i.date, i.status])).toEqual([['Aankondiging nieuwe UX Belgisch platform', '2026-11-23', 'klaar']]);
    expect(early.filter((i) => sent.has(i.title)).every((i) => i.status === 'klaar' && !data.todos.some((t) => t.itemId === i.id))).toBe(true);
    expect(data.todos.every((t) => t.dueDate >= '2026-11-30')).toBe(true);
    expect(data.items.filter((i) => i.date < '2026-12-14' && i.channel === 'Google Ads').map((i) => [i.title, i.date]).sort()).toEqual([
      ['Google Ads merkcampagne – Medipim (MP | ALL | Brand)', '2026-12-07'],
      ['Google Ads zoekcampagne – Duitsland (MP | DE | Search)', '2026-12-07'],
      ['Google Ads zoekcampagne – Frankrijk (MP | FR | Search)', '2026-12-07'],
      ['Google Ads zoekcampagne – Oostenrijk (MP | AT | Search)', '2026-12-07'],
      ['Google Ads zoekcampagne – Verenigd Koninkrijk (MP | UK | Search)', '2026-12-07'],
      ['Google Ads zoekcampagnes 2027 – opstart en evaluatie', '2026-12-03'],
      ['Google retargeting websitebezoekers (9 markten)', '2026-12-07'],
    ]);
    expect(data.content.filter((p) => ['content-ux-tour', 'content-new-ux-highlights', 'content-new-ux-question'].includes(p.id)).every((p) => !p.month)).toBe(true);
  });

  it('moves older data to the same start, and leaves items someone moved alone', () => {
    const fresh = build();
    const old: Record<string, string> = {
      'Aankondiging nieuwe UX Belgisch platform': '2026-11-23',
      'Nieuwe UX Belgisch platform – post Medipim-pagina': '2026-11-25',
      'Nieuwsbrief: nieuwe UX van het platform': '2026-11-27',
    };
    let todos = fresh.todos;
    const items = fresh.items.map((i) => {
      if (!old[i.title]) return i;
      const back = moveItem(i, todos, old[i.title]);
      todos = todos.map((t) => back.todos.find((b) => b.id === t.id) ?? t);
      return back.item;
    });
    const followUp = { ...items.find((i) => i.title === 'Eindejaarsgroet van het team')!, id: 'follow-up', date: '2026-12-01', contentId: 'content-ux-tour' };
    const moved = { ...items.find((i) => i.type === 'campaign' && i.channel === 'Google Ads')!, date: '2026-12-03' };
    const content = fresh.content.map((p) => (p.id === 'content-ux-tour' ? { ...p, month: '2026-12' } : p.id === 'content-ux-launch' ? { ...p, month: '2026-11', status: 'gedeeld' as const } : p));

    const changes = startMidDecember({ items: [...items.map((i) => (i.id === moved.id ? moved : i)), followUp], todos, content });
    expect(changes.items!.map((i) => [i.title, i.date])).toEqual(Object.keys(old).slice(1).map((t) => [t, fresh.items.find((i) => i.title === t)!.date]));
    for (const t of changes.todos!) expect(t.dueDate).toBe(fresh.todos.find((f) => f.id === t.id)!.dueDate);
    expect(changes.todos).toHaveLength(8);
    expect(changes.deleteItems).toEqual(['follow-up']);
    expect(changes.content!.map((p) => [p.id, p.month, p.status])).toEqual([['content-ux-launch', '2026-12', 'klaar'], ['content-ux-tour', undefined, 'idee']]);
  });
});

describe('event budgets from the decisions', () => {
  it('gives every attended event an amount, and fills older data without touching entered amounts', () => {
    let n = 0;
    const { items } = buildSeed(() => `id${n++}`);
    const attended = items.filter((i) => i.type === 'event' && (i.participation === 'exposant' || i.participation === 'bezoeker'));
    expect(attended.map((i) => [i.title, i.budgetPlanned])).toEqual([
      ['PharmagoraPlus', 20000],
      ['Infarma', 3000],
      ['APP Conference and Trade Exhibition', 0],
      ['Vital Annual Conference', 13000],
      ['GIRP PharmaConnect 2027', 4000],
      ['Pharmacy Connect', 0],
      ['Expopharm', 20000],
      ['The Pharmacy Show', 20000],
    ]);
    expect(estimateEventBudgets(items)).toEqual([]);

    const older = items.map((i) => {
      if (i.title === 'GIRP PharmaConnect 2027') return { ...i, budgetPlanned: undefined };
      if (i.title === 'DMEA') return { ...i, participation: 'bezoeker' as const };
      if (i.title === 'CPHI China') return { ...i, participation: 'campagne' as const, budgetActual: 800 };
      if (i.title === 'Infarma') return { ...i, participation: 'geen' as const };
      return i;
    });
    expect(estimateEventBudgets(older).map((i) => [i.title, i.budgetPlanned])).toEqual([['DMEA', 2500], ['GIRP PharmaConnect 2027', 4000]]);
  });
});

describe('agency budget', () => {
  it('adds the agency at 10% of the other lines to years without it, once', () => {
    const budgets: Budget[] = [
      { id: '2027:linkedin', year: 2027, line: 'linkedin', amount: 18000 },
      { id: '2027:google', year: 2027, line: 'google', amount: 22005 },
      { id: '2028:linkedin', year: 2028, line: 'linkedin', amount: 5000 },
      { id: '2028:agency', year: 2028, line: 'agency', amount: 1234 },
    ];
    expect(agencyBudgets(budgets)).toEqual([{ id: '2027:agency', year: 2027, line: 'agency', amount: 4001 }]);
    expect(agencyBudgets([...budgets, ...agencyBudgets(budgets)])).toEqual([]);
  });

  it('takes the agency out of the 2027 total instead of adding it, leaving edited lines alone', () => {
    const onTop: Budget[] = [
      { id: '2027:beurzen_exposant', year: 2027, line: 'beurzen_exposant', amount: 60000 },
      { id: '2027:beurzen_bezoeker', year: 2027, line: 'beurzen_bezoeker', amount: 22000 },
      { id: '2027:email', year: 2027, line: 'email', amount: 15000 },
      { id: '2027:linkedin', year: 2027, line: 'linkedin', amount: 18000 },
      { id: '2027:google', year: 2027, line: 'google', amount: 20000 },
      { id: '2027:vakmedia', year: 2027, line: 'vakmedia', amount: 20000 },
      { id: '2027:lidmaatschappen', year: 2027, line: 'lidmaatschappen', amount: 10000 },
      { id: '2027:chatgpt', year: 2027, line: 'chatgpt', amount: 12000 },
      { id: '2027:agency', year: 2027, line: 'agency', amount: 18929 },
      { id: '2027:reserve', year: 2027, line: 'reserve', amount: 12294 },
    ];
    const changed = agencyWithinBudget(onTop);
    const after = onTop.map((b) => changed.find((c) => c.id === b.id) ?? b);
    expect(after.reduce((n, b) => n + b.amount, 0)).toBe(189294);
    expect(agencyWithinBudget(after)).toEqual([]);
    const edited = onTop.map((b) => (b.line === 'google' ? { ...b, amount: 25000 } : b));
    expect(agencyWithinBudget(edited).some((b) => b.line === 'google')).toBe(false);
  });
});

describe('dropped events', () => {
  it('leaves GS1 Global Healthcare out of the seed and removes it with its posts from older data', () => {
    let n = 0;
    const { items } = buildSeed(() => `id${n++}`);
    expect(items.some((i) => i.title.startsWith('GS1 Global Healthcare') || i.campaign.startsWith('GS1 Global Healthcare'))).toBe(false);
    expect(droppedEvents(items)).toEqual([]);
    const gs1 = { ...items.find((i) => i.title === 'GS1 Connect')!, id: 'gs1', title: 'GS1 Global Healthcare Conference', participation: 'bezoeker' as const };
    const post = { ...items.find((i) => i.type === 'social')!, id: 'post', campaign: 'GS1 Global Healthcare Conference' };
    expect(droppedEvents([...items, gs1, post])).toEqual(['gs1', 'post']);
  });
});

describe('visits re-estimated', () => {
  it('moves a visit still at the earlier estimate to the new one and leaves entered amounts', () => {
    let n = 0;
    const { items } = buildSeed(() => `id${n++}`);
    const visit = (title: string, budgetPlanned: number) => ({ ...items.find((i) => i.title === title)!, participation: 'bezoeker' as const, budgetPlanned });
    const older = [visit('Cann-Reg 2027', 3500), visit('DMEA', 2500), { ...visit('Cann-Reg 2027', 3000), id: 'edited' }];
    expect(reestimateVisits(older).map((i) => [i.id, i.budgetPlanned])).toEqual([[older[0].id, 2500]]);
    expect(reestimateVisits(reestimateVisits(older))).toEqual([]);
  });
});

describe('events Meditech attends', () => {
  it('are visits at no cost to Medipim, with the visitor plan, also in older data unless someone decided already', () => {
    let n = 0;
    const { items, todos } = buildSeed(() => `id${n++}`);
    const via = items.filter((i) => ['World Health Expo Dubai', 'Pharmacy Connect'].includes(i.title));
    const pc = via.find((i) => i.title === 'Pharmacy Connect')!;
    expect([pc.participation, pc.budgetPlanned, pc.status]).toEqual(['bezoeker', 0, 'gepland']);
    expect(pc.description.toLowerCase().endsWith('budgetneutraal voor medipim.') && pc.translations?.en?.description?.toLowerCase().endsWith('budget-neutral for medipim.')).toBe(true);
    expect(pc.description).toContain('distributeur in Australië');
    expect(pc.description).not.toContain('Meditech');
    expect(todos.some((t) => t.itemId === pc.id)).toBe(true);
    expect(estimateEventBudgets([pc])).toEqual([]);

    const older = via.map(({ participation: _, budgetPlanned: _b, ...i }, k) => ({ ...i, status: 'idee' as const, ...(k === 1 && { participation: 'exposant' as const }) }));
    expect(markViaMeditech(older).map((i) => i.title)).toEqual(['World Health Expo Dubai']);
  });

  it('turns the earlier "not going" into a visit with its posts and preparation, once', () => {
    let n = 0;
    const data = buildSeed(() => `id${n++}`);
    const ids = new Set(data.items.filter((i) => ['World Health Expo Dubai', 'Pharmacy Connect'].includes(i.title)).map((i) => i.id));
    const before = {
      items: data.items
        .filter((i) => !(ids.has(i.id) ? false : ['World Health Expo Dubai', 'Pharmacy Connect'].includes(i.campaign)))
        .map((i) => (ids.has(i.id) ? {
          ...i,
          participation: 'geen' as const,
          budgetPlanned: 0,
          description: i.description.replace(/Beslissing: .*$/, 'Beslissing: budgetneutraal voor Medipim, Meditech gaat.'),
          translations: { en: { ...i.translations?.en, description: i.translations?.en?.description?.replace(/Decision: .*$/, 'Decision: budget-neutral for Medipim, Meditech attends.') } },
        } : i)),
      todos: data.todos.filter((t) => !ids.has(t.itemId) && !data.items.some((i) => i.id === t.itemId && ['World Health Expo Dubai', 'Pharmacy Connect'].includes(i.campaign))),
    };
    let m = 0;
    const changes = meditechAttends(before, () => `m${m++}`);
    const events = changes.items.filter((i) => ids.has(i.id));
    expect(events.map((i) => [i.participation, i.budgetPlanned])).toEqual([['bezoeker', 0], ['bezoeker', 0]]);
    expect(events.every((i) => i.description.endsWith('budgetneutraal voor Medipim.') && i.translations?.en?.description?.endsWith('budget-neutral for Medipim.'))).toBe(true);
    expect(changes.items.filter((i) => i.type === 'social').map((i) => i.campaign).sort()).toEqual(['Pharmacy Connect', 'Pharmacy Connect', 'World Health Expo Dubai', 'World Health Expo Dubai']);
    expect(changes.todos.every((t) => t.dueDate >= '2026-11-30')).toBe(true);
    expect(meditechAttends({ items: [...before.items.filter((i) => !ids.has(i.id)), ...changes.items], todos: [...before.todos, ...changes.todos] }, () => 'x')).toEqual({ items: [], todos: [] });
  });
});

describe('events Medipim does not attend', () => {
  it('drops the planned amount, open preparation and open posts in older data, keeps done work, once', () => {
    let n = 0;
    const fresh = buildSeed(() => `id${n++}`);
    const whx = fresh.items.find((i) => i.title === 'World Health Expo Dubai')!;
    const cannReg = fresh.items.find((i) => i.title === 'Cann-Reg 2027')!;
    const strip = (text = '') => text.replace(/\n\n(Beslissing|Decision): .*$/, '');
    const visit = (i: Item, budgetPlanned: number): Item => ({ ...i, participation: 'bezoeker', status: 'gepland', budgetPlanned, description: strip(i.description), translations: { en: { ...i.translations?.en, description: strip(i.translations?.en?.description) } } });
    const post = (id: string, status: Item['status']): Item => ({ ...whx, id, type: 'social', title: `Post ${id}`, campaign: whx.title, status, participation: undefined });
    const prep = (id: string, done: boolean): Todo => ({ id, itemId: whx.id, title: 'Reis boeken', dueDate: '2026-12-01', done, offsetDays: -55 });
    const items = fresh.items.map((i) => (i.id === whx.id ? visit(i, 0) : i.id === cannReg.id ? visit(i, 2500) : i));
    const before = { items: [...items, post('open', 'gepland'), post('sent', 'klaar')], todos: [...fresh.todos, prep('t-open', false), prep('t-done', true)] };

    const changes = eventsNotGoing(before);
    expect(changes.items!.map((i) => [i.title, i.participation, i.status, i.budgetPlanned])).toEqual([
      ['World Health Expo Dubai', 'geen', 'idee', undefined],
      ['Cann-Reg 2027', 'geen', 'idee', undefined],
    ]);
    expect(changes.items!.every((i) => i.description.endsWith('Beslissing: Medipim gaat niet.') && !i.description.includes('Meditech') && i.translations?.en?.description?.endsWith('Decision: Medipim does not attend.'))).toBe(true);
    expect(changes.deleteItems).toEqual(['open']);
    expect(changes.deleteTodos).toEqual(['t-open']);
    expect(eventsNotGoing({ items: fresh.items, todos: fresh.todos })).toEqual({ items: [], deleteItems: [], deleteTodos: [] });
  });
});

describe('APP Conference, paid by the distributor', () => {
  const APP = 'APP Conference and Trade Exhibition';

  it('is a visit at no cost to Medipim in the seed', () => {
    let n = 0;
    const { items, todos } = buildSeed(() => `id${n++}`);
    const app = items.find((i) => i.title === APP)!;
    expect(app).toMatchObject({ participation: 'bezoeker', budgetPlanned: 0, status: 'gepland' });
    expect(app.description).toContain('distributeur in Australië betaalt de kosten');
    expect(app.translations?.en?.description).toContain('distributor in Australia pays the costs');
    expect(todos.some((t) => t.itemId === app.id)).toBe(true);
  });

  it('sets older data to no cost, keeps a chosen stand, plans an undecided one, once', () => {
    let n = 0;
    const data = buildSeed(() => `id${n++}`);
    const seeded = data.items.find((i) => i.title === APP)!;
    const strip = (i: Item): Item => ({ ...i, participation: undefined, budgetPlanned: undefined, status: 'idee', description: i.description.replace(/\n\nBeslissing: .*$/, '') });
    const others = data.items.filter((i) => i.id !== seeded.id && i.campaign !== APP);
    const todos = data.todos.filter((t) => t.itemId !== seeded.id && !data.items.some((i) => i.id === t.itemId && i.campaign === APP));

    let m = 0;
    const undecided = distributorPays({ items: [...others, strip(seeded)], todos }, () => `m${m++}`);
    expect(undecided.items.find((i) => i.id === seeded.id)).toMatchObject({ participation: 'bezoeker', budgetPlanned: 0, status: 'gepland' });
    expect(undecided.todos.length).toBeGreaterThan(0);

    const stand = { ...strip(seeded), participation: 'exposant' as const, status: 'gepland' as const, budgetPlanned: 30000 };
    const standTodos = [...todos, { id: 't', itemId: seeded.id, title: 'x', dueDate: '2027-01-10', done: false, offsetDays: -67 }];
    const exhibiting = distributorPays({ items: [...others, stand], todos: standTodos }, () => 'x');
    expect(exhibiting.items).toHaveLength(1);
    expect(exhibiting.items[0]).toMatchObject({ participation: 'exposant', budgetPlanned: 0 });
    expect(exhibiting.todos).toEqual([]);

    expect(distributorPays({ items: [...others, ...exhibiting.items], todos: standTodos }, () => 'x')).toEqual({ items: [], todos: [] });
  });

  it('takes Pharmacy Connect over from Meditech in older data, swapping the note, once', () => {
    let n = 0;
    const data = buildSeed(() => `id${n++}`);
    const pc = data.items.find((i) => i.title === 'Pharmacy Connect')!;
    const strip = (text = '') => text.replace(/\n\n(Beslissing|Decision): .*$/, '');
    const viaMeditech = {
      ...pc,
      description: `${strip(pc.description)}\n\nBeslissing: iemand van Medipim gaat mee met Meditech, budgetneutraal voor Medipim.`,
      translations: { en: { ...pc.translations?.en, description: `${strip(pc.translations?.en?.description)}\n\nDecision: someone from Medipim attends together with Meditech, budget-neutral for Medipim.` } },
    };
    const items = data.items.map((i) => (i.id === pc.id ? viaMeditech : i));
    const changes = distributorPays({ items, todos: data.todos }, () => 'x');
    expect(changes.items).toHaveLength(1);
    expect(changes.items[0]).toMatchObject({ participation: 'bezoeker', budgetPlanned: 0 });
    expect(changes.items[0].description).toBe(pc.description);
    expect(changes.items[0].translations?.en?.description).toBe(pc.translations?.en?.description);
    expect(changes.todos).toEqual([]);
  });
});

describe('Vital Annual Conference', () => {
  const VITAL = 'Vital Annual Conference';

  it('is a four-day visit with its estimate, posts and preparation in the seed', () => {
    let n = 0;
    const { items, todos } = buildSeed(() => `id${n++}`);
    const vital = items.find((i) => i.title === VITAL)!;
    expect(vital).toMatchObject({ date: '2027-05-02', endDate: '2027-05-05', participation: 'bezoeker', status: 'gepland', budgetPlanned: 13000 });
    expect(todos.some((t) => t.itemId === vital.id)).toBe(true);
    expect(items.some((i) => i.type === 'social' && i.campaign === VITAL)).toBe(true);
  });

  it('updates older data once, keeping what someone changed', () => {
    let n = 0;
    const data = buildSeed(() => `id${n++}`);
    const seeded = data.items.find((i) => i.title === VITAL)!;
    const older: Item = {
      ...seeded, endDate: '2027-05-02', participation: undefined, status: 'idee', budgetPlanned: undefined,
      description: seeded.description.replace(/^.*?(?=\n\n)/, 'Meerdaagse bijeenkomst die de Canadese farmaceutische keten samenbrengt voor sectorbesprekingen en samenwerking. 2 mei is de startdatum volgens de organisator; controleer de volledige congresdata bij Vital.'),
    };
    const others = data.items.filter((i) => i.id !== seeded.id && i.campaign !== VITAL);
    const todos = data.todos.filter((t) => t.itemId !== seeded.id && !data.items.some((i) => i.id === t.itemId && i.campaign === VITAL));

    let m = 0;
    const changes = visitVital({ items: [...others, older], todos }, () => `m${m++}`);
    expect(changes.items.find((i) => i.id === seeded.id)).toMatchObject({ endDate: '2027-05-05', participation: 'bezoeker', status: 'gepland', budgetPlanned: 13000, description: seeded.description });
    expect(changes.todos.length).toBeGreaterThan(0);
    expect(visitVital({ items: [...others, ...changes.items], todos: [...todos, ...changes.todos] }, () => 'x')).toEqual({ items: [], todos: [] });

    const skipped = { ...older, participation: 'geen' as const, endDate: '2027-05-03' };
    expect(visitVital({ items: [...others, skipped], todos }, () => 'x')).toEqual({ items: [], todos: [] });
  });
});

describe('Infarma', () => {
  it('is a visit with its estimate, posts and preparation in the seed', () => {
    let n = 0;
    const { items, todos } = buildSeed(() => `id${n++}`);
    const infarma = items.find((i) => i.title === 'Infarma')!;
    expect(infarma).toMatchObject({ participation: 'bezoeker', status: 'gepland', budgetPlanned: 3000 });
    expect(todos.some((t) => t.itemId === infarma.id)).toBe(true);
    expect(items.some((i) => i.type === 'social' && i.campaign === 'Infarma')).toBe(true);
  });

  it('becomes a visit in older data once, unless someone decided otherwise', () => {
    let n = 0;
    const data = buildSeed(() => `id${n++}`);
    const seeded = data.items.find((i) => i.title === 'Infarma')!;
    const older: Item = { ...seeded, participation: undefined, status: 'idee', budgetPlanned: undefined };
    const others = data.items.filter((i) => i.id !== seeded.id && i.campaign !== 'Infarma');
    const todos = data.todos.filter((t) => t.itemId !== seeded.id && !data.items.some((i) => i.id === t.itemId && i.campaign === 'Infarma'));

    let m = 0;
    const changes = addVisits({ items: [...others, older], todos }, () => `m${m++}`, ['Infarma']);
    expect(changes.items.find((i) => i.id === seeded.id)).toMatchObject({ participation: 'bezoeker', status: 'gepland', budgetPlanned: 3000 });
    expect(changes.todos.some((t) => t.itemId === seeded.id)).toBe(true);
    expect(addVisits({ items: [...others, ...changes.items], todos: [...todos, ...changes.todos] }, () => 'x', ['Infarma'])).toEqual({ items: [], todos: [] });

    const campaign = { ...older, participation: 'campagne' as const };
    expect(addVisits({ items: [...others, campaign], todos }, () => 'x', ['Infarma'])).toEqual({ items: [], todos: [] });
  });
});

describe('production weeks', () => {
  const build = () => { let n = 0; return buildSeed(() => `id${n++}`); };

  it('makes content two weeks before it goes out and distributes it in the days before', () => {
    const data = build();
    const byId = new Map(data.items.map((i) => [i.id, i]));
    const making = data.todos.filter((t) => t.phase === 'maken');
    const weekly = making.filter((t) => byId.get(t.itemId)!.channel === 'LinkedIn · Medipim' && byId.get(t.itemId)!.date >= '2026-12-28');
    expect(weekly.length).toBeGreaterThan(100);
    expect(weekly.every((t) => t.offsetDays <= -11)).toBe(true);
    expect(data.todos.filter((t) => t.phase === 'verdelen').every((t) => t.offsetDays >= -7)).toBe(true);
    expect(data.todos.every((t) => ![0, 6].includes(new Date(t.dueDate).getDay()) || byId.get(t.itemId)!.type === 'event')).toBe(true);
    const page = data.items.find((i) => i.title === 'Nieuwe UX Belgisch platform – post Medipim-pagina')!;
    expect(data.todos.filter((t) => t.itemId === page.id).map((t) => [t.dueDate, t.phase])).toEqual([['2026-12-01', 'maken'], ['2026-12-02', 'maken'], ['2026-12-14', 'verdelen']]);
  });

  it('moves older data to the production weeks once, and leaves to-dos someone moved or finished', () => {
    const fresh = build();
    const byId = new Map(fresh.items.map((i) => [i.id, i]));
    const previousDue: Record<string, string> = {
      'Tekst schrijven@Nieuwe UX Belgisch platform – post Medipim-pagina': '2026-12-14', 'Visual kiezen@Nieuwe UX Belgisch platform – post Medipim-pagina': '2026-12-14',
      'Inplannen op de Medipim-pagina@Nieuwe UX Belgisch platform – post Medipim-pagina': '2026-12-15', 'Tekst en visuals maken@Nieuwsbrief: nieuwe UX van het platform': '2026-12-16',
      'Testmail versturen en goedkeuring vragen@Nieuwsbrief: nieuwe UX van het platform': '2026-12-17',
    };
    const older = fresh.todos.flatMap((t) => {
      const item = byId.get(t.itemId)!;
      const { phase: _, ...plain } = t;
      const at = (dueDate: string) => ({ ...plain, dueDate, offsetDays: daysBetween(item.date, dueDate) });
      if (t.title === 'Advertentieteksten en visuals maken' && item.channel === 'LinkedIn Ads') return [];
      if (t.title === 'Voorbeeld per land of segment kiezen en mail schrijven') return [{ ...at(shiftIso(item.date, -5)), title: 'Voorbeeld per land of segment kiezen' }];
      if (t.title === 'Mail schrijven en vertalen') return [at(shiftIso(item.date, -6))];
      const due = previousDue[`${t.title}@${item.title}`];
      if (due) return [at(due)];
      const previous = PREVIOUS_OFFSETS[`${item.type}:${t.title}`];
      if (previous != null) return [at(beforeWeekend(shiftIso(item.date, previous)))];
      if (item.type === 'event' && t.dueDate < '2026-12-14') return [at('2026-12-14')];
      return [plain];
    });
    const items = fresh.items.map((i) => (i.title === 'Aankondiging nieuwe UX Belgisch platform' ? { ...i, date: '2026-12-14' } : i));
    const content = fresh.content.map((p) => (p.id === 'content-ux-launch' ? { ...p, month: '2026-12', status: 'klaar' as const } : p));
    const moved = older.find((t) => t.title === 'Copy schrijven' && byId.get(t.itemId)!.date > '2027-02-01')!;
    const finished = older.find((t) => t.title === 'Visual maken' && byId.get(t.itemId)!.date > '2027-02-01')!;
    const todos = older.map((t) => (t.id === moved.id ? { ...t, dueDate: shiftIso(t.dueDate, 3), offsetDays: t.offsetDays + 3 } : t.id === finished.id ? { ...t, done: true } : t));

    let m = 0;
    const changes = productionWeeks({ items, todos, content }, () => `m${m++}`);
    const after = new Map<string, Todo>(todos.map((t) => [t.id, t]));
    for (const t of changes.todos!) after.set(t.id, t);
    const result = [...after.values()];
    const added = result.filter((t) => t.id.startsWith('m'));
    expect(added.map((t) => t.title)).toEqual(Array(3).fill('Advertentieteksten en visuals maken'));
    const expected = fresh.todos.filter((t) => t.id !== moved.id && t.id !== finished.id && byId.get(t.itemId)!.campaign !== GOOGLE_ADS && !(t.title === 'Advertentieteksten en visuals maken' && byId.get(t.itemId)!.channel === 'LinkedIn Ads'));
    for (const t of expected) expect([t.title, after.get(t.id)!.dueDate, after.get(t.id)!.phase]).toEqual([t.title, t.dueDate, t.phase]);
    expect(after.get(moved.id)!.dueDate).toBe(todos.find((t) => t.id === moved.id)!.dueDate);
    expect(after.get(finished.id)!.dueDate).toBe(finished.dueDate);
    expect(changes.items!.map((i) => [i.title, i.date, i.status])).toEqual([['Aankondiging nieuwe UX Belgisch platform', '2026-11-23', 'klaar']]);
    expect(changes.content!.map((p) => [p.id, p.month, p.status])).toEqual([['content-ux-launch', '2026-11', 'gedeeld']]);

    const again = productionWeeks({ items: items.map((i) => changes.items!.find((c) => c.id === i.id) ?? i), todos: result, content: content.map((p) => changes.content!.find((c) => c.id === p.id) ?? p) }, () => 'x');
    expect(again).toEqual({ items: [], todos: [], content: [] });
  });
});

describe('team roles', () => {
  const build = () => { let n = 0; return buildSeed(() => `id${n++}`); };

  it('gives every content and distribution step an owner, with four eyes on approval', () => {
    const data = build();
    const byId = new Map(data.items.map((i) => [i.id, i]));
    expect(data.todos.filter((t) => t.phase && !t.owner)).toEqual([]);
    const owners = (channel: string, title: string) => [...new Set(data.todos.filter((t) => t.title === title && byId.get(t.itemId)!.channel === channel).map((t) => t.owner))];
    expect(owners('LinkedIn · Medipim', 'Copy schrijven')).toEqual(['Nele']);
    expect(owners('LinkedIn · Medipim', 'Visual maken')).toEqual(['Kjell']);
    expect(owners('LinkedIn · Medipim', 'Goedkeuring vragen')).toEqual(['Maarten']);
    expect(owners('LinkedIn · Medipim', 'Inplannen in tool')).toEqual(['Ioana']);
    expect(owners('LinkedIn · Maarten (CEO)', 'Copy schrijven')).toEqual(['Maarten']);
    expect(owners('LinkedIn · Maarten (CEO)', 'Goedkeuring vragen')).toEqual(['Nele']);
    expect(owners('Outbound-sequentie', 'Contacten verrijken in Bizzy: masterdata, e-commerce en marketing')).toEqual(['Maarten']);
    expect(owners('Outbound-sequentie', 'Mail schrijven en vertalen')).toEqual(['Nele']);
    expect(owners('LinkedIn Ads', 'Matched audience uploaden en advertenties starten')).toEqual(['Ioana']);
    expect(data.items.filter((i) => i.type === 'campaign' && i.channel !== 'Marketingbureau').every((i) => i.owner === 'Ioana')).toBe(true);
    expect(data.items.find((i) => i.channel === 'Marketingbureau')?.owner).toBe('Maarten');
    expect(data.todos.filter((t) => t.title === 'Registreren en ticket kopen').every((t) => !t.owner)).toBe(true);
    expect(teamChanges(data)).toEqual({ items: [], todos: [] });
  });

  it('assigns older data once and keeps owners someone chose', () => {
    const data = build();
    const items = data.items.map((i) => (i.type === 'social' && i.title.startsWith('Medipim Academy') ? { ...i, owner: 'Kjell' } : { ...i, owner: '' }));
    const chosen = data.todos.find((t) => t.title === 'Copy schrijven')!;
    const todos = data.todos.map(({ owner: _, ...t }) => (t.id === chosen.id ? { ...t, owner: 'Ioana' } : t));
    const changes = teamChanges({ items, todos });
    expect(changes.items!.some((i) => i.title.startsWith('Medipim Academy'))).toBe(false);
    expect(changes.todos!.some((t) => t.id === chosen.id)).toBe(false);
    expect(changes.todos!.find((t) => t.title === 'Visual maken')?.owner).toBe('Kjell');
    const after = { items: items.map((i) => changes.items!.find((c) => c.id === i.id) ?? i), todos: todos.map((t) => changes.todos!.find((c) => c.id === t.id) ?? t) };
    expect(teamChanges(after)).toEqual({ items: [], todos: [] });
  });
});

describe('consistency', () => {
  const build = () => { let n = 0; return buildSeed(() => `id${n++}`); };

  it('addresses the audiences of each visited event, and rewrites only untouched older texts', () => {
    const data = build();
    const posts = data.items.filter((i) => i.channel === 'LinkedIn · Maarten (CEO)' && i.campaign && i.campaign !== 'Nieuwe UX Belgisch platform');
    expect(posts.some((p) => p.description.includes('Europese groothandels'))).toBe(false);
    expect(posts.find((p) => p.title === 'Medipim op Pharmacy Connect')!.description).toContain('uitnodiging aan apothekers en fabrikanten');
    expect(visitorPostTexts(data.items)).toEqual([]);
    const post = posts.find((p) => p.title === 'Terugblik op Vital Annual Conference')!;
    const older = { ...post, description: "Wat Maarten meeneemt van Vital Annual Conference: de belangrijkste thema's voor Europese groothandels en wat dat betekent voor productdata." };
    const edited = { ...posts.find((p) => p.title === 'Medipim op Vital Annual Conference')!, description: 'Eigen tekst.' };
    const changes = visitorPostTexts(data.items.map((i) => (i.id === older.id ? older : i.id === edited.id ? edited : i)));
    expect(changes.map((i) => [i.id, i.description])).toEqual([[post.id, post.description]]);
  });

  it('writes mails in the language of their readers, also in older data', () => {
    const data = build();
    const mails = data.items.filter((i) => i.type === 'email' && i.channel === 'Uitnodiging');
    expect(mails.map((i) => [i.campaign, i.languages])).toEqual([['PharmagoraPlus', ['fr']], ['Expopharm', ['de']], ['The Pharmacy Show', ['en']]]);
    const newsletter = data.items.find((i) => i.title === 'Nieuwsbrief: nieuwe UX van het platform')!;
    expect(newsletter.languages).toEqual(['nl', 'fr']);
    expect(mailLanguages(data, () => 'x')).toEqual({ items: [], todos: [] });

    const strip = (i: Item) => (i.type === 'email' && (i.channel === 'Uitnodiging' || i.id === newsletter.id) ? { ...i, languages: [] } : i);
    const fr = new Set(data.todos.filter((t) => t.itemId === newsletter.id && t.language === 'fr').map((t) => t.id));
    const todos = data.todos.filter((t) => !fr.has(t.id)).map(({ language: _, ...t }) => t);
    let m = 0;
    const changes = mailLanguages({ items: data.items.map(strip), todos }, () => `m${m++}`);
    expect(changes.items.map((i) => i.languages.join()).sort()).toEqual(['de', 'en', 'fr', 'nl,fr']);
    expect(changes.todos.filter((t) => t.itemId === newsletter.id).map((t) => [t.title, t.language])).toEqual([
      ['Tekst en visuals maken', 'nl'], ['Tekst en visuals maken', 'fr'], ['Testmail versturen en goedkeuring vragen', 'nl'], ['Testmail versturen en goedkeuring vragen', 'fr'],
    ]);
  });

  it('puts no to-do on a public holiday, and moves older ones off', () => {
    const data = build();
    expect(data.todos.filter((t) => HOLIDAYS.includes(t.dueDate))).toEqual([]);
    expect(offHolidays(data)).toEqual([]);
    const todo = data.todos.find((t) => t.offsetDays < 0 && t.dueDate === '2026-12-24')!;
    const changed = offHolidays({ items: data.items, todos: [{ ...todo, dueDate: '2026-12-25', offsetDays: todo.offsetDays + 1 }] });
    expect(changed.map((t) => t.dueDate)).toEqual(['2026-12-24']);
  });

  it('moves waves 3 and 4 away from the fairs in older data, with their open to-dos', () => {
    const data = build();
    expect(outboundWaveDates(data)).toEqual({ items: [], todos: [] });
    const wave4 = data.items.filter((i) => i.title.startsWith('Golf 4 ·'));
    const back = (date: string) => shiftIso(date, daysBetween('2027-10-19', '2027-09-07'));
    const older = data.items.map((i) => (wave4.includes(i) ? { ...i, date: back(i.date), endDate: i.endDate && back(i.endDate) } : i));
    const changes = outboundWaveDates({ items: older, todos: data.todos });
    expect(changes.items.map((i) => [i.id, i.date])).toEqual(wave4.map((i) => [i.id, i.date]));
  });
});
