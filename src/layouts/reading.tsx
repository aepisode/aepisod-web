import type { Portrait, Block } from "@/products/types";
import { Card } from "@/blocks/common";

export function Reading({
  portrait,
  free,
  full,
}: {
  portrait: Portrait;
  free: Block[];
  full: Block[];
}) {
  return (
    <>
      <Card portrait={portrait} title={free[0].title} />
      <p className="mt-8 text-reading">{free[0].body}</p>
      {[...free.slice(1), ...full].map((b) => (
        <section className="mt-12" key={b.title}>
          {b.type === "card" ? (
            <>
              <h2 className="mb-4 text-heading">{b.title}</h2>
              <Card portrait={portrait} title={b.body} />
            </>
          ) : (
            <>
              <h2 className="text-heading">{b.title}</h2>
              <p className="mt-2 text-reading">{b.body}</p>
            </>
          )}
        </section>
      ))}
    </>
  );
}
