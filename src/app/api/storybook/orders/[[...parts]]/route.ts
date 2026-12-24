import { workerRequest } from "@/features/storybook/service";
async function handle(
  request: Request,
  context: RouteContext<"/api/storybook/orders/[[...parts]]">,
) {
  return workerRequest(request, (await context.params).parts ?? []);
}
export { handle as GET, handle as POST };
