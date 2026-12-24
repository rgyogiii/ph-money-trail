import { INDEPENDENCE_NOTICE } from "@ph-money-trail/pipeline/model";

/** The application. The screens arrive in a later step; this shell shows the name and the independence notice. */
export function App() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-16">
      <h1 className="text-3xl font-semibold">PH Money Trail</h1>
      <p className="mt-4 text-muted">{INDEPENDENCE_NOTICE}</p>
    </main>
  );
}
