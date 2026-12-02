import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatCalendarDate,
  fromUTC,
  getTodayInTimeZone,
  parseDateStringToUTCMidday,
  toCalendarYMD,
  toUTCStartOfDay,
  toUTCStartOfDayFromLocal,
} from './date-utils';

test('normaliza fechas UTC y locales sin desplazamiento de día', () => {
  const utc = toUTCStartOfDay(new Date('2026-12-01T23:45:00.000Z'));
  assert.equal(utc.toISOString(), '2026-12-01T00:00:00.000Z');

  const localInput = new Date(2026, 11, 1, 18, 30, 0);
  assert.equal(toUTCStartOfDayFromLocal(localInput).toISOString(), '2026-12-01T00:00:00.000Z');

  const uiDate = fromUTC('2026-12-01T00:00:00.000Z');
  assert.equal(uiDate.getFullYear(), 2026);
  assert.equal(uiDate.getMonth(), 11);
  assert.equal(uiDate.getDate(), 1);
});

test('convierte y parsea cadenas YYYY-MM-DD validando fechas imposibles', () => {
  assert.equal(toCalendarYMD('2026-05-14T00:00:00.000Z'), '2026-05-14');
  assert.equal(toCalendarYMD('2026-05-14'), '2026-05-14');

  const midday = parseDateStringToUTCMidday('2026-05-14');
  assert.ok(midday);
  assert.equal(midday.toISOString(), '2026-05-14T12:00:00.000Z');

  assert.equal(parseDateStringToUTCMidday('2026-02-31'), null);
  assert.equal(parseDateStringToUTCMidday('invalid'), null);
});

test('calcula la fecha actual según zona horaria y formatea calendario en español', () => {
  // 2026-12-02T03:00:00Z corresponde a 2026-12-01 22:00 en America/Bogota (UTC-5)
  const sample = new Date('2026-12-02T03:00:00.000Z');
  assert.equal(getTodayInTimeZone('America/Bogota', sample), '2026-12-01');
  assert.equal(getTodayInTimeZone('UTC', sample), '2026-12-02');

  const formatted = formatCalendarDate('2026-12-01T00:00:00.000Z');
  assert.match(formatted, /1/);
  assert.match(formatted, /2026/);
});
