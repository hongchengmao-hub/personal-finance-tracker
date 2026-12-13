// The demo account's data: 12 months of realistic income, spending, bills and budgets.
//
// This file only builds plain objects; it never touches the database (demo.service.ts
// saves them). Keeping it pure makes it easy to unit test.
//
// Everything is placed relative to `today`, so the demo always looks current: the last
// 11 full months plus the current month up to today. A fixed random seed gives the same
// amounts every time, so the dashboard looks the same after every reset.
import type { Frequency } from '../generated/prisma/enums.js';
import { getMonthRange, getNextOccurrence, shiftMonth } from '../utils/dates.js';

export const DEMO_USER = {
  email: 'demo@financetracker.dev',
  name: 'Demo User',
  // The demo account is entered through "Try demo", never a password. This is not a
  // bcrypt hash, so no password can ever match it.
  passwordHash: '!demo-account-no-password',
};

export const DEMO_MONTHS = 12;

export type DemoTransaction = {
  categoryName: string;
  amountCents: number;
  date: Date;
  description: string;
};

export type DemoRecurringRule = {
  categoryName: string;
  amountCents: number;
  description: string;
  frequency: Frequency;
  startDate: Date;
  nextDueDate: Date;
  // The occurrences up to today, saved as transactions linked to the rule.
  pastDates: Date[];
};

export type DemoBudget = { categoryName: string; monthlyLimitCents: number };

export type DemoData = {
  transactions: DemoTransaction[];
  recurringRules: DemoRecurringRule[];
  budgets: DemoBudget[];
};

// Bills and income that repeat. Category names match DEFAULT_CATEGORIES.
const RECURRING = [
  { categoryName: 'Salary', dollars: 4600, description: 'Salary', day: 1, frequency: 'MONTHLY' },
  { categoryName: 'Housing', dollars: 1850, description: 'Rent', day: 1, frequency: 'MONTHLY' },
  {
    categoryName: 'Health',
    dollars: 40,
    description: 'Gym membership',
    day: 5,
    frequency: 'MONTHLY',
  },
  {
    categoryName: 'Subscriptions',
    dollars: 15.49,
    description: 'Video streaming',
    day: 8,
    frequency: 'MONTHLY',
  },
  {
    categoryName: 'Utilities',
    dollars: 65,
    description: 'Internet',
    day: 12,
    frequency: 'MONTHLY',
  },
  {
    categoryName: 'Utilities',
    dollars: 45,
    description: 'Phone plan',
    day: 18,
    frequency: 'MONTHLY',
  },
  {
    categoryName: 'Subscriptions',
    dollars: 10.99,
    description: 'Music streaming',
    day: 22,
    frequency: 'MONTHLY',
  },
  // Started 4 months into the window, so the next one shows up as an upcoming bill later.
  {
    categoryName: 'Subscriptions',
    dollars: 99.99,
    description: 'Cloud storage (yearly)',
    day: 14,
    frequency: 'YEARLY',
    startMonthOffset: 3,
  },
] as const;

// Everyday spending: how many times a month, how much each time, and what it was.
const SPENDING = [
  {
    categoryName: 'Groceries',
    timesPerMonth: [5, 7],
    dollars: [35, 95],
    descriptions: ['Weekly groceries', 'Farmers market', 'Bulk store run', 'Corner shop'],
  },
  {
    categoryName: 'Dining Out',
    timesPerMonth: [5, 9],
    dollars: [12, 55],
    descriptions: [
      'Lunch with coworkers',
      'Coffee and pastry',
      'Pizza night',
      'Sushi dinner',
      'Takeout',
    ],
  },
  {
    categoryName: 'Transportation',
    timesPerMonth: [3, 5],
    dollars: [25, 60],
    descriptions: ['Gas', 'Transit card top-up', 'Rideshare', 'Parking'],
  },
  {
    categoryName: 'Shopping',
    timesPerMonth: [1, 4],
    dollars: [20, 110],
    descriptions: ['Clothes', 'Home supplies', 'Electronics accessory', 'Online order'],
  },
  {
    categoryName: 'Entertainment',
    timesPerMonth: [1, 3],
    dollars: [12, 70],
    descriptions: ['Movie tickets', 'Concert', 'Bowling', 'Video game'],
  },
  {
    categoryName: 'Utilities',
    timesPerMonth: [1, 1],
    dollars: [55, 130],
    descriptions: ['Electricity bill'],
  },
  {
    categoryName: 'Health',
    timesPerMonth: [0, 2],
    dollars: [15, 90],
    descriptions: ['Pharmacy', 'Doctor visit copay', 'Dentist copay'],
  },
  {
    categoryName: 'Education',
    timesPerMonth: [0, 1],
    dollars: [15, 60],
    descriptions: ['Online course', 'Books'],
  },
  {
    categoryName: 'Other Expense',
    timesPerMonth: [0, 1],
    dollars: [10, 60],
    descriptions: ['Haircut', 'Gift', 'Post office'],
  },
  {
    categoryName: 'Freelance',
    timesPerMonth: [0, 1],
    dollars: [250, 900],
    descriptions: ['Freelance website project', 'Design consulting'],
  },
] as const;

