-- landing identifies the season for both the creation and the order.
-- Keep the sale name and closing time as quoted, and the SMS attempt results
-- without another copy of the phone number or message.
alter table orders add column sale_name text, add column sale_ends_at timestamptz;
alter table creations add column consent_sms jsonb not null default '[]'
  check (jsonb_typeof(consent_sms) = 'array');
