import "server-only";
import { products } from "@/products/registry";

// Generate from registered content, never infer a sale from path depth alone.
const allowed = new Set(["/", "/product"]);
for (const product of products) {
  const base = "/product/" + product.slug;
  for (const landing of Object.keys(product.landings)) {
    if (landing === "start") continue;
    allowed.add(landing === "main" ? base : base + "/" + landing);
  }
}

export function measurable(path: string) {
  return allowed.has(path);
}
