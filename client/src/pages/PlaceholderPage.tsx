// Stands in for a page that is built in a later milestone (M12–M13).
export function PlaceholderPage({ title, description }: { title: string; description: string }) {
  return (
    <section className="max-w-2xl">
      <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
      <p className="mt-3 text-ink-muted">{description}</p>
    </section>
  );
}
