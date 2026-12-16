import test from 'node:test';
import assert from 'node:assert/strict';
import { computeUpcomingFestivals } from './festivalCalendar';

test('computeUpcomingFestivals calculates exact countdowns and chronological order for mid-December', () => {
  const list = computeUpcomingFestivals(new Date(2026, 11, 16, 10, 30, 0));
  assert.ok(list.length >= 10);
  assert.equal(list[0].name, 'Christmas Day');
  assert.equal(list[0].date, '25 Dec');
  assert.equal(list[0].daysLeft, '9d');

  assert.equal(list[1].name, 'New Year Day');
  assert.equal(list[1].date, '01 Jan');
  assert.equal(list[1].daysLeft, '16d');
});

test('computeUpcomingFestivals labels Today and Tomorrow accurately', () => {
  const christmasList = computeUpcomingFestivals(new Date(2026, 11, 25, 18, 0, 0));
  assert.equal(christmasList[0].name, 'Christmas Day');
  assert.equal(christmasList[0].daysLeft, 'Today');

  const eveList = computeUpcomingFestivals(new Date(2026, 11, 24, 9, 0, 0));
  assert.equal(eveList[0].name, 'Christmas Day');
  assert.equal(eveList[0].daysLeft, 'Tomorrow');
});
