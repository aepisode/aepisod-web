import { cookies } from "next/headers";
import { downloadPhoto } from "@/features/storybook/service";
export async function GET(request: Request) {
  const headers = {
    "Cache-Control": "private, no-store",
    "Cross-Origin-Resource-Policy": "same-origin",
  };
  try {
    const ticket = new URL(request.url).searchParams.get("ticket") ?? "";
    const bytes = await downloadPhoto(
      (await cookies()).get("ae-story-admin")?.value ?? "",
      ticket,
    );
    return new Response(new Uint8Array(bytes), {
      headers: {
        ...headers,
        "Content-Type": "image/jpeg",
        "Content-Disposition": 'attachment; filename="family.jpg"',
      },
    });
  } catch {
    return new Response(null, { status: 404, headers });
  }
}
