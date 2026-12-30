import { beforeAll, describe, expect, test } from 'vitest';
import { addTable, adoptLocale, createEmptyChart } from '../src/chart';
import { loadLocale } from '../src/i18n';
import { LANGUAGES } from '../src/languages';
import { createSampleChart } from '../src/sample';
import { parseChartJson, serializeChart } from '../src/storage';
import { pageTitle } from '../src/title';

beforeAll(() => loadLocale('ru'));

describe('switching the language', () => {
  test('keeps guests, tables, rules and a custom event name', () => {
    const chart = { ...createSampleChart('en'), eventName: 'Lee wedding' };
    const next = adoptLocale(parseChartJson(serializeChart(chart)), 'ru');
    expect(next).toEqual({ ...chart, locale: 'ru' });
  });

  test('translates only an untouched default event name', () => {
    expect(adoptLocale(createEmptyChart('en'), 'ru').eventName).toBe('Наша свадьба');
    expect(adoptLocale(createEmptyChart('ru'), 'en').eventName).toBe('Our wedding');
    // The old language menu could leave the default of one language in a chart of another.
    expect(adoptLocale({ ...createEmptyChart('en'), locale: 'ru' }, 'ru').eventName).toBe('Наша свадьба');
  });

  test('saved charts load with every known language and no other', () => {
    for (const { code } of LANGUAGES) {
      expect(parseChartJson(JSON.stringify({ ...createEmptyChart('en'), locale: code })).locale).toBe(code);
    }
    expect(() => parseChartJson(JSON.stringify({ ...createEmptyChart('en'), locale: 'xx' }))).toThrow(/chart/i);
  });

  test('titles, tables and samples use the dictionary', () => {
    expect(pageTitle('ru', 'Наша свадьба')).toBe('Бесплатный план рассадки гостей на свадьбе');
    expect(pageTitle('ru', 'A $& B')).toBe('План рассадки | A $& B');
    expect(addTable(createEmptyChart('ru'), '', 'round', 8).tables[0].name).toBe('Стол 1');
    expect(createSampleChart('ru').guests[0]).toMatchObject({ name: 'Майя Чен', group: 'Молодожёны', meal: 'рыба' });
    expect(createSampleChart('de').guests[0].name).toBe('Maya Chen');
    const { guests, rules } = createSampleChart('en');
    const names = rules.map((rule) => rule.guestIds.map((id) => guests.find((guest) => guest.id === id)?.name));
    expect(names).toEqual([['Elena Ivanova', 'Mark Petrov'], ['Chris Novak', 'Hannah Berg']]);
  });
});
