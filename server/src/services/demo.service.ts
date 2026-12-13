// The shared demo account behind the "Try demo" button.
//
// Every visitor uses the same demo account, and visitors (and the AI assistant) can
// change its data. So each "Try demo" puts it back to a fresh copy first: the visitor
// always starts from the same realistic 12 months, whatever the last visitor did.
import type { Prisma } from '../generated/prisma/client.js';
import { prisma } from '../lib/prisma.js';
import { DEFAULT_CATEGORIES } from '../constants/defaultCategories.js';
import { buildDemoData, DEMO_USER, type DemoData } from '../demo/demoData.js';
import { todayUtc } from '../utils/dates.js';
import { publicUserFields, type PublicUser } from './auth.service.js';

// Any fixed number works: it names the lock that lets only one reset run at a time.
const DEMO_RESET_LOCK_ID = 170017;

// Rebuilding ~500 rows takes well under a second, but a second visitor's reset may
// wait for the first one to finish, so allow more than the 5-second default.
const RESET_TIMEOUT_MS = 20_000;

// Resets the demo account and returns its user, ready to be logged in.
export async function startDemo(today: Date = todayUtc()): Promise<PublicUser> {
  const data = buildDemoData(today);

  // One database transaction: visitors never see a half-reset account, and if anything
  // fails, the old data is left as it was.
  return prisma.$transaction(
    async (tx) => {
      // Two visitors clicking "Try demo" at the same moment would both delete and
      // re-create the same rows and clash. This Postgres lock makes the second reset
      // wait until the first one commits. It is released when the transaction ends.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(${DEMO_RESET_LOCK_ID})`;

      // Created on first use, so the demo works even if the seed script never ran.
      const user = await tx.user.upsert({
        where: { email: DEMO_USER.email },
        update: {},
        create: { ...DEMO_USER, isDemo: true },
        select: publicUserFields,
      });

      await deleteDemoData(tx, user.id);
      await insertDemoData(tx, user.id, data);
      return user;
    },
    { timeout: RESET_TIMEOUT_MS },
  );
}

// The order matters: transactions and recurring rules point at categories, and the
// database refuses to delete a category that is still in use (Restrict).
//
// Chat usage is kept on purpose. Resetting it would let anyone get around the demo's
// daily AI message cap just by clicking "Try demo" again.
async function deleteDemoData(tx: Prisma.TransactionClient, userId: number) {
  await tx.transaction.deleteMany({ where: { userId } });
  await tx.recurringRule.deleteMany({ where: { userId } });
  await tx.budget.deleteMany({ where: { userId } });
  await tx.category.deleteMany({ where: { userId } });
}

async function insertDemoData(tx: Prisma.TransactionClient, userId: number, data: DemoData) {
  const categoryRows = [];
  for (const category of DEFAULT_CATEGORIES) {
    categoryRows.push({ ...category, userId });
  }
  const categories = await tx.category.createManyAndReturn({
    data: categoryRows,
    select: { id: true, name: true, type: true },
  });

  // The demo data refers to categories by name; look up the new ids.
  const categoryByName = new Map<string, (typeof categories)[number]>();
  for (const category of categories) {
    categoryByName.set(category.name, category);
  }
  function findCategory(name: string) {
    const category = categoryByName.get(name);
    if (!category) {
      throw new Error(`Demo data uses unknown category "${name}"`);
    }
    return category;
  }

  const budgetRows: Prisma.BudgetCreateManyInput[] = [];
  for (const budget of data.budgets) {
    budgetRows.push({
      userId,
      categoryId: findCategory(budget.categoryName).id,
      monthlyLimitCents: budget.monthlyLimitCents,
    });
  }
  await tx.budget.createMany({ data: budgetRows });

  const transactionRows: Prisma.TransactionCreateManyInput[] = [];

  // Rules are created one at a time because their past transactions need the rule's id.
  for (const rule of data.recurringRules) {
    const category = findCategory(rule.categoryName);
    const created = await tx.recurringRule.create({
      data: {
        userId,
        categoryId: category.id,
        type: category.type,
        amountCents: rule.amountCents,
        description: rule.description,
        frequency: rule.frequency,
        startDate: rule.startDate,
        nextDueDate: rule.nextDueDate,
      },
    });
    for (const date of rule.pastDates) {
      transactionRows.push({
        userId,
        categoryId: category.id,
        recurringRuleId: created.id,
        type: category.type,
        amountCents: rule.amountCents,
        date,
        description: rule.description,
      });
    }
  }

  for (const transaction of data.transactions) {
    const category = findCategory(transaction.categoryName);
    transactionRows.push({
      userId,
      categoryId: category.id,
      type: category.type,
      amountCents: transaction.amountCents,
      date: transaction.date,
      description: transaction.description,
    });
  }

  // One INSERT for all of them, instead of hundreds of round trips.
  await tx.transaction.createMany({ data: transactionRows });
}
