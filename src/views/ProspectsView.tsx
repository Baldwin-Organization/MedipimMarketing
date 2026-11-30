import { useEffect, useMemo, useState } from 'react';
import { Button, Card, EmptyState, Field, Icon, Pill, Segmented, Stat, ToggleChipGroup } from '../components/ui';
import { countryName } from '../data/dimensions';
import type { Source } from '../data/impact';
import {
  CRM_AUDIENCES, EXPORT_COLUMNS, PROSPECT_FIELDS, applyFilter, byPriority, exportFileName, exportRows, fetchProspects, newFilterConditions,
  uniqueByEmail, valueCounts, type CrmAudience, type ExportColumn, type Prospect, type ProspectsData,
} from '../data/prospects';
import { useStore, type ProspectFilterDraft } from '../data/store';
import type { ProspectCondition, ProspectField } from '../data/types';
import { t } from '../i18n';
import { useUi } from '../ui-context';
import { PageHeader } from './PageHeader';

const num = (n: number) => n.toLocaleString(t.numberLocale);
const PAGE = 100;
/** Up to this many values a condition shows them all as chips; with more, a list to pick from. */
const CHIP_LIMIT = 10;
/** Values in a fixed order rather than by count. */
const FIXED_ORDER: Partial<Record<ProspectField, string[]>> = {
  audience: CRM_AUDIENCES,
  profile: ['gh', 'pr', 'sw', 'gh+pr', 'gh+sw', 'pr+sw', 'gh+pr+sw'],
  priority: ['A', 'B', 'C', ''], market: ['bestaand', 'nieuw'],
};
/** Stands for "no value" in a <select>, whose empty value is its placeholder. */
const NO_VALUE = '∅';
const EXPORT_WIDTH: Partial<Record<ExportColumn, number>> = { email: 34, name: 24, title: 32, role: 28, organisation: 32, entity: 28, profile: 26, segment: 30, emailCheck: 24, website: 30, linkedin: 36 };

const blankDraft = (): ProspectFilterDraft => ({ name: '', search: '', conditions: newFilterConditions() });

/** Country codes the CRM uses beyond ISO, such as "EU" or "?", are shown as they are. */
const country = (code: string) => (/^[A-Z]{2}$/.test(code) ? countryName(code) : code);

function valueLabel(field: ProspectField, value: string): string {
  const p = t.prospects;
  if (!value) return field === 'priority' ? p.noPriority : p.unknown;
  switch (field) {
    case 'audience': return p.audiences[value as CrmAudience] ?? value;
    case 'profile': {
      const names = value.split('+').map((a) => p.audiences[a as CrmAudience] ?? a);
      return names.length === 1 ? p.profileOnly(names[0]) : p.profileMixed(names);
    }
    case 'country': return country(value);
    case 'market': return p.markets[value] ?? value;
    case 'kind': return p.kinds[value] ?? value;
    case 'origin': return p.origins[value] ?? value;
    case 'emailCheck': return p.emailChecks[value] ?? value.charAt(0).toUpperCase() + value.slice(1);
    default: return value;
  }
}

const EXPORT_LABELS = {
  audience: (a: CrmAudience) => valueLabel('audience', a),
  country,
  kind: (k: string) => valueLabel('kind', k),
  emailCheck: (e: string) => valueLabel('emailCheck', e),
  profile: (v: string) => valueLabel('profile', v),
};

const PRIO_TONE: Record<string, 'success' | 'info' | 'neutral'> = { A: 'success', B: 'info', C: 'neutral' };

export function ProspectsView() {
  const [source, setSource] = useState<Source<ProspectsData>>({ state: 'loading' });
  useEffect(() => {
    let alive = true;
    fetchProspects().then((s) => alive && setSource(s));
    return () => { alive = false; };
  }, []);

  return (
    <div className="mc-page">
      <PageHeader title={t.prospects.title} subtitle={t.prospects.subtitle} />
      {source.state === 'loading' && <div className="mc-skeleton" aria-busy="true" aria-label={t.prospects.loading} />}
      {source.state === 'ready' && <Prospects data={source.data} />}
      {(source.state === 'not_configured' || source.state === 'error' || source.state === 'no_access') && (
        <Card>
          <EmptyState icon="warning" title={source.state === 'not_configured' ? t.impact.notConfigured(t.prospects.sourceName) : t.impact.failed(t.prospects.sourceName)}>
            {source.state === 'not_configured' ? t.prospects.notConfiguredHint : source.message}
          </EmptyState>
        </Card>
      )}
    </div>
  );
}

