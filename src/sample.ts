import { createId } from './ids';
import type { ChartState, Guest, SeatRule, Table } from './types';

export function createSampleChart(locale: ChartState['locale'] = 'en'): ChartState {
  const tables: Table[] = [
    { id: 't_head', name: locale === 'ru' ? 'Стол молодожёнов' : 'Head table', shape: 'rect', capacity: 8, x: 3, y: 3 },
    { id: 't_garden', name: locale === 'ru' ? 'Сад' : 'Garden', shape: 'round', capacity: 8, x: 51, y: 3 },
    { id: 't_oak', name: locale === 'ru' ? 'Дуб' : 'Oak', shape: 'round', capacity: 8, x: 3, y: 52 },
    { id: 't_willow', name: locale === 'ru' ? 'Ива' : 'Willow', shape: 'round', capacity: 6, x: 51, y: 52 },
  ];

  const people: Array<Omit<Guest, 'id' | 'tableId'>> =
    locale === 'ru'
      ? [
          { name: 'Майя Чен', group: 'Молодожёны', meal: 'рыба', notes: '' },
          { name: 'Джордан Ли', group: 'Молодожёны', meal: 'курица', notes: '' },
          { name: 'Лин Чен', group: 'Чен', meal: 'вегетарианское', notes: 'без орехов' },
          { name: 'Вэй Чен', group: 'Чен', meal: 'рыба', notes: '' },
          { name: 'Анна Чен', group: 'Чен', meal: 'курица', notes: '' },
          { name: 'Роберт Ли', group: 'Ли', meal: 'говядина', notes: '' },
          { name: 'Сьюзан Ли', group: 'Ли', meal: 'рыба', notes: '' },
          { name: 'Кевин Ли', group: 'Ли', meal: 'курица', notes: '' },
          { name: 'Прия Шах', group: 'Шах', meal: 'веганское', notes: '' },
          { name: 'Амар Шах', group: 'Шах', meal: 'вегетарианское', notes: '' },
          { name: 'Нора Шах', group: 'Шах', meal: 'веганское', notes: '' },
          { name: 'Елена Иванова', group: 'Друзья', meal: 'рыба', notes: '' },
          { name: 'Марк Петров', group: 'Друзья', meal: 'говядина', notes: 'без глютена' },
          { name: 'София Ким', group: 'Коллеги', meal: 'курица', notes: '' },
          { name: 'Давид Ким', group: 'Коллеги', meal: 'курица', notes: '' },
          { name: 'Омар Хасан', group: 'Коллеги', meal: 'халяль', notes: '' },
          { name: 'Лейла Хасан', group: 'Коллеги', meal: 'халяль', notes: '' },
          { name: 'Крис Новак', group: 'Друзья', meal: 'говядина', notes: '' },
          { name: 'Джун Парк', group: 'Друзья', meal: 'рыба', notes: '' },
          { name: 'Ханна Берг', group: '', meal: 'вегетарианское', notes: '' },
          { name: 'Лука Росси', group: '', meal: 'курица', notes: '' },
          { name: 'Мия Андерсон', group: 'Андерсон', meal: 'рыба', notes: '' },
          { name: 'Пол Андерсон', group: 'Андерсон', meal: 'говядина', notes: '' },
          { name: 'Ирис Андерсон', group: 'Андерсон', meal: 'курица', notes: 'детское меню' },
        ]
      : [
          { name: 'Maya Chen', group: 'Couple', meal: 'fish', notes: '' },
          { name: 'Jordan Lee', group: 'Couple', meal: 'chicken', notes: '' },
          { name: 'Lin Chen', group: 'Chen', meal: 'vegetarian', notes: 'nut allergy' },
          { name: 'Wei Chen', group: 'Chen', meal: 'fish', notes: '' },
          { name: 'Anna Chen', group: 'Chen', meal: 'chicken', notes: '' },
          { name: 'Robert Lee', group: 'Lee', meal: 'beef', notes: '' },
          { name: 'Susan Lee', group: 'Lee', meal: 'fish', notes: '' },
          { name: 'Kevin Lee', group: 'Lee', meal: 'chicken', notes: '' },
          { name: 'Priya Shah', group: 'Shah', meal: 'vegan', notes: '' },
          { name: 'Amar Shah', group: 'Shah', meal: 'vegetarian', notes: '' },
          { name: 'Nora Shah', group: 'Shah', meal: 'vegan', notes: '' },
          { name: 'Elena Ivanova', group: 'Friends', meal: 'fish', notes: '' },
          { name: 'Mark Petrov', group: 'Friends', meal: 'beef', notes: 'gluten-free' },
          { name: 'Sofia Kim', group: 'Colleagues', meal: 'chicken', notes: '' },
          { name: 'David Kim', group: 'Colleagues', meal: 'chicken', notes: '' },
          { name: 'Omar Hassan', group: 'Colleagues', meal: 'halal', notes: '' },
          { name: 'Layla Hassan', group: 'Colleagues', meal: 'halal', notes: '' },
          { name: 'Chris Novak', group: 'Friends', meal: 'beef', notes: '' },
          { name: 'June Park', group: 'Friends', meal: 'fish', notes: '' },
          { name: 'Hannah Berg', group: '', meal: 'vegetarian', notes: '' },
          { name: 'Luca Rossi', group: '', meal: 'chicken', notes: '' },
          { name: 'Mia Anderson', group: 'Anderson', meal: 'fish', notes: '' },
          { name: 'Paul Anderson', group: 'Anderson', meal: 'beef', notes: '' },
          { name: 'Iris Anderson', group: 'Anderson', meal: 'chicken', notes: 'kids meal' },
        ];

  const guests: Guest[] = people.map((person) => ({
    ...person,
    id: createId('g'),
    tableId: null,
  }));

  const byName = new Map(guests.map((guest) => [guest.name, guest.id]));
  const pair = (a: string, b: string): [string, string] => [byName.get(a) ?? '', byName.get(b) ?? ''];

  const togetherA = locale === 'ru' ? 'Елена Иванова' : 'Elena Ivanova';
  const togetherB = locale === 'ru' ? 'Марк Петров' : 'Mark Petrov';
  const apartA = locale === 'ru' ? 'Крис Новак' : 'Chris Novak';
  const apartB = locale === 'ru' ? 'Ханна Берг' : 'Hannah Berg';

  const rules: SeatRule[] = [
    { id: createId('r'), kind: 'together', guestIds: pair(togetherA, togetherB) },
    { id: createId('r'), kind: 'apart', guestIds: pair(apartA, apartB) },
  ];

  return {
    version: 1,
    eventName: locale === 'ru' ? 'Свадьба Майи и Джордана' : 'Maya & Jordan',
    locale,
    guests,
    tables,
    rules,
  };
}
