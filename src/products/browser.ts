// One chunk per product. The choice of chunk depends only on the public URL.
const catalog = {
  why: () => import("./why/product"),
  talent: () => import("./talent/product"),
  together: () => import("./together/product"),
};
export async function loadProduct(id: string) {
  return (await catalog[id as keyof typeof catalog]()).product;
}
export { shared } from "./sales.json";
