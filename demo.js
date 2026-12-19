'use strict';

// Run against a local Expensplit server to see accepted and rejected trips.
const url = 'http://127.0.0.1:' + (process.env.PORT || 4010) + '/api/split';

async function demonstrate() {
  for (let i = 1; i <= 40; i++) {
    const invalid = i % 8 === 0;
    const trip = {
      people: 4,
      expenses: [
        { payer: 0, amount: 176000 },
        { payer: 0, amount: 80000 },
        { payer: 1, amount: 48000 },
        { payer: 2, amount: invalid ? -1 : 16000 }
      ]
    };
    const response = await fetch(url, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(trip)
    });
    const body = await response.json();
    if (response.status !== (invalid ? 400 : 200) || (!invalid && body.total !== 320000)) {
      throw new Error(`Unexpected result on request ${i}: ${JSON.stringify(body)}`);
    }
    if (invalid) console.log(`Request ${i}: rejected the negative expense as expected.`);
    await new Promise(resolve => setTimeout(resolve, 750));
  }
  console.log('Verified 35 valid trips and 5 rejected trips.');
}

demonstrate().catch(error => {
  console.error(error.message, 'Check that the local server is running at', url);
  process.exitCode = 1;
});
