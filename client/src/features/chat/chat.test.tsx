// Component tests for the assistant panel, using the real routes with a fake API.
import { describe, expect, it } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ChatReply, PendingAction } from '../../api/chat';
import { loggedInHandlers, sentBody } from '../../test/fixtures';
import { mockApi, renderApp } from '../../test/renderApp';

const coffee: PendingAction = {
  type: 'ADD_TRANSACTION',
  summary: 'Add expense of $4.35 “Coffee” in Groceries on 2026-12-13',
  input: { categoryId: 1, amountCents: 435, date: '2026-12-13', description: 'Coffee' },
};

function reply(body: Partial<ChatReply>) {
  return {
    status: 200,
    body: { reply: 'OK', pendingAction: null, remainingToday: 19, ...body },
  };
}

// Any logged-in page has the Assistant button; Categories needs the fewest API calls.
async function openAssistant() {
  const user = userEvent.setup();
  renderApp('/categories');
  await user.click(await screen.findByRole('button', { name: 'Assistant' }));
  return user;
}

describe('assistant panel', () => {
  it('sends a message and shows the reply and the messages left today', async () => {
    const fetchMock = mockApi({
      ...loggedInHandlers,
      'POST /api/chat': reply({ reply: 'You spent $412.30 this month.', remainingToday: 18 }),
    });
    const user = await openAssistant();

    await user.type(screen.getByLabelText('Message the assistant'), 'How much did I spend?');
    await user.click(screen.getByRole('button', { name: 'Send message' }));

    const log = screen.getByRole('log', { name: 'Conversation' });
    expect(await within(log).findByText('You spent $412.30 this month.')).toBeInTheDocument();
    expect(within(log).getByText('How much did I spend?')).toBeInTheDocument();
    expect(screen.getByText('18 messages left today')).toBeInTheDocument();
    expect(sentBody(fetchMock, 'POST', '/api/chat')).toEqual({
      messages: [{ role: 'user', text: 'How much did I spend?' }],
    });
  });

  it('sends the earlier conversation with each new message', async () => {
    let call = 0;
    const sent: unknown[] = [];
    mockApi({
      ...loggedInHandlers,
      'POST /api/chat': (body) => {
        sent.push(body);
        call += 1;
        return reply({ reply: `Answer ${call}` });
      },
    });
    const user = await openAssistant();

    await user.click(screen.getByRole('button', { name: 'Am I over budget anywhere?' }));
    await screen.findByText('Answer 1');
    await user.type(screen.getByLabelText('Message the assistant'), 'And last month?{Enter}');
    await screen.findByText('Answer 2');

    expect(sent[1]).toEqual({
      messages: [
        { role: 'user', text: 'Am I over budget anywhere?' },
        { role: 'assistant', text: 'Answer 1' },
        { role: 'user', text: 'And last month?' },
      ],
    });
  });

  it('saves a proposed change only after Confirm', async () => {
    const fetchMock = mockApi({
      ...loggedInHandlers,
      'POST /api/chat': reply({ reply: 'Ready to add. Please confirm.', pendingAction: coffee }),
      'POST /api/chat/confirm': { status: 201, body: { transaction: { id: 9 } } },
    });
    const user = await openAssistant();

    await user.type(screen.getByLabelText('Message the assistant'), 'Add a coffee{Enter}');
    expect(await screen.findByText(coffee.summary)).toBeInTheDocument();
    expect(sentBody(fetchMock, 'POST', '/api/chat/confirm')).toBeUndefined();

    await user.click(screen.getByRole('button', { name: 'Confirm' }));

    expect(await screen.findByText('Saved')).toBeInTheDocument();
    expect(sentBody(fetchMock, 'POST', '/api/chat/confirm')).toEqual({
      type: 'ADD_TRANSACTION',
      input: coffee.input,
    });
    expect(screen.queryByRole('button', { name: 'Confirm' })).not.toBeInTheDocument();
  });

  it('Cancel drops the change without calling the API', async () => {
    const fetchMock = mockApi({
      ...loggedInHandlers,
      'POST /api/chat': reply({ pendingAction: coffee }),
    });
    const user = await openAssistant();

    await user.type(screen.getByLabelText('Message the assistant'), 'Add a coffee{Enter}');
    await user.click(await screen.findByRole('button', { name: 'Cancel' }));

    expect(screen.getByText('Cancelled')).toBeInTheDocument();
    expect(sentBody(fetchMock, 'POST', '/api/chat/confirm')).toBeUndefined();
  });

  it('shows a failed confirm on the card and lets the user try again', async () => {
    mockApi({
      ...loggedInHandlers,
      'POST /api/chat': reply({ pendingAction: coffee }),
      'POST /api/chat/confirm': {
        status: 400,
        body: { error: { code: 'VALIDATION_ERROR', message: 'Category not found' } },
      },
    });
    const user = await openAssistant();

    await user.type(screen.getByLabelText('Message the assistant'), 'Add a coffee{Enter}');
    await user.click(await screen.findByRole('button', { name: 'Confirm' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Category not found');
    expect(screen.getByRole('button', { name: 'Confirm' })).toBeEnabled();
  });

  // jsdom has no layout, so the panel's box is 0×0 at the top-left corner:
  // a click at (500, 300) on the <dialog> counts as a click on the backdrop.
  it('closes when the user clicks the backdrop beside the panel', async () => {
    mockApi(loggedInHandlers);
    await openAssistant();
    const panel = screen.getByRole('dialog', { name: 'Assistant' });
    expect(panel).toHaveProperty('open', true);

    fireEvent.click(panel, { clientX: 500, clientY: 300 });

    expect(panel).toHaveProperty('open', false);
  });

  it('stays open when the user clicks inside the panel', async () => {
    mockApi(loggedInHandlers);
    const user = await openAssistant();
    const panel = screen.getByRole('dialog', { name: 'Assistant' });

    await user.click(screen.getByRole('log', { name: 'Conversation' }));

    expect(panel).toHaveProperty('open', true);
  });

  it('still closes with the close button', async () => {
    mockApi(loggedInHandlers);
    const user = await openAssistant();
    const panel = screen.getByRole('dialog', { name: 'Assistant' });

    await user.click(screen.getByRole('button', { name: 'Close assistant' }));

    expect(panel).toHaveProperty('open', false);
  });

  it('shows the daily limit message and puts the text back in the box', async () => {
    mockApi({
      ...loggedInHandlers,
      'POST /api/chat': {
        status: 429,
        body: {
          error: {
            code: 'DAILY_LIMIT_REACHED',
            message: 'You’ve used all 20 assistant messages for today. Try again tomorrow.',
          },
        },
      },
    });
    const user = await openAssistant();

    await user.type(screen.getByLabelText('Message the assistant'), 'One more{Enter}');

    expect(await screen.findByRole('alert')).toHaveTextContent('Try again tomorrow.');
    expect(screen.getByLabelText('Message the assistant')).toHaveValue('One more');
    expect(
      within(screen.getByRole('log', { name: 'Conversation' })).queryByText('One more'),
    ).not.toBeInTheDocument();
  });
});
