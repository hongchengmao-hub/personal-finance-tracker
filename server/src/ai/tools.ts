// The tools the AI assistant can use.
//
// Tool calling in one sentence: we describe these functions to the model, the model
// replies "please run get_month_summary with { month: '2026-11' }", our server runs it,
// and we send the result back so the model can answer with real numbers.
//
// Two kinds of tools:
// - Read tools run straight away. They call the same services as the REST API,
//   always with the logged-in user's id, so the model can only see this user's data.
// - Write tools never write. They check the input and return a "pending action";
//   the user must press Confirm in the app before anything is saved.
//
// Every argument from the model is validated with Zod first. Model output is
// untrusted input, just like a request body (it may be wrong, or steered by text
// a user typed into a transaction description: "prompt injection").
import type { FunctionDeclaration } from '@google/genai';
import { z } from 'zod';
import type { Category } from '../generated/prisma/client.js';
import { prisma } from '../lib/prisma.js';
import { dateOnlySchema, monthSchema, transactionTypeSchema } from '../schemas/common.schemas.js';
import { createTransactionSchema } from '../schemas/transaction.schemas.js';
import type { PendingAction } from '../schemas/chat.schemas.js';
import * as budgetService from '../services/budget.service.js';
import * as categoryService from '../services/category.service.js';
import * as insightService from '../services/insight.service.js';
import * as transactionService from '../services/transaction.service.js';
import { currentMonth, formatDateOnly, todayUtc } from '../utils/dates.js';
import { centsToDollars, dollarsToCents, formatCents } from '../utils/money.js';

// What a tool hands back: `output` goes to the model; `pendingAction` (write tools
// only) goes to the user as a confirmation card.
export type ToolResult = {
  output: Record<string, unknown>;
  pendingAction?: PendingAction & { summary: string };
};

export type AiTool = {
  name: string;
  description: string;
  schema: z.ZodType;
  run(userId: number, rawArgs: unknown): Promise<ToolResult>;
};

// Wraps a tool so its arguments are always validated before `run` sees them.
// Invalid arguments go back to the model as an error it can read and fix.
function defineTool<Schema extends z.ZodType>(tool: {
  name: string;
  description: string;
  schema: Schema;
  run(userId: number, args: z.infer<Schema>): Promise<ToolResult>;
}): AiTool {
  return {
    name: tool.name,
    description: tool.description,
    schema: tool.schema,
    async run(userId, rawArgs) {
      const parsed = tool.schema.safeParse(rawArgs ?? {});
      if (!parsed.success) {
        return { output: { error: `Invalid arguments: ${z.prettifyError(parsed.error)}` } };
      }
      return tool.run(userId, parsed.data);
    },
  };
}

// The model works in dollars (it reads and writes them more reliably than cents).
const dollarsSchema = z.number().positive().max(10_000_000);
const monthArgument = monthSchema.optional().describe('Month as YYYY-MM. Defaults to this month.');

// Only this user's categories, so the model can't reach another user's data by guessing ids.
async function findUserCategory(userId: number, categoryId: number): Promise<Category | null> {
  return prisma.category.findFirst({ where: { id: categoryId, userId } });
}

function categoryNotFound(categoryId: number): ToolResult {
  return {
    output: {
      error: `No category with id ${categoryId}. Call list_categories to get the right id.`,
    },
  };
}

// ---------- Read tools ----------

const getMonthSummary = defineTool({
  name: 'get_month_summary',
  description:
    'Income, spending, net saved and savings rate for one month, compared with the month before.',
  schema: z.object({ month: monthArgument }),
  async run(userId, args) {
    const summary = await insightService.getMonthlySummary(userId, args.month ?? currentMonth());
    return {
      output: {
        month: summary.month,
        income: centsToDollars(summary.incomeCents),
        spending: centsToDollars(summary.expenseCents),
        netSaved: centsToDollars(summary.netCashFlowCents),
        savingsRatePercent: summary.savingsRatePercent,
        previousMonthSpending: centsToDollars(summary.previousMonth.expenseCents),
        spendingChangePercent: summary.expenseChangePercent,
      },
    };
  },
});

const getSpendingByCategory = defineTool({
  name: 'get_spending_by_category',
  description: 'How much was spent in each expense category in one month, biggest first.',
  schema: z.object({ month: monthArgument }),
  async run(userId, args) {
    const month = args.month ?? currentMonth();
    const totals = await insightService.getTotalsByCategory(userId, month, 'EXPENSE');

    const categories = [];
    for (const total of totals) {
      categories.push({
        category: total.name,
        amount: centsToDollars(total.totalCents),
        percent: total.percent,
      });
    }
    return { output: { month, categories } };
  },
});

const getBudgetStatus = defineTool({
  name: 'get_budget_status',
  description: 'Each monthly budget with how much was spent and how much is left in one month.',
  schema: z.object({ month: monthArgument }),
  async run(userId, args) {
    const status = await budgetService.getBudgetStatus(userId, args.month ?? currentMonth());

    const budgets = [];
    for (const budget of status.budgets) {
      budgets.push({
        categoryId: budget.categoryId,
        category: budget.category.name,
        limit: centsToDollars(budget.monthlyLimitCents),
        spent: centsToDollars(budget.spentCents),
        remaining: centsToDollars(budget.remainingCents),
        percentUsed: budget.percentUsed,
        isOverBudget: budget.isOverBudget,
      });
    }
    return { output: { month: status.month, budgets } };
  },
});

