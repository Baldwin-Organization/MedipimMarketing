/**
 * Prospects from the MediMapper CRM (CRM-business-medimapper/crm): every contact with an e-mail address at a
 * wholesaler, manufacturer or pharmacy software house. Hospitals and agencies stay out. Reads only.
 */
import postgres from 'postgres';

/** Audiences of the CRM that matter here: wholesalers, manufacturers and pharmacy software. */
const AUDIENCES = ['gh', 'pr', 'sw'];

function notConfigured() {
  return Object.assign(new Error('The CRM database is not connected'), { code: 'not_configured' });
}

let client;
function db() {
  const url = process.env.CRM_DATABASE_URL;
  if (!url) throw notConfigured();
  client ??= postgres(url, {
    max: 2,
    idle_timeout: 30,
    connect_timeout: 10,
    connection: { default_transaction_read_only: true, application_name: 'medipim-marketing' },
  });
  return client;
}

const CONTACT = ['name', 'title', 'role', 'kind', 'email', 'email_check', 'phone', 'country', 'entity', 'linkedin'];

/** The answer only changes with a CRM import, so it is kept per import run. */
let cached = null;

export async function prospects() {
  const sql = db();
  const [run] = await sql`select id, finished_at from import_runs order by id desc limit 1`;
  if (cached && run && cached.run === run.id) return cached.data;

  const contactColumns = (alias) => sql.unsafe(CONTACT.map((c) => `${alias}.${c}`).join(', '));
  const [source, manual, records] = await Promise.all([
    sql`
      select c.id, c.record_id, c.name_key, c.origin, ${contactColumns('c')},
        r.audience, r.segment, r.hq, coalesce(r.website, co.website) as website,
        co.id as concern_id, co.name as concern, co.priority, co.objection
      from contacts c
      join records r on r.id = c.record_id
      join concerns co on co.id = r.concern_id
      where r.audience in ${sql(AUDIENCES)}
    `,
    sql`
      select 'M-' || m.id as id, m.record_id, coalesce(m.name_key, lower(m.name)) as name_key, 'handmatig' as origin,
        ${contactColumns('m')},
        r.audience, r.segment, r.hq, coalesce(r.website, co.website) as website,
        co.id as concern_id, co.name as concern, co.priority, co.objection
      from manual_contacts m
      join records r on r.id = m.record_id
      join concerns co on co.id = r.concern_id
      where r.audience in ${sql(AUDIENCES)}
    `,
    sql`select distinct concern_id, audience from records where audience in ${sql(AUDIENCES)}`,
  ]);

  // What the organisation is across all its records, e.g. "gh" for a pure wholesaler or "gh+pr" for one that also manufactures.
  const audiences = new Map();
  for (const r of records) audiences.set(r.concern_id, (audiences.get(r.concern_id) ?? new Set()).add(r.audience));
  const profile = (id) => AUDIENCES.filter((a) => audiences.get(id)?.has(a)).join('+');

  // A contact checked by hand replaces the source contact with the same name on the same record, as in the CRM.
  const replaced = new Set(manual.filter((m) => m.name_key).map((m) => `${m.record_id}|${m.name_key}`));
  const all = [...manual, ...source.filter((c) => !c.name_key || !replaced.has(`${c.record_id}|${c.name_key}`))];
  const withEmail = all.filter((c) => c.email?.includes('@'));
  const objected = withEmail.filter((c) => c.objection);

  const data = {
    builtAt: run?.finished_at?.toISOString() ?? null,
    excludedObjection: objected.length,
    contacts: withEmail.filter((c) => !c.objection).map((c) => ({
      id: c.id,
      concernId: c.concern_id,
      organisation: c.concern,
      entity: c.entity ?? null,
      audience: c.audience,
      profile: profile(c.concern_id),
      segment: c.segment ?? null,
      priority: c.priority ?? null,
      hq: c.hq ?? null,
      country: c.country || c.hq || null,
      website: c.website ?? null,
      name: c.name ?? null,
      title: c.title ?? null,
      role: c.role ?? null,
      kind: c.kind ?? null,
      email: c.email.trim(),
      emailCheck: c.email_check ?? null,
      phone: c.phone ?? null,
      linkedin: c.linkedin ?? null,
      origin: c.origin,
    })),
  };
  if (run) cached = { run: run.id, data };
  return data;
}
