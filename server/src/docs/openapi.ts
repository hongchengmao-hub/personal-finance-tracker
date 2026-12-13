// Builds the OpenAPI (Swagger) description of the API, served at /api/docs.
//
// Request parameters and bodies are generated from the same Zod schemas that
// validate() uses, so the docs can't drift away from what the API actually accepts.
// Each endpoint is still listed by hand below, with its summary and status codes.
import { z } from 'zod';
import { loginSchema, registerSchema } from '../schemas/auth.schemas.js';
import { idParamsSchema } from '../schemas/common.schemas.js';
import {
  createCategorySchema,
  listCategoriesQuerySchema,
  updateCategorySchema,
} from '../schemas/category.schemas.js';
import {
  createTransactionSchema,
  listTransactionsQuerySchema,
  updateTransactionSchema,
} from '../schemas/transaction.schemas.js';
import {
  budgetParamsSchema,
  budgetStatusQuerySchema,
  setBudgetSchema,
} from '../schemas/budget.schemas.js';
import {
  createRecurringRuleSchema,
  updateRecurringRuleSchema,
} from '../schemas/recurring.schemas.js';
import {
  byCategoryQuerySchema,
  monthQuerySchema,
  trendQuerySchema,
} from '../schemas/insight.schemas.js';
import { chatRequestSchema, pendingActionSchema } from '../schemas/chat.schemas.js';

type Endpoint = {
  method: 'get' | 'post' | 'put' | 'patch' | 'delete';
  // Express style, e.g. /api/categories/:id
  path: string;
  tag: string;
  summary: string;
  // true = no login needed. Everything else needs the login cookie.
  isPublic?: boolean;
  params?: z.ZodType;
  query?: z.ZodType;
  body?: z.ZodType;
  success: { status: number; description: string };
  errors?: number[];
};

const ERROR_DESCRIPTIONS: Record<number, string> = {
  400: 'Invalid input (see error.details)',
  401: 'Not logged in, or wrong email or password',
  404: 'Not found, or belongs to another user',
  409: 'Conflicts with existing data',
  429: 'Too many requests (or the daily AI message cap)',
  502: 'The AI service failed or is unavailable',
};