function Prospects({ data }: { data: ProspectsData }) {
  const store = useStore();
  const { notify } = useUi();
  const [selectedId, setSelectedId] = useState('');
  const [draft, setDraft] = useState<ProspectFilterDraft>(blankDraft);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [limit, setLimit] = useState(PAGE);
  const [exporting, setExporting] = useState(false);

  const saved = store.prospectFilters.find((f) => f.id === selectedId);
  const dirty = saved
    ? JSON.stringify([saved.name, saved.search, saved.conditions]) !== JSON.stringify([draft.name, draft.search, draft.conditions])
    : draft.name !== '' || draft.search !== '' || JSON.stringify(draft.conditions) !== JSON.stringify(newFilterConditions());

  const matching = useMemo(() => applyFilter(data.contacts, draft), [data.contacts, draft]);
  const unique = useMemo(() => uniqueByEmail(matching).sort(byPriority), [matching]);
  const organisations = useMemo(() => new Set(matching.map((p) => p.concernId)).size, [matching]);
  const people = useMemo(() => unique.filter((p) => p.name).length, [unique]);

  useEffect(() => { setLimit(PAGE); }, [draft]);

  const pick = (id: string) => {
    const f = store.prospectFilters.find((x) => x.id === id);
    setSelectedId(f?.id ?? '');
    setDraft(f ? { id: f.id, name: f.name, search: f.search, conditions: f.conditions } : blankDraft());
    setConfirmDelete(false);
  };
  const setConditions = (conditions: ProspectCondition[]) => setDraft((d) => ({ ...d, conditions }));
  const update = (i: number, change: Partial<ProspectCondition>) =>
    setConditions(draft.conditions.map((c, j) => (j === i ? { ...c, ...change } : c)));

  const save = async (asNew = false) => {
    const name = draft.name.trim();
    if (!name) return;
    const f = await store.saveProspectFilter({ ...draft, name, id: asNew ? undefined : draft.id });
    setSelectedId(f.id);
    setDraft({ id: f.id, name: f.name, search: f.search, conditions: f.conditions });
    notify(t.prospects.saved(f.name));
  };
  const remove = async () => {
    if (!saved) return;
    await store.deleteProspectFilter(saved.id);
    notify(t.prospects.deleted(saved.name));
    pick('');
  };

  const download = async () => {
    const rows = exportRows(matching, EXPORT_LABELS);
    if (!rows.length) return notify(t.prospects.nothingToExport);
    setExporting(true);
    try {
      const { default: writeXlsxFile } = await import('write-excel-file/browser');
      const header = EXPORT_COLUMNS.map((c) => ({ value: t.prospects.columns[c], fontWeight: 'bold' as const }));
      await writeXlsxFile([header, ...rows.map((r) => EXPORT_COLUMNS.map((c) => r[c] || null))], {
        sheet: t.prospects.sheet,
        stickyRowsCount: 1,
        columns: EXPORT_COLUMNS.map((c) => ({ width: EXPORT_WIDTH[c] ?? 16 })),
      }).toFile(exportFileName(draft.name || t.prospects.title, store.today));
      notify(t.prospects.exported(num(rows.length)));
    } catch {
      notify(t.prospects.exportFailed);
    } finally {
      setExporting(false);
    }
  };

  const unused = PROSPECT_FIELDS.filter((f) => !draft.conditions.some((c) => c.field === f));
  const builtAt = data.builtAt && new Date(data.builtAt).toLocaleDateString(t.numberLocale, { day: 'numeric', month: 'long', year: 'numeric' });

  return (
    <>
      <div className="mc-stats">
        <Stat label={t.prospects.contacts} icon="contact_mail" tone="brand" value={num(matching.length)} hint={t.prospects.contactsHint(num(data.contacts.length))} />
        <Stat label={t.prospects.addresses} icon="mail" tone="neutral" value={num(unique.length)} hint={t.prospects.addressesHint} />
        <Stat label={t.prospects.organisations} icon="groups" tone="neutral" value={num(organisations)} hint={t.prospects.organisationsHint} />
        <Stat label={t.prospects.people} icon="person" tone="neutral" value={num(people)} hint={t.prospects.peopleHint} />
      </div>

      <Card
        title={t.prospects.filterTitle}
        icon="filter_list"
        action={
          <Button startIcon="download" onClick={download} disabled={exporting || !unique.length}>
            {exporting ? t.prospects.exporting : t.prospects.export(num(unique.length))}
          </Button>
        }
      >
        <div className="mc-prospect-bar">
          <Field label={t.prospects.savedFilter} className="mc-prospect-saved">
            {(id) => (
              <select id={id} className="mc-input" value={selectedId} onChange={(e) => pick(e.target.value)}>
                <option value="">{t.prospects.newFilter}</option>
                {store.prospectFilters.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
              </select>
            )}
          </Field>
          <Field label={t.prospects.name} className="mc-prospect-name">
            {(id) => (
              <input id={id} className="mc-input" value={draft.name} placeholder={t.prospects.namePlaceholder}
                onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
                onKeyDown={(e) => e.key === 'Enter' && save()} />
            )}
          </Field>
          <div className="mc-prospect-actions">
            {dirty && <Pill tone="warning">{t.prospects.unsaved}</Pill>}
            <Button variant="outlined" intent="secondary" startIcon="save" onClick={() => save()} disabled={!draft.name.trim() || !dirty}>{t.prospects.save}</Button>
            {saved && <Button variant="text" intent="secondary" onClick={() => save(true)} disabled={!draft.name.trim()}>{t.prospects.saveAsNew}</Button>}
            {saved && (confirmDelete ? (
              <span className="mc-confirm">
                {t.prospects.confirmDelete}
                <Button variant="contained" intent="destructive" size="small" onClick={remove}>{t.prospects.delete}</Button>
                <Button variant="text" intent="secondary" size="small" icon="close" label={t.common.close} onClick={() => setConfirmDelete(false)} />
              </span>
            ) : (
              <Button variant="text" intent="destructive" icon="delete" label={t.prospects.delete} onClick={() => setConfirmDelete(true)} />
            ))}
          </div>
        </div>

        <Field label={t.prospects.search}>
          {(id) => (
            <div className="mc-prospect-search">
              <Icon name="search" size={18} />
              <input id={id} type="search" className="mc-input" value={draft.search} placeholder={t.prospects.searchPlaceholder}
                onChange={(e) => setDraft((d) => ({ ...d, search: e.target.value }))} />
            </div>
          )}
        </Field>

        <section className="mc-stack">
          <h3 className="mc-subhead">{t.prospects.conditions}</h3>
          {draft.conditions.length === 0 && <p className="mc-muted">{t.prospects.noConditions}</p>}
          <ul className="mc-prospect-conditions">
            {draft.conditions.map((c, i) => (
              <ConditionRow
                key={c.field}
                condition={c}
                contacts={data.contacts}
                others={{ search: draft.search, conditions: draft.conditions.filter((_, j) => j !== i) }}
                fields={[c.field, ...unused]}
                onChange={(change) => update(i, change)}
                onRemove={() => setConditions(draft.conditions.filter((_, j) => j !== i))}
              />
            ))}
          </ul>
          <div className="mc-prospect-add">
            {unused.length > 0 && (
              <select className="mc-input mc-filter-select" aria-label={t.prospects.addCondition} value=""
                onChange={(e) => e.target.value && setConditions([...draft.conditions, { field: e.target.value as ProspectField, values: [] }])}>
                <option value="">{`+ ${t.prospects.addCondition}`}</option>
                {unused.map((f) => <option key={f} value={f}>{t.prospects.fields[f]}</option>)}
              </select>
            )}
            <Button variant="text" intent="secondary" size="small" startIcon="restart_alt" onClick={() => setDraft((d) => ({ ...d, search: '', conditions: [] }))}
              disabled={!draft.search && !draft.conditions.length}>{t.prospects.reset}</Button>
          </div>
        </section>

        {(builtAt || data.excludedObjection > 0) && (
          <p className="mc-muted mc-prospect-note">
            {builtAt && t.prospects.builtAt(builtAt)}
            {builtAt && data.excludedObjection > 0 && ' · '}
            {data.excludedObjection > 0 && t.prospects.excluded(data.excludedObjection)}
          </p>
        )}
      </Card>

      {unique.length ? (
        <div className="mc-table-wrap">
          <table className="mc-table mc-prospect-table" aria-label={t.prospects.table}>
            <thead>
              <tr>
                <th>{t.prospects.organisation}</th>
                <th>{t.prospects.contact}</th>
                <th>{t.prospects.email}</th>
                <th>{t.prospects.fields.audience}</th>
                <th>{t.prospects.fields.country}</th>
                <th>{t.prospects.fields.priority}</th>
                <th>{t.prospects.fields.emailCheck}</th>
              </tr>
            </thead>
            <tbody>
              {unique.slice(0, limit).map((p) => <ProspectRow key={p.id} p={p} />)}
            </tbody>
          </table>
          {unique.length > limit && (
            <div className="mc-prospect-more">
              <span className="mc-muted">{t.prospects.shown(num(limit), num(unique.length))}</span>
              <Button variant="text" size="small" onClick={() => setLimit((l) => l + PAGE)}>{t.prospects.showMore(Math.min(PAGE, unique.length - limit))}</Button>
            </div>
          )}
        </div>
      ) : (
        <Card><EmptyState icon="contact_mail" title={t.prospects.noResults} /></Card>
      )}
    </>
  );
}

function ConditionRow({ condition, contacts, others, fields, onChange, onRemove }: {
  condition: ProspectCondition;
  contacts: Prospect[];
  /** The rest of the filter, so each value shows how many contacts it would add. */
  others: { search: string; conditions: ProspectCondition[] };
  fields: ProspectField[];
  onChange: (change: Partial<ProspectCondition>) => void;
  onRemove: () => void;
}) {
  const { field, values } = condition;
  const options = useMemo(() => {
    const counts = valueCounts(applyFilter(contacts, others), field);
    const all = new Map(valueCounts(contacts, field).map(([v]) => [v, 0]));
    for (const [v, n] of counts) all.set(v, n);
    for (const v of values) if (!all.has(v)) all.set(v, 0);
    const order = FIXED_ORDER[field];
    const list = [...all].map(([value, count]) => ({ value, count }));
    return order
      ? list.sort((a, b) => (order.indexOf(a.value) + 1 || 99) - (order.indexOf(b.value) + 1 || 99))
      : list.sort((a, b) => b.count - a.count || valueLabel(field, a.value).localeCompare(valueLabel(field, b.value)));
  }, [contacts, others, field, values]);
  const label = (o: { value: string; count: number }) => `${valueLabel(field, o.value)} · ${num(o.count)}`;

  return (
    <li className="mc-prospect-condition" data-exclude={condition.exclude || undefined}>
      <select className="mc-input mc-filter-select" aria-label={t.prospects.conditions} value={field}
        onChange={(e) => onChange({ field: e.target.value as ProspectField, values: [], exclude: false })}>
        {fields.map((f) => <option key={f} value={f}>{t.prospects.fields[f]}</option>)}
      </select>
      <Segmented
        label={t.prospects.fields[field]}
        value={condition.exclude ? 'out' : 'in'}
        onChange={(v) => onChange({ exclude: v === 'out' })}
        options={[{ value: 'in', label: t.prospects.is }, { value: 'out', label: t.prospects.isNot }]}
      />
      <div className="mc-prospect-values">
        {options.length <= CHIP_LIMIT ? (
          <ToggleChipGroup
            label={t.prospects.fields[field]}
            value={values}
            onChange={(next) => onChange({ values: next })}
            options={options.map((o) => ({ value: o.value, label: label(o) }))}
          />
        ) : (
          <div className="mc-chip-group">
            {values.map((v) => (
              <button key={v} type="button" className="mc-toggle-chip" aria-pressed="true" aria-label={t.prospects.removeValue(valueLabel(field, v))}
                onClick={() => onChange({ values: values.filter((x) => x !== v) })}>
                {valueLabel(field, v)}<Icon name="close" size={14} />
              </button>
            ))}
            <select className="mc-input mc-filter-select" aria-label={t.prospects.addValue} value=""
              onChange={(e) => e.target.value !== '' && onChange({ values: [...values, e.target.value === NO_VALUE ? '' : e.target.value] })}>
              <option value="">{t.prospects.addValue}</option>
              {options.filter((o) => !values.includes(o.value)).map((o) => <option key={o.value || NO_VALUE} value={o.value || NO_VALUE}>{label(o)}</option>)}
            </select>
          </div>
        )}
        {!values.length && <span className="mc-muted">{t.prospects.anyValue}</span>}
      </div>
      <Button variant="text" intent="secondary" size="small" icon="close" label={t.prospects.removeCondition} onClick={onRemove} />
    </li>
  );
}

function ProspectRow({ p }: { p: Prospect }) {
  const priority = p.priority && PRIO_TONE[p.priority] ? p.priority : '';
  return (
    <tr>
      <td>
        <span className="mc-table-title">{p.organisation}</span>
        <span className="mc-budget-line-hint">{[p.entity, p.segment].filter(Boolean).join(' · ')}</span>
      </td>
      <td>
        {p.name ? <span className="mc-table-title">{p.name}</span> : <span className="mc-muted">{valueLabel('kind', p.kind ?? '')}</span>}
        {p.title && <span className="mc-budget-line-hint">{p.title}</span>}
      </td>
      <td className="mc-prospect-email"><a href={`mailto:${p.email}`}>{p.email}</a></td>
      <td className="mc-nowrap">{valueLabel('audience', p.audience)}</td>
      <td className="mc-nowrap">{p.country ? country(p.country) : '–'}</td>
      <td>{priority ? <Pill tone={PRIO_TONE[priority]}>{priority}</Pill> : <span className="mc-muted">–</span>}</td>
      <td className="mc-muted">{p.emailCheck ? valueLabel('emailCheck', p.emailCheck) : '–'}</td>
    </tr>
  );
}
