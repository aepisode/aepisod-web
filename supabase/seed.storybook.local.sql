insert into products(id,name,status) values('storybook','우리 아이 새해 동화','live')
 on conflict do nothing;
insert into offers(product_id,label,price_krw,groble_product_id,is_active,manual_limit)
 values('storybook','local',4900,'pcum39',true,10) on conflict do nothing;
