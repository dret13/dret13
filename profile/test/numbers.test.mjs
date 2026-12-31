import test from 'node:test';
import assert from 'node:assert/strict';
import { languageShares, sampleData, streaks, towerHeights, whenLabel } from '../lib/numbers.mjs';

const days = counts => counts.map((count, i) => ({ date: `2026-01-${String(i + 1).padStart(2, '0')}`, count }));

test('a zero today does not end the current streak', () => {
  const { current, longest } = streaks(days([1, 1, 1, 0, 2, 2, 0]));
  assert.equal(current.length, 2);
  assert.equal(longest.length, 3);
});
test('a zero yesterday does end it', () => assert.equal(streaks(days([1, 1, 0, 0])).current.length, 0));
test('no contributions at all', () => assert.deepEqual(streaks(days([0, 0])), { current: [], longest: [] }));

test('language shares always add up to 100', () => {
  for (const languages of [{ A: 1, B: 1, C: 1 }, { A: 999, B: 1 }, { A: 5, B: 4, C: 3, D: 2, E: 1, F: 1 }, { A: 7 }])
    assert.equal(languageShares(languages).reduce((s, l) => s + l.percent, 0), 100);
  assert.deepEqual(languageShares({}), []);
});
test('towers: zero stays empty and small numbers still show', () => {
  assert.deepEqual(towerHeights([4055, 6, 0, 1], 9), [9, 2, 0, 1]);
  assert.deepEqual(towerHeights([0, 0], 9), [0, 0]);
});
test('dates age correctly', () => {
  const at = today => whenLabel({ date: '2026-12-29' }, today);
  assert.deepEqual(['2026-12-29', '2026-12-30', '2026-12-31', '2027-01-15', '2027-01-29', '2027-03-02', '2028-06-01'].map(at), ['today', 'yesterday', '2 days ago', '2 weeks ago', 'last month', '3 months ago', '2026']);
  assert.equal(whenLabel({ date: '2023' }, '2026-12-31'), '2023');
  assert.equal(whenLabel({ when: 'this week' }, '2026-12-31'), 'this week');
});
test('sample data is marked as sample', () => assert.equal(sampleData('2026-12-31').sample, true));
