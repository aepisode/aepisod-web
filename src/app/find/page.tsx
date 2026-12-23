import { notFound } from "next/navigation";
import Find from "./form";
export default function Page() {
  if (process.env.NODE_ENV === "production") notFound();
  return <Find />;
}
