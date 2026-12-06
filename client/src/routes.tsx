// Every page and who may see it. Exported on its own so tests can render the same
// routes in a memory router.
//
// "Layout routes" (no path, just an element) wrap their children: RequireAuth and
// RedirectIfLoggedIn decide whether the children render, and AppLayout draws the
// navigation around them.
import type { RouteObject } from 'react-router';
import { AppLayout } from './components/AppLayout';
import { LoginPage } from './features/auth/LoginPage';
import { RegisterPage } from './features/auth/RegisterPage';
import { RedirectIfLoggedIn, RequireAuth } from './features/auth/RouteGuards';
import { DashboardPage } from './pages/DashboardPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { PlaceholderPage } from './pages/PlaceholderPage';

export const routes: RouteObject[] = [
  {
    element: <RedirectIfLoggedIn />,
    children: [
      { path: '/login', element: <LoginPage /> },
      { path: '/register', element: <RegisterPage /> },
    ],
  },
  {
    element: <RequireAuth />,
    children: [
      {
        element: <AppLayout />,
        children: [
          { path: '/', element: <DashboardPage /> },
          {
            path: '/transactions',
            element: (
              <PlaceholderPage
                title="Transactions"
                description="Every expense and income entry, with filters and search."
              />
            ),
          },
          {
            path: '/budgets',
            element: (
              <PlaceholderPage
                title="Budgets"
                description="Monthly limits per category, and how much of each you have used."
              />
            ),
          },
          {
            path: '/recurring',
            element: (
              <PlaceholderPage
                title="Recurring"
                description="Rent, subscriptions and salary that repeat on a schedule."
              />
            ),
          },
          {
            path: '/categories',
            element: (
              <PlaceholderPage
                title="Categories"
                description="The groups your transactions are sorted into."
              />
            ),
          },
        ],
      },
    ],
  },
  { path: '*', element: <NotFoundPage /> },
];
