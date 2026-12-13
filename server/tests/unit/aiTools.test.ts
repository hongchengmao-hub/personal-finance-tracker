// Unit tests for how the AI tools are described to Gemini.
import { describe, expect, it } from 'vitest';
import { AI_TOOLS, toFunctionDeclarations } from '../../src/ai/tools.js';

describe('toFunctionDeclarations', () => {
  const declarations = toFunctionDeclarations(AI_TOOLS);

  it('describes every tool with a name, description and JSON Schema parameters', () => {
    expect(declarations).toHaveLength(AI_TOOLS.length);
    for (const declaration of declarations) {
      expect(declaration.name).toMatch(/^[a-z_]+$/);
      expect(declaration.description).toBeTruthy();
      expect(declaration.parametersJsonSchema).toMatchObject({ type: 'object' });
      expect(declaration.parametersJsonSchema).not.toHaveProperty('$schema');
    }
  });

  it('builds the parameters from the Zod schema, including required fields', () => {
    const proposeTransaction = declarations.find((d) => d.name === 'propose_transaction');

    expect(proposeTransaction?.parametersJsonSchema).toMatchObject({
      properties: {
        categoryId: { type: 'integer' },
        amount: { type: 'number', description: 'Amount in dollars, e.g. 12.5' },
      },
      // `date` is optional (defaults to today), so it is not required.
      required: ['categoryId', 'amount', 'description'],
    });
  });
});
