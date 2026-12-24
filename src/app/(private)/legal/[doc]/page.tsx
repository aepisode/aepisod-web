import { storyContext } from "@/features/storybook/service";
import { LegalStory } from "../../product/storybook/disclosure";
import { notFound } from "next/navigation";
import { productsOpen } from "@/server/release";
import { documents } from "@/server/editorial";
export default async function Legal({ params }: PageProps<"/legal/[doc]">) {
  const { doc } = await params;
  if (doc === "storybook-privacy" || doc === "storybook-terms") {
    const context = await storyContext();
    if (!context?.seller) notFound();
    return (
      <LegalStory
        s={context.seller}
        privacy={doc === "storybook-privacy"}
        pixel={!!context.display.pixel}
      />
    );
  }
  if (!productsOpen || !Object.hasOwn(documents, doc)) notFound();
  const source = documents[doc as keyof typeof documents];
  return (
    <main className="page space-y-5">
      {source
        .replace(/<!--[\s\S]*?-->/g, "")
        .split(/\n\n+/)
        .map((s, i) => {
          const text = s.trim();
          if (text.startsWith("# "))
            return (
              <h1 key={i} className="title">
                {text.slice(2)}
              </h1>
            );
          if (text.startsWith("## "))
            return (
              <h2 key={i} className="mt-12 text-heading">
                {text.slice(3)}
              </h2>
            );
          if (text.startsWith("|")) {
            const [labels, , ...rows] = text
              .split("\n")
              .map((row) => row.split("|").slice(1, -1));
            return (
              <div key={i}>
                {rows.map((r, j) => (
                  <dl key={j} className="space-y-3 border-y border-line py-4">
                    {r.map((v, k) => (
                      <div key={k}>
                        <dt className="text-label text-ink-sub">{labels[k]}</dt>
                        <dd>{v}</dd>
                      </div>
                    ))}
                  </dl>
                ))}
              </div>
            );
          }
          return (
            <p className="whitespace-pre-line" key={i}>
              {text}
            </p>
          );
        })}
    </main>
  );
}
