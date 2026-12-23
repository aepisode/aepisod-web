import { productsOpen } from "@/server/release";
import { notFound } from "next/navigation";
import Find from "./form";
export default function Page() {
  if (!productsOpen) notFound();
  return <Find />;
}
