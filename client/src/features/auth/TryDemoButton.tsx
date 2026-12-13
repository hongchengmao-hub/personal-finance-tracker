import { Button } from '../../components/Button';
import { FormAlert } from '../../components/FormAlert';
import { useStartDemo } from './useAuth';

// Lets a visitor (say, a recruiter) look around without signing up. Shown under the
// login and register forms. On success the user is in the cache, so the route guard
// moves them on to the dashboard, just like after logging in.
export function TryDemoButton() {
  const demoMutation = useStartDemo();

  return (
    <div className="mt-8 border-t border-rule pt-6">
      <p className="text-sm text-ink-muted">
        Just looking? Explore a year of sample data, no account needed.
      </p>
      <div className="mt-3 space-y-3">
        <FormAlert message={demoMutation.error?.message} />
        <Button
          type="button"
          variant="secondary"
          onClick={() => demoMutation.mutate()}
          isLoading={demoMutation.isPending}
          loadingText="Preparing the demo…"
          className="w-full"
        >
          Try the demo
        </Button>
      </div>
    </div>
  );
}