const listCategories = defineTool({
  name: 'list_categories',
  description: 'The user’s categories with their ids. Use it to find a categoryId.',
  schema: z.object({ type: transactionTypeSchema.optional() }),
  async run(userId, args) {
    const categories = await categoryService.listCategories(userId, args.type);
    return { output: { categories } };
  },
});

const listTransactions = defineTool({
  name: 'list_transactions',
  description: 'The user’s most recent transactions, newest first, with optional filters.',
  schema: z.object({
    from: dateOnlySchema.optional().describe('First date to include, YYYY-MM-DD'),
    to: dateOnlySchema.optional().describe('Last date to include, YYYY-MM-DD'),
    categoryId: z.number().int().positive().optional(),
    type: transactionTypeSchema.optional(),
    // Small on purpose: send the model a summary, not the whole history.
    limit: z.number().int().min(1).max(20).optional().describe('How many, 1 to 20. Default 10.'),
  }),
  async run(userId, args) {
    const result = await transactionService.listTransactions(userId, {
      page: 1,
      limit: args.limit ?? 10,
      sort: 'date_desc',
      from: args.from,
      to: args.to,
      categoryId: args.categoryId,
      type: args.type,
    });

    const transactions = [];
    for (const transaction of result.transactions) {
      transactions.push({
        date: transaction.date,
        description: transaction.description,
        category: transaction.category.name,
        type: transaction.type,
        amount: centsToDollars(transaction.amountCents),
      });
    }
    return { output: { transactions, totalMatching: result.pagination.total } };
  },
});

// ---------- Write tools (propose only) ----------

const proposeTransaction = defineTool({
  name: 'propose_transaction',
  description:
    'Prepare a new transaction for the user to confirm. Nothing is saved until they press Confirm. ' +
    'Its type (income or expense) comes from the category.',
  schema: z.object({
    categoryId: z.number().int().positive(),
    amount: dollarsSchema.describe('Amount in dollars, e.g. 12.5'),
    date: dateOnlySchema.optional().describe('YYYY-MM-DD. Defaults to today.'),
    description: z.string().describe('Short description, e.g. "Lunch with Sam"'),
  }),
  async run(userId, args) {
    const category = await findUserCategory(userId, args.categoryId);
    if (!category) {
      return categoryNotFound(args.categoryId);
    }

    // The exact rules POST /api/transactions uses, so a confirmed action can't fail them.
    const parsed = createTransactionSchema.safeParse({
      categoryId: category.id,
      amountCents: dollarsToCents(args.amount),
      date: args.date ?? formatDateOnly(todayUtc()),
      description: args.description,
    });
    if (!parsed.success) {
      return { output: { error: `Invalid transaction: ${z.prettifyError(parsed.error)}` } };
    }

    const input = parsed.data;
    const kind = category.type === 'INCOME' ? 'income' : 'expense';
    const summary = `Add ${kind} of ${formatCents(input.amountCents)} “${input.description}” in ${category.name} on ${input.date}`;
    return {
      output: { status: 'waiting_for_user_confirmation', summary },
      pendingAction: { type: 'ADD_TRANSACTION', input, summary },
    };
  },
});

const proposeBudget = defineTool({
  name: 'propose_budget',
  description:
    'Prepare a monthly budget (spending limit) on an expense category for the user to confirm. ' +
    'Replaces the category’s current budget if it has one. Nothing is saved until they press Confirm.',
  schema: z.object({
    categoryId: z.number().int().positive(),
    monthlyLimit: dollarsSchema.describe('Monthly limit in dollars, e.g. 400'),
  }),
  async run(userId, args) {
    const category = await findUserCategory(userId, args.categoryId);
    if (!category) {
      return categoryNotFound(args.categoryId);
    }
    if (category.type !== 'EXPENSE') {
      return { output: { error: 'Budgets can only be set on expense categories.' } };
    }

    const input = { categoryId: category.id, monthlyLimitCents: dollarsToCents(args.monthlyLimit) };
    const summary = `Set the ${category.name} budget to ${formatCents(input.monthlyLimitCents)} a month`;
    return {
      output: { status: 'waiting_for_user_confirmation', summary },
      pendingAction: { type: 'SET_BUDGET', input, summary },
    };
  },
});

export const AI_TOOLS: AiTool[] = [
  getMonthSummary,
  getSpendingByCategory,
  getBudgetStatus,
  listCategories,
  listTransactions,
  proposeTransaction,
  proposeBudget,
];

export function findTool(name: string | undefined): AiTool | undefined {
  for (const tool of AI_TOOLS) {
    if (tool.name === name) {
      return tool;
    }
  }
  return undefined;
}

// Describes the tools to Gemini. The JSON Schema comes from the same Zod schemas that
// check the arguments, so what we tell the model and what we accept can't disagree.
export function toFunctionDeclarations(tools: AiTool[]): FunctionDeclaration[] {
  const declarations: FunctionDeclaration[] = [];
  for (const tool of tools) {
    const jsonSchema = z.toJSONSchema(tool.schema, { io: 'input' }) as Record<string, unknown>;
    // "$schema" names the JSON Schema version; Gemini doesn't need it.
    delete jsonSchema.$schema;
    declarations.push({
      name: tool.name,
      description: tool.description,
      parametersJsonSchema: jsonSchema,
    });
  }
  return declarations;
}
