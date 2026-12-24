import "server-only";
import type { Session } from "@/server/db";
import {
  book,
  type Details,
  type Submission,
} from "@/products/storybook/product";

export async function create(
  tx: Session,
  hash: string,
  key: string,
  answers: Omit<Submission, "labels" | "requestKey">,
) {
  return (
    await tx.query<{ id: string; delete_after: Date }>(
      `insert into creations(owner_key_hash,product_id,product_version,stage,answers,request_key,consent_version,consented_at,delete_after,sample)
     select $1,id,'v1',stage,$2,$3,$4,now(),now()+interval '59 minutes',true from products where id=$5
     on conflict(request_key) do nothing returning id,delete_after`,
      [hash, answers, key, book.consent, book.id],
    )
  ).rows[0];
}
export async function attach(
  tx: Session,
  id: string,
  path: string,
  label: string,
) {
  await tx.query(
    `insert into files(creation_id,access,path,mime,consent_version,delete_after,description)
  select id,'owner',$2,'image/jpeg',consent_version,delete_after,$3 from creations where id=$1`,
    [id, path, label],
  );
}
export async function photos(tx: Session, id: string) {
  return (
    await tx.query<{ path: string; description: string }>(
      `select path,description from files where creation_id=$1 and delete_after>now() and consent_version=$2`,
      [id, book.consent],
    )
  ).rows;
}

type RecordRow = {
  id: string;
  answers: Details;
  delete_after: Date;
  status: string;
  photos: number;
  amount_krw: number;
  viewed: boolean;
};
export async function current(
  tx: Session,
  hash: string,
  id?: string,
  key?: string,
) {
  return (
    await tx.query<RecordRow>(
      `select c.id,c.answers,c.delete_after,o.status,o.amount_krw,c.first_viewed_at is not null as viewed,
      (select count(*)::int from files where creation_id=c.id and delete_after>now()) photos
     from creations c join orders o on o.creation_id=c.id
     where c.product_id=$1 and c.owner_key_hash=$2 and c.purged_at is null and c.delete_after>now()
       and ($3::uuid is null or c.id=$3) and ($4::uuid is null or c.request_key=$4)
       and (o.status='pending' or $3 is not null or $4 is not null)
     order by c.created_at desc limit 1 for update of c`,
      [book.id, hash, id ?? null, key ?? null],
    )
  ).rows[0];
}
export async function viewed(tx: Session, id: string) {
  await tx.query("update creations set first_viewed_at=now() where id=$1", [
    id,
  ]);
}
export async function purge(tx: Session, id: string) {
  await tx.query("select purge_creation($1)", [id]);
}

export async function queue(tx: Session) {
  return (
    await tx.query<{
      id: string;
      email: string;
      paid_at: Date;
      verified_at: Date | null;
      delivered_at: Date | null;
      answers: Details | null;
    }>(
      `select c.id,o.email,o.paid_at,c.verified_at,o.delivered_at,
  case when c.verified_at is not null then c.answers end answers
  from creations c join orders o on c.id=o.creation_id
  where c.product_id=$1 and c.delete_after>now() and c.purged_at is null and o.status='paid' order by o.paid_at desc`,
      [book.id],
    )
  ).rows;
}
export async function paid(tx: Session, id: string) {
  return (
    await tx.query<{ verified_at: Date | null; delivered_at: Date | null }>(
      `
    select c.verified_at,o.delivered_at from creations c join orders o on c.id=o.creation_id
    where c.id=$1 and c.product_id=$2 and c.delete_after>now() and c.purged_at is null and o.status='paid' for update of c,o`,
      [id, book.id],
    )
  ).rows[0];
}
export async function verify(tx: Session, id: string) {
  await tx.query(
    "update creations set verification='guardian-sms',verified_at=now() where id=$1 and verified_at is null",
    [id],
  );
}
export async function deliver(tx: Session, id: string) {
  await tx.query(
    "update orders set delivered_at=now(), mail_status='sent' where creation_id=$1 and status='paid'",
    [id],
  );
  await tx.query(
    "update files set delete_after=now()+interval '7 days' where creation_id=$1",
    [id],
  );
}
