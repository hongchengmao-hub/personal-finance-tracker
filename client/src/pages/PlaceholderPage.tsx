import { Card } from '../components/Card';

// Stands in for a page that is built in a later milestone (M12–M13).
export function PlaceholderPage({ title, description }: { title: string; description: string }) {
  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
      <Card className="mt-6 max-w-2xl">
        <p className="text-ink-muted">{description}</p>
      </Card>
    </>
  );
}
