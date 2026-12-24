create extension if not exists pg_cron;
select cron.schedule('storybook-expiry-v3','* * * * *','select public.clean_storybook()');
insert into public.products(id,name,status) values('storybook','우리 아이 동화 영상','live');
insert into public.offers(product_id,label,price_krw,groble_product_id,is_active,manual_limit)
values('storybook','season-2026',4900,'pcum39',true,10);
