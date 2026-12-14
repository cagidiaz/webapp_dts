ALTER TABLE public.product_categories
  ADD COLUMN IF NOT EXISTS intermediate_subfamily_code varchar(50),
  ADD COLUMN IF NOT EXISTS intermediate_subfamily_name varchar(255);
