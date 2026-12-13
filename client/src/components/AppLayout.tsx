import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router';
import { useCurrentUser, useLogout } from '../features/auth/useAuth';
import { useGenerateDueTransactions } from '../features/recurring/useGenerateDueTransactions';
import { ChatPanel } from '../features/chat/ChatPanel';
import { useChat } from '../features/chat/useChat';
import { Button } from './Button';
import { Icon, type IconName } from './Icon';

const NAV_ITEMS: { to: string; label: string; icon: IconName }[] = [
  { to: '/', label: 'Dashboard', icon: 'dashboard' },
  { to: '/transactions', label: 'Transactions', icon: 'transactions' },
  { to: '/budgets', label: 'Budgets', icon: 'budgets' },
  { to: '/recurring', label: 'Recurring', icon: 'recurring' },
  { to: '/categories', label: 'Categories', icon: 'categories' },
];

// "Sam Lee" -> "SL", for the round badge next to the user's name.
function getInitials(name: string): string {
  let initials = '';
  for (const word of name.trim().split(/\s+/)) {
    if (word && initials.length < 2) {
      initials += word[0].toUpperCase();
    }
  }
  return initials;
}

// The frame around every logged-in page: navigation plus the current page (<Outlet />).
// On large screens the navigation is a white card down the left side; on small screens,
// a card across the top.
export function AppLayout() {
  const { data: user } = useCurrentUser();
  const logoutMutation = useLogout();
  const navigate = useNavigate();
  // The assistant conversation lives here, so it survives moving between pages
  // and is cleared when the user logs out (this layout unmounts).
  const chat = useChat();
  const [isChatOpen, setIsChatOpen] = useState(false);

  useGenerateDueTransactions();

  function handleLogout() {
    logoutMutation.mutate(undefined, {
      onSuccess: () => navigate('/login', { replace: true }),
    });
  }

  return (
    <div className="min-h-svh p-3 sm:p-4 lg:flex lg:gap-4">
      <header className="rounded-card bg-surface p-3 lg:sticky lg:top-4 lg:flex lg:h-[calc(100svh-2rem)] lg:w-60 lg:shrink-0 lg:flex-col lg:px-3.5 lg:py-5">
        <div className="flex items-center justify-between gap-3 px-2 pb-3 lg:pb-6">
          <p className="flex items-center gap-2.5 text-base font-bold tracking-tight">
            <span
              aria-hidden="true"
              className="flex size-7 items-center justify-center rounded-lg bg-spruce text-sm text-white"
            >
              $
            </span>
            Finance Tracker
          </p>
          <Button variant="quiet" onClick={handleLogout} className="lg:hidden">
            Log out
          </Button>
        </div>

        <nav aria-label="Main" className="overflow-x-auto lg:flex-1">
          <ul className="flex gap-1 lg:flex-col">
            {NAV_ITEMS.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  // `end` stops "/" from also counting as active on every other page.
                  end={item.to === '/'}
                  className={({ isActive }) =>
                    `flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium whitespace-nowrap transition-colors ${
                      isActive
                        ? 'bg-subtle text-ink'
                        : 'text-ink-muted hover:bg-subtle hover:text-ink'
                    }`
                  }
                >
                  <Icon name={item.icon} />
                  {item.label}
                </NavLink>
              </li>
            ))}
            <li>
              <button
                type="button"
                onClick={() => setIsChatOpen(true)}
                aria-haspopup="dialog"
                className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-sm font-medium whitespace-nowrap text-spruce transition-colors hover:bg-subtle"
              >
                <Icon name="assistant" />
                Assistant
              </button>
            </li>
          </ul>
        </nav>

        <div className="hidden items-center gap-3 border-t border-rule px-2 pt-4 lg:flex">
          <span
            aria-hidden="true"
            className="flex size-9 shrink-0 items-center justify-center rounded-full bg-positive-wash text-sm font-semibold text-positive-ink"
          >
            {getInitials(user?.name ?? '')}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{user?.name}</p>
            <p className="truncate text-xs text-ink-muted">{user?.email}</p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            disabled={logoutMutation.isPending}
            aria-label="Log out"
            title="Log out"
            className="flex size-11 shrink-0 items-center justify-center rounded-xl text-ink-muted transition-colors hover:bg-subtle hover:text-ink disabled:opacity-60"
          >
            <Icon name="logout" />
          </button>
        </div>
      </header>

      <main className="min-w-0 flex-1 pt-6 pb-4 lg:px-2 lg:pt-3">
        {user?.isDemo && (
          <p className="mb-6 rounded-xl bg-subtle px-4 py-3 text-sm text-ink-muted">
            You’re in the demo account with sample data. Feel free to change anything: it all resets
            the next time someone starts the demo.
          </p>
        )}
        <Outlet />
      </main>

      <ChatPanel open={isChatOpen} onClose={() => setIsChatOpen(false)} chat={chat} />
    </div>
  );
}