const endpoints: Endpoint[] = [
  // Health
  {
    method: 'get',
    path: '/health',
    tag: 'Health',
    summary: 'Check that the API and database are up',
    isPublic: true,
    success: { status: 200, description: 'API and database are up (503 if the database is down)' },
  },

  // Auth
  {
    method: 'post',
    path: '/api/auth/register',
    tag: 'Auth',
    summary: 'Create an account and log in',
    isPublic: true,
    body: registerSchema,
    success: { status: 201, description: 'Account created; login cookie set' },
    errors: [400, 409, 429],
  },
  {
    method: 'post',
    path: '/api/auth/login',
    tag: 'Auth',
    summary: 'Log in',
    isPublic: true,
    body: loginSchema,
    success: { status: 200, description: 'Logged in; login cookie set' },
    errors: [400, 401, 429],
  },
  {
    method: 'post',
    path: '/api/auth/demo',
    tag: 'Auth',
    summary: 'Try the demo: reset the shared demo account and log in to it',
    isPublic: true,
    success: { status: 200, description: 'Logged in as the demo user; login cookie set' },
    errors: [429],
  },
  {
    method: 'post',
    path: '/api/auth/logout',
    tag: 'Auth',
    summary: 'Log out (clears the login cookie)',
    isPublic: true,
    success: { status: 204, description: 'Logged out' },
  },
  {
    method: 'get',
    path: '/api/auth/me',
    tag: 'Auth',
    summary: 'Get the logged-in user',
    success: { status: 200, description: 'The current user' },
    errors: [401],
  },

  // Categories
  {
    method: 'get',
    path: '/api/categories',
    tag: 'Categories',
    summary: 'List categories',
    query: listCategoriesQuerySchema,
    success: { status: 200, description: 'The user’s categories' },
    errors: [400, 401],
  },
  {
    method: 'post',
    path: '/api/categories',
    tag: 'Categories',
    summary: 'Create a category',
    body: createCategorySchema,
    success: { status: 201, description: 'Created' },
    errors: [400, 401, 409],
  },
  {
    method: 'patch',
    path: '/api/categories/:id',
    tag: 'Categories',
    summary: 'Rename or recolor a category',
    params: idParamsSchema,
    body: updateCategorySchema,
    success: { status: 200, description: 'Updated' },
    errors: [400, 401, 404, 409],
  },
  {
    method: 'delete',
    path: '/api/categories/:id',
    tag: 'Categories',
    summary: 'Delete a category (409 if it has transactions or recurring rules)',
    params: idParamsSchema,
    success: { status: 204, description: 'Deleted' },
    errors: [400, 401, 404, 409],
  },

  // Transactions
  {
    method: 'get',
    path: '/api/transactions',
    tag: 'Transactions',
    summary: 'List transactions with filters, sorting and pagination',
    query: listTransactionsQuerySchema,
    success: { status: 200, description: 'One page of transactions' },
    errors: [400, 401],
  },
  {
    method: 'post',
    path: '/api/transactions',
    tag: 'Transactions',
    summary: 'Add a transaction (its type comes from the category)',
    body: createTransactionSchema,
    success: { status: 201, description: 'Created' },
    errors: [400, 401],
  },
  {
    method: 'get',
    path: '/api/transactions/:id',
    tag: 'Transactions',
    summary: 'Get one transaction',
    params: idParamsSchema,
    success: { status: 200, description: 'The transaction' },
    errors: [400, 401, 404],
  },
  {
    method: 'patch',
    path: '/api/transactions/:id',
    tag: 'Transactions',
    summary: 'Update a transaction',
    params: idParamsSchema,
    body: updateTransactionSchema,
    success: { status: 200, description: 'Updated' },
    errors: [400, 401, 404],
  },
  {
    method: 'delete',
    path: '/api/transactions/:id',
    tag: 'Transactions',
    summary: 'Delete a transaction',
    params: idParamsSchema,
    success: { status: 204, description: 'Deleted' },
    errors: [400, 401, 404],
  },

  // Budgets
  {
    method: 'get',
    path: '/api/budgets',
    tag: 'Budgets',
    summary: 'List monthly budgets',
    success: { status: 200, description: 'The user’s budgets' },
    errors: [401],
  },
  {
    method: 'get',
    path: '/api/budgets/status',
    tag: 'Budgets',
    summary: 'Budget vs. actual spending for a month',
    query: budgetStatusQuerySchema,
    success: { status: 200, description: 'Spending per budget' },
    errors: [400, 401],
  },
  {
    method: 'put',
    path: '/api/budgets/:categoryId',
    tag: 'Budgets',
    summary: 'Set the monthly limit for an expense category (create or update)',
    params: budgetParamsSchema,
    body: setBudgetSchema,
    success: { status: 200, description: 'Saved' },
    errors: [400, 401, 404],
  },
  {
    method: 'delete',
    path: '/api/budgets/:categoryId',
    tag: 'Budgets',
    summary: 'Remove a category’s budget',
    params: budgetParamsSchema,
    success: { status: 204, description: 'Deleted' },
    errors: [400, 401, 404],
  },

  // Recurring rules
  {
    method: 'get',
    path: '/api/recurring',
    tag: 'Recurring',
    summary: 'List recurring rules',
    success: { status: 200, description: 'The user’s rules' },
    errors: [401],
  },
  {
    method: 'post',
    path: '/api/recurring',
    tag: 'Recurring',
    summary: 'Create a recurring rule',
    body: createRecurringRuleSchema,
    success: { status: 201, description: 'Created' },
    errors: [400, 401],
  },
  {
    method: 'post',
    path: '/api/recurring/generate',
    tag: 'Recurring',
    summary: 'Create any transactions that are due (safe to call repeatedly)',
    success: { status: 200, description: 'How many transactions were created' },
    errors: [401],
  },
  {
    method: 'patch',
    path: '/api/recurring/:id',
    tag: 'Recurring',
    summary: 'Update or pause a recurring rule',
    params: idParamsSchema,
    body: updateRecurringRuleSchema,
    success: { status: 200, description: 'Updated' },
    errors: [400, 401, 404],
  },
  {
    method: 'delete',
    path: '/api/recurring/:id',
    tag: 'Recurring',
    summary: 'Delete a recurring rule (its past transactions are kept)',
    params: idParamsSchema,
    success: { status: 204, description: 'Deleted' },
    errors: [400, 401, 404],
  },

  // Insights
  {
    method: 'get',
    path: '/api/insights/summary',
    tag: 'Insights',
    summary: 'Income, expenses, savings rate and month-over-month change',
    query: monthQuerySchema,
    success: { status: 200, description: 'Monthly summary' },
    errors: [400, 401],
  },
  {
    method: 'get',
    path: '/api/insights/by-category',
    tag: 'Insights',
    summary: 'Totals per category with each one’s share',
    query: byCategoryQuerySchema,
    success: { status: 200, description: 'Totals per category' },
    errors: [400, 401],
  },
  {
    method: 'get',
    path: '/api/insights/trend',
    tag: 'Insights',
    summary: 'Monthly income and expenses over time',
    query: trendQuerySchema,
    success: { status: 200, description: 'One row per month' },
    errors: [400, 401],
  },

  // AI assistant
  {
    method: 'post',
    path: '/api/chat',
    tag: 'AI assistant',
    summary: 'Send the conversation; get a reply and maybe a change to confirm',
    body: chatRequestSchema,
    success: { status: 200, description: 'Reply, optional pendingAction, messages left today' },
    errors: [400, 401, 429, 502],
  },
  {
    method: 'post',
    path: '/api/chat/confirm',
    tag: 'AI assistant',
    summary: 'Save a change the assistant proposed, after the user confirms',
    body: pendingActionSchema,
    success: { status: 201, description: 'The saved transaction or budget' },
    errors: [400, 401, 404],
  },
];

