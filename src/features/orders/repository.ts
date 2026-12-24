import "server-only";
import type { Session } from "@/server/db";
import type { Creation, Offer, Order } from "@/server/types";
import type { Answers, Product, Story, Source } from "@/products/types";
import { grobleIds } from "@/products/storybook/product";
import type { PaymentEvent, UnlinkedPayment } from "@/integrations/payment";

export async function offer(
  tx: Session,
  id: string,
): Promise<Offer | undefined> {
  return (
    await tx.query<Offer>(
      "select id,price_krw from open_offers($1) order by created_at desc,id limit 1",
      [id],
    )
  ).rows[0];
}

export async function published(tx: Session, id: string) {
  return (
    (
      await tx.query("select 1 from products where id=$1 and status<>'draft'", [
        id,
      ])
    ).rows.length > 0
  );
}

type Checkout = Order & {
  mail_status: string | null;
  refund_due: boolean;
  offer_id: string;
  email: string;
};
export async function latest(
  tx: Session,
  id: string,
): Promise<Checkout | undefined> {
  return (
    await tx.query<Checkout>(
      "select * from orders where creation_id=$1 order by created_at desc limit 1",
      [id],
    )
  ).rows[0];
}

export async function freeReady(tx: Session, id: string) {
  return (
    (
      await tx.query(
        "select 1 from steps where creation_id=$1 and access='free' and status='done'",
        [id],
      )
    ).rows.length > 0
  );
}

export async function insertOrder(
  tx: Session,
  c: Pick<Creation, "id" | "product_id" | "landing" | "source">,
  price: Offer,
  email: string,
  grobleId: string,
  sale?: { name: string; closes: string | null },
) {
  return (
    await tx.query<Checkout>(
      `insert into orders(creation_id,product_id,offer_id,landing,source,amount_krw,email,groble_product_id,sale_name,sale_ends_at)
     values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) returning *`,
      [
        c.id,
        c.product_id,
        price.id,
        c.landing,
        c.source,
        price.price_krw,
        email,
        grobleId,
        sale?.name ?? null,
        sale?.closes ?? null,
      ],
    )
  ).rows[0];
}

