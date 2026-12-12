BEGIN;

ALTER TABLE public.sales_orders
    ADD COLUMN IF NOT EXISTS line_no INTEGER;

-- Existing rows can be reconciled with Business Central before requiring line_no.
CREATE UNIQUE INDEX IF NOT EXISTS uq_sales_orders_document_line
    ON public.sales_orders (document_number, line_no);

COMMIT;
