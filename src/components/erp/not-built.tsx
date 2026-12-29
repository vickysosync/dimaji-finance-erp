/** Shown on module pages that still have to be built. */
export function NotBuilt({ title }: { title: string }) {
  return (
    <main className="mx-auto max-w-xl px-6 py-16">
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-2 text-sm text-muted-foreground">This page has not been built yet.</p>
    </main>
  );
}
