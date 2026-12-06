import { NavLink, Outlet, useNavigate } from 'react-router';
import { useCurrentUser, useLogout } from '../features/auth/useAuth';
import { useGenerateDueTransactions } from '../features/recurring/useGenerateDueTransactions';
import { Button } from './Button';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard' },
  { to: '/transactions', label: 'Transactions' },
  { to: '/budgets', label: 'Budgets' },
  { to: '/recurring', label: 'Recurring' },
  { to: '/categories', label: 'Categories' },
];

// The frame around every logged-in page: navigation plus the current page (<Outlet />).
// On large screens the navigation is a sidebar; on small screens, a bar across the top.
export function AppLayout() {
  const { data: user } = useCurrentUser();
  const logoutMutation = useLogout();
  const navigate = useNavigate();

  useGenerateDueTransactions();

  function handleLogout() {
    logoutMutation.mutate(undefined, {
      onSuccess: () => navigate('/login', { replace: true }),
    });
  }

  return (
    <div className="min-h-svh lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
      <header className="border-b border-rule bg-surface lg:sticky lg:top-0 lg:flex lg:h-svh lg:flex-col lg:border-r lg:border-b-0">
        <div className="flex items-center justify-between px-4 py-4 lg:px-6 lg:py-6">
          <p className="text-lg font-bold tracking-tight">Finance Tracker</p>
          <Button variant="quiet" onClick={handleLogout} className="lg:hidden">
            Log out
          </Button>
        </div>

        <nav aria-label="Main" className="overflow-x-auto px-2 pb-2 lg:flex-1 lg:px-3 lg:pb-0">
          <ul className="flex gap-1 lg:flex-col">
            {NAV_ITEMS.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  // `end` stops "/" from also counting as active on every other page.
                  end={item.to === '/'}
                  className={({ isActive }) =>
                    `block rounded-md px-3 py-2 text-sm font-medium whitespace-nowrap transition-colors ${
                      isActive
                        ? 'bg-mint text-spruce-dark'
                        : 'text-ink-muted hover:bg-paper hover:text-ink'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <div className="hidden border-t border-rule px-6 py-5 lg:block">
          <p className="truncate text-sm font-semibold">{user?.name}</p>
          <p className="truncate text-sm text-ink-muted">{user?.email}</p>
          <Button
            variant="quiet"
            onClick={handleLogout}
            isLoading={logoutMutation.isPending}
            loadingText="Logging out…"
            className="mt-3 -ml-4"
          >
            Log out
          </Button>
        </div>
      </header>

      <main className="px-4 py-8 sm:px-8 lg:px-12 lg:py-12">
        <Outlet />
      </main>
    </div>
  );
}
