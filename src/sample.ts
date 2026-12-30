import { createId } from './ids';
import { t } from './i18n';
import type { ChartState, Guest, SeatRule, Table } from './types';

export function createSampleChart(locale: ChartState['locale'] = 'en'): ChartState {
  const ru = locale === 'ru';
  const tables: Table[] = [
    { id: 't_head', name: t(locale, 'sampleHead'), shape: 'rect', capacity: 8, x: 3, y: 3 },
    { id: 't_garden', name: t(locale, 'sampleGarden'), shape: 'round', capacity: 8, x: 51, y: 3 },
    { id: 't_oak', name: t(locale, 'sampleOak'), shape: 'round', capacity: 8, x: 3, y: 52 },
    { id: 't_willow', name: t(locale, 'sampleWillow'), shape: 'round', capacity: 6, x: 51, y: 52 },
  ];

  const people: Array<Omit<Guest, 'id' | 'tableId'>> = [
    { name: ru ? 'Майя Чен' : 'Maya Chen', group: t(locale, 'groupCouple'), meal: t(locale, 'mealFish'), notes: '' },
    { name: ru ? 'Джордан Ли' : 'Jordan Lee', group: t(locale, 'groupCouple'), meal: t(locale, 'mealChicken'), notes: '' },
    { name: ru ? 'Лин Чен' : 'Lin Chen', group: ru ? 'Чен' : 'Chen', meal: t(locale, 'mealVegetarian'), notes: t(locale, 'noteNuts') },
    { name: ru ? 'Вэй Чен' : 'Wei Chen', group: ru ? 'Чен' : 'Chen', meal: t(locale, 'mealFish'), notes: '' },
    { name: ru ? 'Анна Чен' : 'Anna Chen', group: ru ? 'Чен' : 'Chen', meal: t(locale, 'mealChicken'), notes: '' },
    { name: ru ? 'Роберт Ли' : 'Robert Lee', group: ru ? 'Ли' : 'Lee', meal: t(locale, 'mealBeef'), notes: '' },
    { name: ru ? 'Сьюзан Ли' : 'Susan Lee', group: ru ? 'Ли' : 'Lee', meal: t(locale, 'mealFish'), notes: '' },
    { name: ru ? 'Кевин Ли' : 'Kevin Lee', group: ru ? 'Ли' : 'Lee', meal: t(locale, 'mealChicken'), notes: '' },
    { name: ru ? 'Прия Шах' : 'Priya Shah', group: ru ? 'Шах' : 'Shah', meal: t(locale, 'mealVegan'), notes: '' },
    { name: ru ? 'Амар Шах' : 'Amar Shah', group: ru ? 'Шах' : 'Shah', meal: t(locale, 'mealVegetarian'), notes: '' },
    { name: ru ? 'Нора Шах' : 'Nora Shah', group: ru ? 'Шах' : 'Shah', meal: t(locale, 'mealVegan'), notes: '' },
    { name: ru ? 'Елена Иванова' : 'Elena Ivanova', group: t(locale, 'groupFriends'), meal: t(locale, 'mealFish'), notes: '' },
    { name: ru ? 'Марк Петров' : 'Mark Petrov', group: t(locale, 'groupFriends'), meal: t(locale, 'mealBeef'), notes: t(locale, 'noteGluten') },
    { name: ru ? 'София Ким' : 'Sofia Kim', group: t(locale, 'groupColleagues'), meal: t(locale, 'mealChicken'), notes: '' },
    { name: ru ? 'Давид Ким' : 'David Kim', group: t(locale, 'groupColleagues'), meal: t(locale, 'mealChicken'), notes: '' },
    { name: ru ? 'Омар Хасан' : 'Omar Hassan', group: t(locale, 'groupColleagues'), meal: t(locale, 'mealHalal'), notes: '' },
    { name: ru ? 'Лейла Хасан' : 'Layla Hassan', group: t(locale, 'groupColleagues'), meal: t(locale, 'mealHalal'), notes: '' },
    { name: ru ? 'Крис Новак' : 'Chris Novak', group: t(locale, 'groupFriends'), meal: t(locale, 'mealBeef'), notes: '' },
    { name: ru ? 'Джун Парк' : 'June Park', group: t(locale, 'groupFriends'), meal: t(locale, 'mealFish'), notes: '' },
    { name: ru ? 'Ханна Берг' : 'Hannah Berg', group: '', meal: t(locale, 'mealVegetarian'), notes: '' },
    { name: ru ? 'Лука Росси' : 'Luca Rossi', group: '', meal: t(locale, 'mealChicken'), notes: '' },
    { name: ru ? 'Мия Андерсон' : 'Mia Anderson', group: ru ? 'Андерсон' : 'Anderson', meal: t(locale, 'mealFish'), notes: '' },
    { name: ru ? 'Пол Андерсон' : 'Paul Anderson', group: ru ? 'Андерсон' : 'Anderson', meal: t(locale, 'mealBeef'), notes: '' },
    { name: ru ? 'Ирис Андерсон' : 'Iris Anderson', group: ru ? 'Андерсон' : 'Anderson', meal: t(locale, 'mealChicken'), notes: t(locale, 'noteKids') },
  ];

  const guests: Guest[] = people.map((person) => ({
    ...person,
    id: createId('g'),
    tableId: null,
  }));

  const rules: SeatRule[] = [
    { id: createId('r'), kind: 'together', guestIds: [guests[11].id, guests[12].id] },
    { id: createId('r'), kind: 'apart', guestIds: [guests[17].id, guests[19].id] },
  ];

  return {
    version: 1,
    eventName: t(locale, 'sampleEvent'),
    locale,
    guests,
    tables,
    rules,
  };
}
