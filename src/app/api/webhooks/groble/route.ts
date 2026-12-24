import { after } from "next/server";
import { runPending } from "@/features/results/service";
import { receiveGroble } from "@/features/orders/service";
export async function POST(request: Request) {
  return receiveGroble(request, after, runPending);
}
