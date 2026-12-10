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
import { BudgetsPage } from './features/budgets/BudgetsPage';
import { CategoriesPage } from './features/categories/CategoriesPage';
import { DashboardPage } from './features/dashboard/DashboardPage';
import { RecurringPage } from './features/recurring/RecurringPage';
import { TransactionsPage } from './features/transactions/TransactionsPage';
import { NotFoundPage } from './pages/NotFoundPage';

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
          { path: '/transactions', element: <TransactionsPage /> },
          { path: '/budgets', element: <BudgetsPage /> },
          { path: '/recurring', element: <RecurringPage /> },
          { path: '/categories', element: <CategoriesPage /> },
        ],
      },
    ],
  },
  { path: '*', element: <NotFoundPage /> },
];
