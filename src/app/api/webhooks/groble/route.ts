import { receiveGroble } from "@/features/orders/service";
import { FlowError } from "@/server/errors";

export async function POST(request: Request) {
  try {
    await receiveGroble(request);
    return new Response(null, { status: 204 });
  } catch (error) {
    return new Response(null, {
      status: error instanceof FlowError ? error.status : 500,
    });
  }
}
