import { describe, expect, it } from 'vitest';
import { toPlainText } from './plainText';

describe('toPlainText', () => {
  it('removes bold and heading markers but keeps the words and list dashes', () => {
    expect(toPlainText('## Budgets\n- **Groceries**: $412.30 of __$400.00__')).toBe(
      'Budgets\n- Groceries: $412.30 of $400.00',
    );
  });

  it('leaves normal text, including single asterisks, alone', () => {
    expect(toPlainText('Spent $5 * 3 days')).toBe('Spent $5 * 3 days');
  });
});
