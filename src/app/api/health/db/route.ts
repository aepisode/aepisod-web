import { timingSafeEqual } from "node:crypto";
import { databaseReady } from "@/features/health/service";

// Old deployments retain their environment variables. Expire their keys too.
function authorized(request: Request) {
  const token = process.env.AEPISOD_HEALTH_TOKEN;
  if (
    process.env.NODE_ENV !== "production" ||
    !token ||
    !/^\d{10}\.[a-f0-9]{64}$/.test(token)
  )
    return false;
  const age = Date.now() / 1000 - Number(token.slice(0, 10));
  if (age < 0 || age >= 3600) return false;

  const supplied = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from("Bearer " + token);
  return (
    supplied.length === expected.length && timingSafeEqual(supplied, expected)
  );
}

export async function POST(request: Request) {
  if (!authorized(request)) return new Response(null, { status: 404 });
  return new Response(null, { status: (await databaseReady()) ? 204 : 503 });
}
