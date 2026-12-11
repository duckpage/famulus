// The cloud consult data filter: what it lets through is what leaves the machine.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkQuestion, distinctiveTerms } from '../dist/consult/guard';

const TASK = 'Email from Mario Rossi of Acme Srl: please quote 40 units of model XR-200 for order SO1234, delivery to via Roma 12, Milano.';

test('generic questions pass, in English and Italian', () => {
  for (const q of [
    'How should I structure a quote when the customer asks for a product that has several variants and the variant is not clear?',
    'Come conviene ragionare per decidere se un ordine va diviso in più consegne?',
    'How should I model a quote in Odoo when the product has variants?',
  ]) {
    const r = checkQuestion(q, TASK);
    assert.equal(r.ok, true, `${q}: ${r.reasons.join('; ')}`);
  }
});

test('personal and business data are refused', () => {
  const cases: Array<[string, RegExp]> = [
    ['Customer mario.rossi@example.com wants a discount, what to do?', /email address/],
    ['Should I apply a 15% discount on € 12.000?', /amount/],
    ['Call +39 02 1234 5678 to confirm?', /phone number/],
    ['IBAN IT60X0542811101000000123456 is invalid, why?', /IBAN/],
    ['Is 12345678901 a valid VAT number?', /VAT/],
    ['What is at https://example.com/orders?', /URL/],
    ['Why does 192.168.1.20 not answer?', /IP address/],
    ['Can I read /srv/data/orders.csv?', /file path/],
  ];
  for (const [q, reason] of cases) {
    const r = checkQuestion(q, '');
    assert.equal(r.ok, false, q);
    assert.ok(r.reasons.some((x) => reason.test(x)), `${q}: ${r.reasons.join('; ')}`);
  }
});

test('words copied from the task are refused', () => {
  const r = checkQuestion('How do I quote 40 units of XR-200 for Acme?', TASK);
  assert.equal(r.ok, false);
  assert.ok(r.reasons.some((x) => /distinctive word/.test(x)));
  assert.equal(checkQuestion('When a supplier in Milano asks for terms, what do I check?', TASK).ok, false);
});

test('a capital at the start of a sentence is not a name', () => {
  const terms = distinctiveTerms('Please send the offer. Thanks for the order of Acme.');
  assert.ok(terms.has('acme'));
  assert.ok(!terms.has('please'));
  assert.ok(!terms.has('thanks'));
});

test('empty and overlong questions are refused', () => {
  assert.equal(checkQuestion('   ').ok, false);
  assert.equal(checkQuestion('a'.repeat(20), '', 10).ok, false);
});
