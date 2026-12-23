import "server-only";
import type { Product, Block } from "@/products/types";

export type TextEngine = (
  product: Product,
  answers: Record<string, string>,
  access: "free" | "paid",
) => Promise<Block[]>;
export const localText: TextEngine = async (product, answers, access) => {
  const blocks = await product.generate(answers, access);
  if (!blocks.length || blocks.some((b) => !b.body.trim() || !b.title.trim()))
    throw Error("Empty result");
  return blocks;
};