type JsonSchema = { properties?: Record<string, unknown>; required?: string[] };

function toJsonSchema(schema: z.ZodType): JsonSchema {
  // io: 'input' describes what the client sends (before defaults and coercion).
  // unrepresentable: 'any' keeps going if a schema uses something JSON Schema can't express.
  return z.toJSONSchema(schema, {
    target: 'openapi-3.0',
    io: 'input',
    unrepresentable: 'any',
  }) as JsonSchema;
}

// OpenAPI lists URL and query parameters one by one, so split the object schema up.
function toParameters(schema: z.ZodType, location: 'path' | 'query') {
  const jsonSchema = toJsonSchema(schema);
  const required = jsonSchema.required ?? [];

  const parameters = [];
  for (const [name, propertySchema] of Object.entries(jsonSchema.properties ?? {})) {
    parameters.push({
      name,
      in: location,
      required: location === 'path' || required.includes(name),
      schema: propertySchema,
    });
  }
  return parameters;
}

function toOperation(endpoint: Endpoint) {
  const responses: Record<string, unknown> = {
    [endpoint.success.status]: { description: endpoint.success.description },
  };
  for (const status of endpoint.errors ?? []) {
    responses[status] = {
      description: ERROR_DESCRIPTIONS[status],
      content: {
        'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } },
      },
    };
  }

  const parameters = [];
  if (endpoint.params) {
    parameters.push(...toParameters(endpoint.params, 'path'));
  }
  if (endpoint.query) {
    parameters.push(...toParameters(endpoint.query, 'query'));
  }

  return {
    tags: [endpoint.tag],
    summary: endpoint.summary,
    // An empty list overrides the document-wide cookie requirement.
    security: endpoint.isPublic ? [] : undefined,
    parameters: parameters.length > 0 ? parameters : undefined,
    requestBody: endpoint.body
      ? {
          required: true,
          content: { 'application/json': { schema: toJsonSchema(endpoint.body) } },
        }
      : undefined,
    responses,
  };
}

export function buildOpenApiDocument() {
  const paths: Record<string, Record<string, unknown>> = {};
  for (const endpoint of endpoints) {
    // OpenAPI writes URL parameters as {id}, Express as :id.
    const path = endpoint.path.replace(/:(\w+)/g, '{$1}');
    paths[path] ??= {};
    paths[path][endpoint.method] = toOperation(endpoint);
  }

  return {
    openapi: '3.0.3',
    info: {
      title: 'Personal Finance Tracker API',
      version: '0.1.0',
      description:
        'Log in with POST /api/auth/login (or register) first: the API sets an httpOnly ' +
        'cookie that the browser sends with every later request. Amounts are integer ' +
        'cents (1250 = $12.50); dates are YYYY-MM-DD.',
    },
    // Every endpoint needs the login cookie unless it says otherwise.
    security: [{ cookieAuth: [] }],
    components: {
      securitySchemes: {
        cookieAuth: { type: 'apiKey', in: 'cookie', name: 'token' },
      },
      schemas: {
        ErrorResponse: {
          type: 'object',
          properties: {
            error: {
              type: 'object',
              properties: {
                code: { type: 'string', example: 'NOT_FOUND' },
                message: { type: 'string', example: 'Category not found' },
                details: { type: 'array', items: { type: 'object' } },
              },
              required: ['code', 'message'],
            },
          },
        },
      },
    },
    paths,
  };
}
