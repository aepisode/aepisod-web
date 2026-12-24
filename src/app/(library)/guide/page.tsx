import { Collection } from "@/library/pages";
import { metadataFor } from "@/library/metadata";
export const metadata = metadataFor("guide");
export default function Page() {
  return <Collection section="guide" />;
}
