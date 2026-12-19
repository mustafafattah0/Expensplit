'use strict';

// Used by the API and by the offline version. All money is in whole kuruş.
function splitTrip(input) {
  const { people, expenses } = input || {};
  if (!Number.isInteger(people) || people < 1 || people > 30) {
    throw new RangeError('Use between 1 and 30 people.');
  }
  if (!Array.isArray(expenses) || expenses.length > 500) {
    throw new RangeError('Supply a list of up to 500 expenses.');
  }

  const paid = Array(people).fill(0);
  for (const item of expenses) {
    if (!Number.isInteger(item?.amount) || item.amount < 1 || item.amount > 999999999) {
      throw new RangeError('Use a positive amount in kuruş, up to 999999999.');
    }
    const parts = item.parts === undefined ? [item] : item.parts;
    if (!Array.isArray(parts) || !parts.length || parts.length > people) throw new RangeError('Choose valid payers.');
    const seen = new Set();
    let sum = 0;
    for (const part of parts) {
      if (!Number.isInteger(part?.payer) || part.payer < 0 || part.payer >= people || seen.has(part.payer) ||
          !Number.isInteger(part.amount) || part.amount <= 0 || part.amount > item.amount) {
        throw new RangeError('Choose distinct payers with positive amounts.');
      }
      seen.add(part.payer);
      sum += part.amount;
      paid[part.payer] += part.amount;
    }
    if (sum !== item.amount) throw new RangeError('Contributions must match the payment total.');
  }

  const total = paid.reduce((sum, value) => sum + value, 0);
  // A null split means equal weights, even when 100% has a repeating decimal.
  const custom = input.weights;
  if (custom != null && (!Array.isArray(custom) || custom.length !== people ||
      !custom.every(w => Number.isInteger(w) && w >= 0 && w <= 10000) ||
      custom.reduce((sum, w) => sum + w, 0) !== 10000)) {
    throw new RangeError('The percentages must add up to 100%.');
  }
  const weights = custom ?? Array(people).fill(1);
  const denominator = custom ? 10000 : people;
  const shares = weights.map(weight => Math.floor(total * weight / denominator));
  const left = total - shares.reduce((sum, amount) => sum + amount, 0);
  // Allocate residual kuruş to the largest fractions, breaking ties by list order.
  const order = weights.map((weight, id) => ({ id, fraction: total * weight % denominator }));
  order.sort((a, b) => b.fraction - a.fraction);
  for (let i = 0; i < left; i++) shares[order[i].id]++;
  const debtors = [];
  const creditors = [];
  paid.forEach((value, i) => {
    const balance = value - shares[i];
    if (balance < 0) debtors.push({ id: i, left: -balance });
    if (balance > 0) creditors.push({ id: i, left: balance });
  });

  const transfers = [];
  let next = 0;
  for (const debtor of debtors) {
    while (debtor.left > 0) {
      const creditor = creditors[next];
      const amount = Math.min(debtor.left, creditor.left);
      transfers.push({ from: debtor.id, to: creditor.id, amount });
      debtor.left -= amount;
      creditor.left -= amount;
      if (creditor.left === 0) next++;
    }
  }
  return { total, paid, shares, transfers };
}

if (typeof module !== 'undefined') module.exports = splitTrip;
