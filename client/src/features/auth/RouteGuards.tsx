// Route guards: layout routes that decide whether their child pages may render.
//
// These only control what the browser shows. The real protection is on the server:
// every /api route checks the login cookie, so skipping these in the browser still
// gets nothing but 401s.
import { Navigate, Outlet, useLocation } from 'react-router';
import { Button } from '../../components/Button';
import { FullPageStatus } from '../../components/FullPageStatus';
import { useCurrentUser } from './useAuth';

// For pages that need a logged-in user. Anyone else goes to /login, which sends them
// back here afterwards.
export function RequireAuth() {
  const { data: user, isPending, isError, refetch } = useCurrentUser();
  const location = useLocation();

  if (isPending) {
    return <FullPageStatus>Loading…</FullPageStatus>;
  }
  if (isError) {
    return (
      <FullPageStatus>
        <p className="mb-4">Couldn’t reach the server.</p>
        <Button onClick={() => void refetch()}>Try again</Button>
      </FullPageStatus>
    );
  }
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  return <Outlet />;
}

// For login and register: a user who is logged in goes straight to the app.
//
// This is also what moves the user on after logging in or registering: those put the
// user in the ['auth', 'me'] cache, this guard re-renders and redirects. Keeping it in
// one place avoids two redirects racing each other.
export function RedirectIfLoggedIn() {
  const { data: user, isPending } = useCurrentUser();
  const location = useLocation();

  if (isPending) {
    return <FullPageStatus>Loading…</FullPageStatus>;
  }
  if (user) {
    // Back to the page RequireAuth sent them away from, or the dashboard.
    const from = (location.state as { from?: string } | null)?.from ?? '/';
    return <Navigate to={from} replace />;
  }
  return <Outlet />;
}
