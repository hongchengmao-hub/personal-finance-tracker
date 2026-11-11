// Business logic for recurring rules (rent, subscriptions, salary) and for turning
// due rules into real transactions.
import type { Prisma, RecurringRule } from '../generated/prisma/client.js';
import { prisma } from '../lib/prisma.js';
import { badRequest, notFound } from '../utils/AppError.js';
import { formatDateOnly, getNextOccurrence, parseDateOnly, todayUtc } from '../utils/dates.js';
import { findCategoryForBody } from './category.service.js';
import type {
  CreateRecurringRuleInput,
  UpdateRecurringRuleInput,
} from '../schemas/recurring.schemas.js';

// Safety limit per rule per run. A weekly rule started years ago would otherwise
// create hundreds of rows in one request; the rest are created on the next run.
const MAX_OCCURRENCES_PER_RUN = 500;

const withCategory = {
  category: { select: { id: true, name: true, color: true } },
} satisfies Prisma.RecurringRuleInclude;

type RuleWithCategory = Prisma.RecurringRuleGetPayload<{ include: typeof withCategory }>;

export type RecurringRuleResponse = {
  id: number;
  type: RuleWithCategory['type'];
  amountCents: number;
  description: string;
  frequency: RuleWithCategory['frequency'];
  startDate: string;
  nextDueDate: string;
  endDate: string | null;
  isActive: boolean;
  category: RuleWithCategory['category'];
};

export async function listRecurringRules(userId: number): Promise<RecurringRuleResponse[]> {
  const rules = await prisma.recurringRule.findMany({
    where: { userId },
    include: withCategory,
    orderBy: [{ isActive: 'desc' }, { nextDueDate: 'asc' }, { id: 'asc' }],
  });

  const result: RecurringRuleResponse[] = [];
  for (const rule of rules) {
    result.push(toResponse(rule));
  }
  return result;
}

export async function createRecurringRule(
  userId: number,
  input: CreateRecurringRuleInput,
): Promise<RecurringRuleResponse> {
  const category = await findCategoryForBody(userId, input.categoryId);
  const startDate = parseDateOnly(input.startDate);

  const rule = await prisma.recurringRule.create({
    data: {
      userId,
      categoryId: category.id,
      type: category.type,
      amountCents: input.amountCents,
      description: input.description,
      frequency: input.frequency,
      startDate,
      // The first occurrence is the start date itself.
      nextDueDate: startDate,
      endDate: input.endDate ? parseDateOnly(input.endDate) : null,
    },
    include: withCategory,
  });
  return toResponse(rule);
}

export async function updateRecurringRule(
  userId: number,
  ruleId: number,
  input: UpdateRecurringRuleInput,
): Promise<RecurringRuleResponse> {
  const rule = await findOwnedRule(userId, ruleId);

  const data: Prisma.RecurringRuleUncheckedUpdateInput = {
    amountCents: input.amountCents,
    description: input.description,
    isActive: input.isActive,
  };

  if (input.endDate !== undefined) {
    const endDate = input.endDate === null ? null : parseDateOnly(input.endDate);
    // The body schema can't check this: the start date is only in the database.
    if (endDate && endDate < rule.startDate) {
      throw badRequest('Invalid request', [
        {
          location: 'body',
          path: 'endDate',
          message: 'End date must be on or after the start date',
        },
      ]);
    }
    data.endDate = endDate;
  }

  if (input.categoryId !== undefined) {
    const category = await findCategoryForBody(userId, input.categoryId);
    data.categoryId = category.id;
    data.type = category.type;
  }

  const updated = await prisma.recurringRule.update({
    where: { id: ruleId },
    data,
    include: withCategory,
  });
  return toResponse(updated);
}

// Transactions already created by the rule stay, unlinked (onDelete: SetNull).
export async function deleteRecurringRule(userId: number, ruleId: number): Promise<void> {
  await findOwnedRule(userId, ruleId);
  await prisma.recurringRule.delete({ where: { id: ruleId } });
}

// Creates a transaction for every occurrence that is due (on or before today) and
// hasn't been created yet. The frontend calls this when the app loads.
//
// It is idempotent: calling it twice in a row creates nothing the second time,
// because each rule's nextDueDate moves past the occurrences it just created.
export async function generateDueTransactions(
  userId: number,
  today: Date = todayUtc(),
): Promise<number> {
  const dueRules = await prisma.recurringRule.findMany({
    where: { userId, isActive: true, nextDueDate: { lte: today } },
  });

  let createdCount = 0;
  for (const rule of dueRules) {
    createdCount += await generateForRule(rule, today);
  }
  return createdCount;
}

// Generates the due transactions for one rule, as it was when it was read.
// Exported so tests can replay a race: a rule read just before another request
// generated its transactions.
export async function generateForRule(rule: RecurringRule, today: Date): Promise<number> {
  const anchorDay = rule.startDate.getUTCDate();

  // Work out every due date, oldest first.
  const dueDates: Date[] = [];
  let next = rule.nextDueDate;
  while (
    next <= today &&
    (rule.endDate === null || next <= rule.endDate) &&
    dueDates.length < MAX_OCCURRENCES_PER_RUN
  ) {
    dueDates.push(next);
    next = getNextOccurrence(next, rule.frequency, anchorDay);
  }

  // e.g. the rule's end date has passed.
  if (dueDates.length === 0) {
    return 0;
  }

  // All or nothing: the transactions and the new nextDueDate are saved together.
  // If anything fails, neither is saved, so a retry can't create duplicates.
  return prisma.$transaction(async (tx) => {
    // Only move nextDueDate forward if it still has the value we read. If two requests
    // run this at the same moment, the database lets only one of them match; the other
    // updates 0 rows and stops here, so the same occurrence is never created twice.
    const claimed = await tx.recurringRule.updateMany({
      where: { id: rule.id, nextDueDate: rule.nextDueDate },
      data: { nextDueDate: next },
    });
    if (claimed.count === 0) {
      return 0;
    }

    const rows: Prisma.TransactionCreateManyInput[] = [];
    for (const date of dueDates) {
      rows.push({
        userId: rule.userId,
        categoryId: rule.categoryId,
        recurringRuleId: rule.id,
        type: rule.type,
        amountCents: rule.amountCents,
        date,
        description: rule.description,
      });
    }
    await tx.transaction.createMany({ data: rows });
    return rows.length;
  });
}

// Another user's rule gets the same 404 as a missing one.
async function findOwnedRule(userId: number, ruleId: number): Promise<RecurringRule> {
  const rule = await prisma.recurringRule.findFirst({ where: { id: ruleId, userId } });
  if (!rule) {
    throw notFound('Recurring rule not found');
  }
  return rule;
}

function toResponse(rule: RuleWithCategory): RecurringRuleResponse {
  return {
    id: rule.id,
    type: rule.type,
    amountCents: rule.amountCents,
    description: rule.description,
    frequency: rule.frequency,
    startDate: formatDateOnly(rule.startDate),
    nextDueDate: formatDateOnly(rule.nextDueDate),
    endDate: rule.endDate ? formatDateOnly(rule.endDate) : null,
    isActive: rule.isActive,
    category: rule.category,
  };
}
