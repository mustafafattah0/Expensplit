import splitTrip from './web/split.js';

function check(ok) {
  if (!ok) throw new RangeError('Invalid group data.');
}

function label(text, limit) {
  return typeof text === 'string' && text.trim().length > 0 && text.length <= limit;
}

function checkLedger(ledger) {
  if (ledger?.mode) check(['trip','house','custom'].includes(ledger.mode));
  if (ledger?.theme) check(['aegean','house','balloon','lagoon','sunset','plum','rose','forest','blue','upload'].includes(ledger.theme));
  if (ledger?.theme === 'upload') {
    check(typeof ledger.cover === 'string' && ledger.cover.length < 165000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(ledger.cover));
    check(/^#[a-f0-9]{6}$/i.test(ledger.accent));
  }
  if(ledger?.labels!==undefined)check(ledger.labels && typeof ledger.labels==='object' && !Array.isArray(ledger.labels) && Object.values(ledger.labels).every(n=>label(n,32)));
  if(ledger?.hiddenCats!==undefined)check(Array.isArray(ledger.hiddenCats)&&ledger.hiddenCats.length<=180&&ledger.hiddenCats.every(k=>label(k,20)));
  check(Array.isArray(ledger?.custom) && ledger.custom.length <= 150);
  check(ledger.custom.every(name => label(name, 32)));
  check(Array.isArray(ledger.trips) && ledger.trips.length <= 100);
  const ids = new Set();
  function record(id) {
    check(typeof id === 'string' && /^[a-f0-9]{24}$/.test(id) && !ids.has(id));
    ids.add(id);
  }
  for (const trip of ledger.trips) {
    record(trip?.id);
    check(label(trip.start, 28) && (label(trip.end, 28) || (['house','custom'].includes(ledger.mode) && trip.end === '')) && /^\d{4}-\d\d-\d\d$/.test(trip.date));
    check(Array.isArray(trip.names) && trip.names.every(n => label(n, 20)));
    check(new Set(trip.names.map(n => n.normalize().toLocaleLowerCase('tr-TR'))).size === trip.names.length);
    splitTrip({ people: trip.names.length, expenses: trip.expenses, weights: trip.weights });
    for (const payment of trip.expenses) {
      record(payment.id);
      check(['fuel','parking','tolls','food','other','rent','electric','water','gas','dues','groceries','repair','bills','custom'].includes(payment.kind));
      if (payment.kind === 'custom') check(ledger.custom.includes(payment.custom));
      check(!payment.note || label(payment.note, 50));
      check(typeof payment.at === 'string' && /^\d{4}-\d\d-\d\d(T\d\d:\d\d)?$/.test(payment.at));
      const p = payment.point;
      if (p != null) check(Array.isArray(p) && p.length === 2 && p.every(Number.isFinite)
        && Math.abs(p[0]) <= 90 && Math.abs(p[1]) <= 180);
    }
  }
}

export async function groupApi(method, headers, body, store) {
  const code = headers.get('authorization')?.match(/^Bearer ([A-Z2-9]{20})$/)?.[1];
  if (!code) return [401, { error: 'code' }];
  // The secret is generated on the device. Only its digest indexes the database.
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(code));
  const key = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
  if (method === 'GET') {
    const row = await store.get(key);
    if (!row) return [404, { error: 'missing' }];
    if (String(row.revision) === headers.get('x-revision')) return [200, { revision: row.revision }];
    return [200, { revision: row.revision, ledger: JSON.parse(row.ledger) }];
  }
  if (method !== 'PUT') return [405, { error: 'method' }];
  if (body.length > 1000000) return [413, { error: 'size' }];
  let ledger, revision;
  try {
    ({ ledger, revision } = JSON.parse(body));
    check(Number.isSafeInteger(revision) && revision >= 0);
    checkLedger(ledger);
  } catch {
    return [400, { error: 'invalid' }];
  }
  // Only one phone can advance a given revision. Stale editors must resync.
  const changed = await store.write(key, revision, JSON.stringify(ledger));
  return changed ? [200, {revision: revision + 1}] : [409, {error: 'conflict'}];
}

export const readGroup = 'SELECT revision,ledger FROM trip_groups WHERE group_hash = ?';
export const createGroup = 'INSERT OR IGNORE INTO trip_groups(ledger,group_hash,revision) VALUES (?, ?, 1)';
export const updateGroup = 'UPDATE trip_groups SET ledger = ?, revision = revision + 1 WHERE group_hash = ? AND revision = ?';
