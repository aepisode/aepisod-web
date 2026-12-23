-- FIXTURE ONLY. 임시 상품과 임시 가격. 실제 상품·가격 확정 아님.
insert into products (id,name,status) values ('little-mountain','우리 아이 마음 산책','live') on conflict do nothing;
insert into offers (id,product_id,label,price_krw,is_active) values ('10000000-0000-4000-8000-000000000001','little-mountain','local-fixture',4900,true) on conflict do nothing;

insert into products (id,name,status) values ('sun-letter','우리 아이 밤편지','live') on conflict do nothing;
insert into offers (id,product_id,label,price_krw,is_active) values ('10000000-0000-4000-8000-000000000002','sun-letter','local-fixture',3900,true) on conflict do nothing;
