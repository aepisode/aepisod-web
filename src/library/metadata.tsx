import type { Metadata } from "next";
import { publicOrigin as origin } from "@/server/release";
import {
  collections,
  entries,
  articlePath,
  collectionDate,
  collectionPublished,
  modified,
  type Section,
  type Article,
} from "./catalog";

const brand = "애피소드";
const org = { "@id": origin + "/#org" };
const website = { "@id": origin + "/#website" };
function identity(section: Section, article?: Article) {
  const entry = article ?? collections[section];
  const image =
    section === "print"
      ? "/library/print/" + (article?.slug ?? "sticker-chart") + "-1.jpg"
      : "/library/eul.jpg";
  return {
    title: entry.title + " | " + brand,
    description: entry.description,
    image: {
      url: origin + image,
      ...(section === "print"
        ? { width: 1190, height: 1684 }
        : { width: 320, height: 320 }),
    },
    url: origin + (article ? articlePath(article) : "/" + section),
  };
}
export function metadataFor(section: Section, article?: Article): Metadata {
  const { title, description, image, url } = identity(section, article);
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      siteName: brand,
      title,
      description,
      url,
      locale: "ko_KR",
      images: [image],
      ...(article
        ? {
            type: "article",
            publishedTime: article.published,
            modifiedTime: modified(article),
          }
        : { type: "website" }),
    },
  };
}

export function Graph({
  section,
  article,
}: {
  section: Section;
  article?: Article;
}) {
  const { url, description, image } = identity(section, article);
  const collection = collections[section];
  const crumbs = [{ name: collection.label, item: origin + "/" + section }];
  if (article) crumbs.push({ name: article.h1, item: url });
  const listId = url + "#list";
  const graph = [
    { "@type": "Organization", ...org, name: brand, url: origin },
    {
      "@type": "WebSite",
      ...website,
      name: brand,
      url: origin,
      publisher: org,
      inLanguage: "ko",
    },
    {
      "@type": "BreadcrumbList",
      "@id": url + "#breadcrumbs",
      itemListElement: crumbs.map((crumb, i) => ({
        "@type": "ListItem",
        position: i + 1,
        ...crumb,
      })),
    },
    ...(article
      ? [
          {
            "@type": "Article",
            "@id": url + "#article",
            url,
            headline: article.h1,
            description,
            image: { "@type": "ImageObject", ...image },
            mainEntityOfPage: url,
            isPartOf: website,
            author: org,
            publisher: org,
            inLanguage: "ko",
            datePublished: article.published,
            dateModified: modified(article),
            citation: article.sources.map((source) => source.url),
          },
          {
            "@type": "FAQPage",
            "@id": url + "#faq",
            inLanguage: "ko",
            mainEntity: article.faq.map(({ q, a }) => ({
              "@type": "Question",
              name: q,
              acceptedAnswer: { "@type": "Answer", text: a },
            })),
          },
        ]
      : [
          {
            "@type": "CollectionPage",
            "@id": url,
            url,
            name: collection.h1,
            description,
            image: { "@type": "ImageObject", ...image },
            isPartOf: website,
            inLanguage: "ko",
            author: org,
            datePublished: collectionPublished,
            dateModified: collectionDate(section),
            mainEntity: { "@id": listId },
          },
          {
            "@type": "ItemList",
            "@id": listId,
            itemListElement: entries(section).map((a, i) => ({
              "@type": "ListItem",
              position: i + 1,
              name: a.h1,
              url: origin + articlePath(a),
            })),
          },
        ]),
  ];
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify({
          "@context": "https://schema.org",
          "@graph": graph,
        }).replace(/</g, "\\u003c"),
      }}
    />
  );
}