export async function insertCreation(
  tx: Session,
  p: Product,
  data: Source & { requestKey: string; answers: Answers; version: string },
  hash: string,
  free: Story,
) {
  const { rows } = await tx.query<Creation>(
    `insert into creations(owner_key_hash,product_id,product_version,stage,landing,source,answers,request_key,consent_version,consented_at,sample)
 select $1,id,$3,stage,$4,$5,$6,$7,$8,now(),$9 from products where id=$2
 on conflict(request_key) do nothing returning *`,
    [
      hash,
      p.id,
      p.version,
      data.landing,
      data.source,
      data.answers,
      data.requestKey,
      data.version,
      process.env.NODE_ENV !== "production",
    ],
  );
  if (rows.length) {
    await tx.query(
      "insert into steps(creation_id,key,access,status,blocks,finished_at) values($1,'free','free','done',$2,now())",
      [rows[0].id, JSON.stringify([free])],
    );
    return rows[0];
  }
  return (
    await tx.query<Creation>(
      "select * from creations where owner_key_hash=$1 and request_key=$2 and product_id=$3 and answers=$4::jsonb and landing=$5 and consent_version=$6 and source=$7::jsonb and delete_after>now() for update",
      [
        hash,
        data.requestKey,
        p.id,
        data.answers,
        data.landing,
        data.version,
        data.source,
      ],
    )
  ).rows[0];
}
export async function lockOrder(tx: Session, e: PaymentEvent) {
  const byRef = e.type === "paid";
  return (
    await tx.query<
      Order & {
        owner_key_hash: string;
        expired: boolean;
        landing: string;
        sale_ends_at: Date | null;
        source: Record<string, string>;
        sample: boolean;
        checkout_at: Date | null;
        manual_limit: number | null;
        product_id: string;
      }
    >(
      `select o.*,f.manual_limit,c.sample,c.owner_key_hash,c.delete_after<=now() or c.purged_at is not null as expired
 from creations c join orders o on o.creation_id=c.id join offers f on f.id=o.offer_id where ${byRef ? "o.id=$1" : "o.groble_payment_id=$1"} for update of c,o`,
      [byRef ? e.orderId : e.paymentId],
    )
  ).rows[0];
}
export async function knownPayment(tx: Session, paymentId: string) {
  return (
    (
      await tx.query("select 1 from orders where groble_payment_id=$1", [
        paymentId,
      ])
    ).rows.length > 0
  );
}
// Two candidates mean we cannot tell which family paid, so neither is chosen.
export async function checkoutByPhone(
  tx: Session,
  phone: string,
  e: UnlinkedPayment,
) {
  const { rows } = await tx.query<{ id: string }>(
    `select o.id from orders o join creations c on c.id=o.creation_id join offers f on f.id=o.offer_id
 where f.manual_limit is not null and o.status='pending' and o.groble_product_id=any($2::text[]) and o.amount_krw=$3
 and o.checkout_at<=$4::timestamptz+interval '1 minute' and c.delete_after>now() and c.purged_at is null
 and c.answers->>'phone'=$1 limit 2`,
    [phone, grobleIds, e.amount, e.at],
  );
  return rows.length === 1 ? rows[0].id : undefined;
}
export async function recordEvent(
  tx: Session,
  event: PaymentEvent | UnlinkedPayment,
) {
  const key = JSON.stringify([
    event.type,
    event.paymentId,
    event.type === "paid" ? "" : event.at,
  ]);
  return (
    (
      await tx.query(
        `insert into payment_events(idempotency_key,event_uid,business_key,type,payload,handled_at)
 values ($1,$2,$3,$4,$5,now()) on conflict do nothing returning idempotency_key`,
        [event.eventId, event.uid, key, event.type, JSON.stringify(event)],
      )
    ).rows.length > 0
  );
}
export async function markPaid(
  tx: Session,
  order: Order,
  paymentId: string,
  method: string | null,
  at: string,
) {
  await tx.query(
    "update orders set status='paid',groble_payment_id=$2,paid_at=$3 where id=$1",
    [order.id, paymentId, at],
  );
  await tx.query(
    "update creations set delete_after=$3::timestamptz+interval '1 year',verification=coalesce($2,verification),verified_at=case when $2::text is not null then now() else verified_at end where id=$1",
    [order.creation_id, method, at],
  );
}
export async function materialsReady(tx: Session, id: string) {
  const { rows } = await tx.query(
    `select 1 from creations c join files f on f.creation_id=c.id
    where c.id=$1 and c.consented_at is not null and f.consent_version=c.consent_version and f.delete_after>now()
    and c.consent_sms->-1->>'result' in ('pending','sent')
    and (c.answers->>'recipient' is null or c.answers @> '{"overseas":true}')
    and c.answers @> '{"terms":true}' and (c.sample or exists(select 1 from storybook_photos where path=f.path))
    and c.answers->>'season'=c.landing and c.answers @> '{"familyPermission":true,"guardian":true,"collection":true}'
    and c.answers ?& array['story','name','age','family','memory','email','phone']
    group by c.id having count(*) between 1 and 5 and count(*)=(c.answers->>'photoCount')::int`,
    [id],
  );
  return rows.length === 1;
}
export async function manualOffer(tx: Session, product: string) {
  return (
    await tx.query<Offer & { groble_product_id: string; manual_limit: number }>(
      "select id,price_krw,groble_product_id,manual_limit from open_offers($1) where manual_limit is not null order by created_at desc limit 1",
      [product],
    )
  ).rows[0];
}
export async function manualCount(tx: Session, product: string, lock: boolean) {
  if (lock)
    await tx.query("select pg_advisory_xact_lock(hashtext($1))", [product]);
  return (
    await tx.query<{ total: number }>(
      "select count(*)::int total from orders where product_id=$1 and paid_at is not null",
      [product],
    )
  ).rows[0].total;
}
export async function retainFiles(tx: Session, id: string) {
  await tx.query(
    "update files set delete_after=creations.delete_after from creations where creations.id=$1 and creation_id=creations.id",
    [id],
  );
}
export async function refund(tx: Session, order: Order, total: number) {
  await tx.query(
    `update orders set refunded_krw=$2,
 status=case when $2=amount_krw then 'refunded' else status end,
 refund_due=refund_due and $2<amount_krw,
 refunded_at=case when $2=amount_krw then now() end where id=$1`,
    [order.id, total],
  );
  if (total === order.amount_krw)
    await tx.query("update creations set share_id=null where id=$1", [
      order.creation_id,
    ]);
}
export async function markFailure(tx: Session, id: string) {
  await tx.query(
    "update orders set refund_due=true where creation_id=$1 and status='paid'",
    [id],
  );
}
export async function count(tx: Session, s: Source, stage: string) {
  await tx.query(
    `insert into funnel(product_id,landing,source,stage) values($1,$2,$3,$4)
 on conflict(day,product_id,landing,source,stage) do update set total=funnel.total+1`,
    [s.product, s.landing, s.source, stage],
  );
}
export async function claimMail(tx: Session, id: string, retry: boolean) {
  return (
    await tx.query<{ email: string }>(
      `update orders set mail_status='sending',mail_started_at=now()
 where creation_id=$1 and status='paid' and (mail_status is null or (mail_status='failed' and $2)
 or (mail_status='sending' and mail_started_at<now()-interval '1 minute')) returning email`,
      [id, retry],
    )
  ).rows[0];
}
export async function recordMail(tx: Session, id: string, sent: boolean) {
  await tx.query("update orders set mail_status=$2 where creation_id=$1", [
    id,
    sent ? "sent" : "failed",
  ]);
}
export async function receipt(tx: Session, merchant: string) {
  const { rows } = await tx.query<{
    name: string;
    source?: string;
    count: number;
    amount: number;
  }>(
    `
 select coalesce(o.sale_name,p.name) as name,o.source->>'utm_source' as source,t.count,t.amount from orders o join products p on p.id=o.product_id
 cross join (select count(*)::int as count,coalesce(sum(amount_krw-refunded_krw),0)::float8 as amount
 from orders where status='paid' and (paid_at at time zone 'Asia/Seoul')::date=(now() at time zone 'Asia/Seoul')::date) t
 where o.groble_payment_id=$1`,
    [merchant],
  );
  const { name, source, count, amount } = rows[0];
  return { name, source, today: { count, amount } };
}

export async function reserve(
  tx: Session,
  id: string,
  product: string,
  limit: number,
) {
  await tx.query("select pg_advisory_xact_lock(hashtext($1))", [product]);
  return (
    (
      await tx.query(
        `update orders set checkout_at=coalesce(checkout_at,now()) where creation_id=$1 and status='pending' and product_id=$2
 and (select count(*) from orders o join creations c on c.id=o.creation_id where o.product_id=$2 and o.creation_id<>$1
 and (o.paid_at is not null or (o.checkout_at is not null and c.delete_after>now() and c.purged_at is null)))<$3 returning id`,
        [id, product, limit],
      )
    ).rows.length > 0
  );
}