// Some categories have budgets, set so that a few months go over and most don't.
const BUDGETS: DemoBudget[] = [
  { categoryName: 'Groceries', monthlyLimitCents: 40000 },
  { categoryName: 'Dining Out', monthlyLimitCents: 25000 },
  { categoryName: 'Transportation', monthlyLimitCents: 20000 },
  { categoryName: 'Shopping', monthlyLimitCents: 20000 },
  { categoryName: 'Entertainment', monthlyLimitCents: 12000 },
];

const RANDOM_SEED = 2026;

export function buildDemoData(today: Date): DemoData {
  const random = createRandom(RANDOM_SEED);
  const currentMonth = today.toISOString().slice(0, 7);
  const firstMonth = shiftMonth(currentMonth, -(DEMO_MONTHS - 1));

  const transactions: DemoTransaction[] = [];

  for (let offset = 0; offset < DEMO_MONTHS; offset++) {
    const month = shiftMonth(firstMonth, offset);
    const { start, end } = getMonthRange(month);
    const daysInMonth = Math.round((end.getTime() - start.getTime()) / ONE_DAY_MS);
    // The current month only runs up to today, with a matching share of the spending
    // (on the 13th of a 31-day month, about 13/31 of a normal month).
    const lastDay = month === currentMonth ? today.getUTCDate() : daysInMonth;

    for (const pattern of SPENDING) {
      const timesInFullMonth = randomInt(
        random,
        pattern.timesPerMonth[0],
        pattern.timesPerMonth[1],
      );
      const times = Math.round((timesInFullMonth * lastDay) / daysInMonth);
      for (let i = 0; i < times; i++) {
        transactions.push({
          categoryName: pattern.categoryName,
          amountCents: randomCents(random, pattern.dollars[0], pattern.dollars[1]),
          date: dayOfMonth(start, randomInt(random, 1, lastDay)),
          description: pickOne(random, pattern.descriptions),
        });
      }
    }

    // A dividend every third month.
    if (offset % 3 === 2) {
      transactions.push({
        categoryName: 'Investments',
        amountCents: randomCents(random, 40, 90),
        date: dayOfMonth(start, 15),
        description: 'Dividend payout',
      });
    }

    // One trip, about half a year ago, so the Travel category has a spike.
    if (offset === 5) {
      transactions.push(
        {
          categoryName: 'Travel',
          amountCents: randomCents(random, 380, 520),
          date: dayOfMonth(start, 3),
          description: 'Flights',
        },
        {
          categoryName: 'Travel',
          amountCents: randomCents(random, 300, 450),
          date: dayOfMonth(start, 10),
          description: 'Hotel',
        },
        {
          categoryName: 'Travel',
          amountCents: randomCents(random, 80, 160),
          date: dayOfMonth(start, 11),
          description: 'Meals on the trip',
        },
      );
    }
  }

  // Fixed-day extras (like the dividend on the 15th) can fall later this month;
  // drop anything after today.
  const pastTransactions: DemoTransaction[] = [];
  for (const transaction of transactions) {
    if (transaction.date <= today) {
      pastTransactions.push(transaction);
    }
  }

  const recurringRules: DemoRecurringRule[] = [];
  for (const bill of RECURRING) {
    const startMonthOffset = 'startMonthOffset' in bill ? bill.startMonthOffset : 0;
    const { start } = getMonthRange(shiftMonth(firstMonth, startMonthOffset));
    recurringRules.push(
      buildRule(
        {
          categoryName: bill.categoryName,
          amountCents: Math.round(bill.dollars * 100),
          description: bill.description,
          frequency: bill.frequency,
          startDate: dayOfMonth(start, bill.day),
        },
        today,
      ),
    );
  }

  return { transactions: pastTransactions, recurringRules, budgets: BUDGETS };
}

// Walks a rule forward from its start date, the same way the recurring job does, to
// find which occurrences have already happened and when the next one is due.
function buildRule(
  rule: Omit<DemoRecurringRule, 'nextDueDate' | 'pastDates'>,
  today: Date,
): DemoRecurringRule {
  const anchorDay = rule.startDate.getUTCDate();
  const pastDates: Date[] = [];
  let next = rule.startDate;
  while (next <= today) {
    pastDates.push(next);
    next = getNextOccurrence(next, rule.frequency, anchorDay);
  }
  return { ...rule, nextDueDate: next, pastDates };
}

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

// monthStart = the 1st of a month; day 1 returns the same date.
function dayOfMonth(monthStart: Date, day: number): Date {
  return new Date(Date.UTC(monthStart.getUTCFullYear(), monthStart.getUTCMonth(), day));
}

// A small seeded random number generator ("mulberry32"). Math.random() can't be seeded,
// and the same seed must give the same numbers so every reset looks the same.
// Returns a function that gives a number from 0 (inclusive) to 1 (exclusive).
function createRandom(seed: number): () => number {
  let state = seed;
  return function random() {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A whole number from min to max, both included.
function randomInt(random: () => number, min: number, max: number): number {
  return min + Math.floor(random() * (max - min + 1));
}

// A dollar amount between min and max, returned in cents (e.g. 4317 for $43.17).
function randomCents(random: () => number, minDollars: number, maxDollars: number): number {
  return randomInt(random, minDollars * 100, maxDollars * 100);
}

function pickOne<T>(random: () => number, items: readonly T[]): T {
  return items[randomInt(random, 0, items.length - 1)];
}
