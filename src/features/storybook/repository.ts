import "server-only";
import type { Session } from "@/server/db";
import {
  book,
  grobleIds,
  type Details,
  type Season,
  type Submission,
} from "@/products/storybook/product";

export async function create(
  tx: Session,
  hash: string,
  key: string,
  source: Record<string, string>,
  sample: boolean,
  answers: Omit<Submission, "labels" | "requestKey"> & { photoCount: number },
) {
  return (
    await tx.query<{ id: string; delete_after: Date }>(
      `insert into creations(owner_key_hash,product_id,product_version,stage,answers,request_key,consent_version,consented_at,delete_after,sample,landing,source)
     select $1,id,'v3',stage,$2,$3,$4,now(),now()+interval '58 minutes',$8,$6,$7 from products where id=$5
     on conflict(request_key) do nothing returning id,delete_after`,
      [
        hash,
        answers,
        key,
        book.consent,
        book.id,
        answers.season,
        source,
        sample,
      ],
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
  answers: Details & { photoCount: number };
  smsSent: boolean;
  smsFailed: boolean;
  source: Record<string, string>;
  order_id: string;
  delete_after: Date;
  status: string;
  photos: number;
  amount_krw: number;
  viewed: boolean;
  opened: boolean;
};
export async function current(
  tx: Session,
  hash: string,
  season: Season,
  id?: string,
  key?: string,
) {
  return (
    await tx.query<RecordRow>(
      `select c.id,c.answers,c.source,o.id order_id,c.delete_after,o.status,o.amount_krw,c.first_viewed_at is not null as viewed,o.checkout_at is not null as opened,
      (c.verified_at is not null and c.verification in ('mock-sms','manual-sms') and c.consent_sms->-1->>'result'='sent') as "smsSent",
      coalesce(c.consent_sms->-1->>'result'='failed',false) as "smsFailed",
      (select count(*)::int from files where creation_id=c.id and delete_after>now()) photos
     from creations c join orders o on o.creation_id=c.id
     where c.product_id=$1 and c.owner_key_hash=$2 and c.purged_at is null and c.delete_after>now()
       and c.landing=$5 and o.landing=$5 and c.consent_version=$6 and c.answers->>'season'=$5
       and ($3::uuid is null or c.id=$3) and ($4::uuid is null or c.request_key=$4)
       and (o.status='pending' or $3 is not null or $4 is not null)
     order by c.created_at desc limit 1 for update of c`,
      [book.id, hash, id ?? null, key ?? null, season, book.consent],
    )
  ).rows[0];
}
export async function viewed(tx: Session, id: string) {
  await tx.query("update creations set first_viewed_at=now() where id=$1", [
    id,
  ]);
}
export async function purge(tx: Session, id: string) {
  await tx.query("select erase_storybook($1)", [id]);
}

export async function queue(tx: Session, sample: boolean) {
  return (
    await tx.query<{
      id: string;
      orderId: string;
      email: string;
      phone: string;
      season: Season;
      paid_at: Date | null;
      consented_at: Date;
      verified_at: Date | null;
      delivered_at: Date | null;
      answers: Omit<Details, "phone"> | null;
    }>(
      `select c.id,o.id as "orderId",o.email,c.answers->>'phone' phone,c.landing as season,o.paid_at,c.consented_at,c.verified_at,o.delivered_at,
 case when c.verified_at is not null and o.status='paid' then c.answers-'phone' end answers
 from creations c join orders o on o.creation_id=c.id
 where c.product_id=$1 and c.product_version='v3' and c.sample=$2 and c.delete_after>now() and c.purged_at is null
 and o.status in ('pending','paid') order by c.verified_at nulls first,c.consented_at desc`,
      [book.id, sample],
    )
  ).rows;
}
export async function totals(tx: Session) {
  return (
    await tx.query<{
      day: string;
      landing: Season;
      source: Record<string, string>;
      counts: Record<string, number>;
    }>(
      `select day::text,landing,source,jsonb_object_agg(stage,total) counts from funnel where product_id=$1 and landing in ('christmas','newyear') group by day,landing,source order by day desc,landing`,
      [book.id],
    )
  ).rows;
}
export async function pendingNotice(tx: Session, id: string, sample: boolean) {
  return (
    (
      await tx.query(
        `select c.id from creations c join orders o on o.creation_id=c.id where c.id=$1 and c.product_id=$2
 and c.sample=$3 and c.product_version='v3' and c.delete_after>now() and c.purged_at is null and c.verified_at is null and o.status in ('pending','paid') for update of c,o`,
        [id, book.id, sample],
      )
    ).rows.length > 0
  );
}
export async function saveCiphertext(tx: Session, path: string, data: Buffer) {
  await tx.query(
    "insert into storybook_photos(path,ciphertext) values ($1,$2)",
    [path, data],
  );
}
export async function ciphertext(tx: Session, path: string) {
  return (
    await tx.query<{ ciphertext: Buffer }>(
      "select ciphertext from storybook_photos where path=$1",
      [path],
    )
  ).rows[0]?.ciphertext;
}
export async function stored(tx: Session, id: string) {
  return (
    await tx.query<{ n: number }>(
      "select count(*)::int n from files join storybook_photos using(path) where creation_id=$1 and delete_after>now()",
      [id],
    )
  ).rows[0].n;
}
export async function orderSeason(tx: Session, id: string, hash: string) {
  return (
    await tx.query<{ landing: Season }>(
      "select landing from creations where id=$1 and product_id=$2 and owner_key_hash=$3 and purged_at is null and delete_after>now()",
      [id, book.id, hash],
    )
  ).rows[0]?.landing;
}
export async function paid(tx: Session, id: string) {
  return (
    await tx.query<{ verified_at: Date; delivered_at: Date | null }>(
      `
    select c.verified_at,o.delivered_at from creations c join orders o on c.id=o.creation_id
    where c.id=$1 and c.product_id=$2 and c.delete_after>now() and c.purged_at is null and o.status='paid' and c.verification in ('mock-sms','manual-sms')
    and c.consent_sms->-1->>'result'='sent' and c.consented_at is not null
    and (c.answers->>'recipient' is null or c.answers @> '{"overseas":true}')
    and c.answers @> '{"terms":true}'
    and c.answers @> '{"guardian":true,"collection":true,"familyPermission":true}' for update of c,o`,
      [id, book.id],
    )
  ).rows[0];
}
export async function logSms(
  tx: Session,
  id: string,
  result: "sent" | "failed" | "pending",
  method: "manual-sms" | "mock-sms" = "manual-sms",
) {
  await tx.query(
    `update creations set
    consent_sms=consent_sms||jsonb_build_array(jsonb_build_object('result',$2::text,'method',$3::text,'at',clock_timestamp())),
    verification=case when $2='sent' then $3::text end,
    verified_at=case when $2='sent' then clock_timestamp() end
    where id=$1 and verified_at is null`,
    [id, result, method],
  );
}
export async function deliver(tx: Session, id: string) {
  await tx.query(
    "update orders set delivered_at=now(), mail_status='sent' where creation_id=$1 and status='paid'",
    [id],
  );
  // Leave two minutes for the scheduled cleanup.
  await tx.query(
    "update files set delete_after=now()+interval '7 days'-interval '2 minutes' where creation_id=$1",
    [id],
  );
}

// The worker never gets arbitrary DB access or an owner's session. Recheck the
// order under lock for each download and delivery, including retries.
export async function productionQueue(
  tx: Session,
  local: boolean,
  orderId?: string,
) {
  return (
    await tx.query<{
      id: string;
      creationId: string;
      paidAt: Date;
      deliveredAt: Date | null;
      email: string;
      answers: Omit<Details, "phone" | "email"> & { photoCount: number };
    }>(
      `select o.id,c.id as "creationId",o.paid_at as "paidAt",o.delivered_at as "deliveredAt",o.email,
 c.answers - 'phone' - 'email' as answers
 from orders o join creations c on c.id=o.creation_id
 where o.product_id=$1 and c.product_id=$1 and c.product_version='v3' and c.sample=$2
 and c.consent_version=$3 and c.consented_at is not null and c.verified_at is not null
 and c.verification='manual-sms' and c.consent_sms->-1->>'result'='sent'
 and c.answers @> '{"guardian":true,"collection":true,"familyPermission":true,"terms":true}'
 and (c.answers->>'recipient' is null or c.answers @> '{"overseas":true}')
 and c.delete_after>now() and c.purged_at is null and o.status='paid' and o.paid_at is not null
 and o.groble_product_id=any($5::text[]) and o.amount_krw=$6 and o.groble_payment_id is not null
 and o.refunded_krw=0 and not o.refund_due
 and not exists(select 1 from payment_events e where e.type='cancel' and e.payload->>'paymentId'=o.groble_payment_id)
 and (($4::uuid is null and o.delivered_at is null) or o.id=$4)
 order by o.paid_at,o.id for update of c,o`,
      [book.id, local, book.consent, orderId ?? null, grobleIds, book.price],
    )
  ).rows;
}
