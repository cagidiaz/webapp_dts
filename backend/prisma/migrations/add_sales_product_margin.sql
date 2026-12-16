BEGIN;

SET LOCAL lock_timeout = '5s';

ALTER TABLE public.value_entries
    ADD COLUMN IF NOT EXISTS document_line_no INTEGER,
    ADD COLUMN IF NOT EXISTS item_ledger_entry_no BIGINT,
    ADD COLUMN IF NOT EXISTS is_adjustment BOOLEAN,
    ADD COLUMN IF NOT EXISTS discount_amount NUMERIC;

CREATE INDEX IF NOT EXISTS idx_sales_documents_posting_date
    ON public.sales_documents (posting_date);

CREATE INDEX IF NOT EXISTS idx_value_sales_margin_line
    ON public.value_entries (document_no, document_line_no, item_no, document_type)
    WHERE movement_type = 'Sale'
      AND document_type IN ('Sales Invoice', 'Sales Credit Memo')
      AND document_line_no > 0;

CREATE OR REPLACE VIEW public.sales_product_margin_values
WITH (security_invoker = true) AS
SELECT document_type, document_no, document_line_no, item_no,
       CASE WHEN count(sales_amount) = count(*) THEN sum(sales_amount) END AS net_amount_lcy,
       CASE WHEN count(cost_amount) = count(*) THEN -sum(cost_amount) END AS actual_cost_amount_lcy,
       CASE WHEN count(discount_amount) = count(*) THEN -sum(discount_amount) END AS discount_amount_lcy
FROM public.value_entries
WHERE movement_type = 'Sale'
  AND document_type IN ('Sales Invoice', 'Sales Credit Memo')
  AND document_line_no > 0
GROUP BY document_type, document_no, document_line_no, item_no;

REVOKE ALL ON public.sales_product_margin_values FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.sales_product_margin_values TO postgres;

INSERT INTO public.modules (name, route_path, is_active)
VALUES ('Margen de productos', '/sales/product-margin', true)
ON CONFLICT (name) DO NOTHING;

INSERT INTO public.role_modules (role_id, module_id, can_view)
SELECT r.id, m.id, upper(r.name) IN ('ADMIN', 'DIRECCION')
FROM public.roles r
CROSS JOIN public.modules m
WHERE m.route_path = '/sales/product-margin'
ON CONFLICT (role_id, module_id) DO NOTHING;

COMMIT;
