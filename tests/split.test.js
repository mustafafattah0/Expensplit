const test = require('node:test');
const assert = require('node:assert/strict');
const splitTrip = require('../web/split');
const createServer = require('../server');

test('percentage shares must total 100% and preserve the last kuruş', () => {
  const input = { people: 3, expenses: [{ payer: 1, amount: 10003 }] };
  const trip = splitTrip({ ...input, weights: [5000, 3000, 2000] });
  assert.deepEqual(trip.shares, [5001, 3001, 2001]);
  for (const weights of [[1000,3000,5000], [2000,3000,5001], [-1,1,10000]]) {
    assert.throws(() => splitTrip({ ...input, weights }), /100%/);
  }
});

test('a blank trip has no payments due', () => {
  assert.deepEqual(splitTrip({ people: 2, expenses: [] }), {
    paid: [0, 0], total: 0, shares: [0, 0], transfers: []
  });
});

test('extra kuruş go to the first travelers, with no money lost', () => {
  const result = splitTrip({ people: 3, expenses: [{ payer: 1, amount: 10000 }] });
  assert.deepEqual(result.shares, [3334, 3333, 3333]);
  assert.deepEqual(result.transfers, [
    { from: 0, to: 1, amount: 3334 },
    { from: 2, to: 1, amount: 3333 }
  ]);
});

test('multiple payers settle to the exact share for each person', () => {
  const result = splitTrip({ people: 4, expenses: [
    { payer: 0, amount: 16000 }, { payer: 0, amount: 5000 },
    { payer: 2, amount: 24000 }, { payer: 3, amount: 2001 }
  ] });
  const balances = [...result.paid];
  for (const { from, to, amount } of result.transfers) {
    balances[from] += amount;
    balances[to] -= amount;
  }
  assert.equal(result.total, 47001);
  assert.deepEqual(balances, result.shares);
});

test('invalid travelers and non-positive or fractional kuruş are rejected', () => {
  for (const invalid of [
    { people: 0, expenses: [] }, { people: 31, expenses: [] },
    { people: 2, expenses: [{ payer: 2, amount: 300 }] },
    { people: 2, expenses: [{ payer: 1, amount: 0 }] },
    { people: 2, expenses: [{ payer: 1, amount: 0.5 }] },
    { people: 2, expenses: [{ payer: 1, amount: -2 }] }
  ]) assert.throws(() => splitTrip(invalid), RangeError);
});

test('health, valid and invalid requests and Prometheus metrics work together', async t => {
  const server = createServer();
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const url = 'http://127.0.0.1:' + server.address().port;
  const health = await fetch(url + '/health');
  assert.equal((await health.json()).status, 'ok');
  const request = body => fetch(url + '/api/split', { method: 'POST', body });
  const success = await request(JSON.stringify({ people: 2, expenses: [{ payer: 0, amount: 800 }] }));
  assert.deepEqual((await success.json()).transfers, [{ from: 1, to: 0, amount: 400 }]);
  assert.equal((await request('{}')).status, 400);
  assert.equal((await request('{')).status, 400);
  const metrics = await (await fetch(url + '/metrics')).text();
  assert.ok(metrics.includes('expensplit_requests_total{outcome="success"} 1'));
  assert.ok(metrics.includes('expensplit_requests_total{outcome="invalid"} 2'));
  assert.ok(metrics.includes('expensplit_duration_seconds_count 3'));
});

test('shared payment credits individual contributions and requires the exact total',()=>{
 const calc=parts=>splitTrip({people:3,expenses:[{amount:10001,parts}]})
 assert.deepEqual(calc([{payer:0,amount:5000},{payer:2,amount:5001}]).paid,[5000,0,5001])
 for(const parts of [[],[{payer:0,amount:10000}],[{payer:0,amount:10002}],[{payer:1,amount:1},{payer:1,amount:10000}],[{payer:4,amount:10001}]])assert.throws(()=>calc(parts))
})
