import { Card } from '../components/Card';
import { useCurrentUser } from '../features/auth/useAuth';

function greetingForHour(hour: number): string {
  if (hour < 12) {
    return 'Good morning';
  }
  if (hour < 18) {
    return 'Good afternoon';
  }
  return 'Good evening';
}

// Placeholder until the dashboard charts are built (M14).
export function DashboardPage() {
  const { data: user } = useCurrentUser();
  const firstName = user?.name.split(' ')[0] ?? '';

  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">
        {greetingForHour(new Date().getHours())}, {firstName}
      </h1>
      <p className="mt-1 text-ink-muted">Here is where your money went this month.</p>
      <Card className="mt-6 max-w-2xl">
        <p className="text-ink-muted">
          Your spending by category, budgets and monthly trends will appear here.
        </p>
      </Card>
    </>
  );
}
