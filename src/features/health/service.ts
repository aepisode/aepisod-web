import "server-only";
import { transaction } from "@/server/db";
import { ping } from "./repository";

export async function databaseReady() {
  if (!process.env.AEPISOD_DATABASE_URL || process.env.AEPISOD_E2E === "1")
    return false;
  return transaction(ping).catch(() => false);
}
