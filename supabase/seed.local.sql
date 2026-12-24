-- PGlite only. Existing fixture data is excluded from the new catalog.
insert into products (id,name,status) values
 ('why','우리 애는 왜 이럴까?','live'),('talent','우리 아이 재능','live'),('together','부모와의 궁합','live')
on conflict do nothing;
insert into offers(product_id,label,price_krw,is_active)
select id,'local',__PRICE__,true from products where id in ('why','talent','together')
on conflict(product_id,label) where is_active do update set price_krw=excluded.price_krw;
