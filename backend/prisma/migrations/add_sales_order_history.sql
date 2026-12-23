-- Fase 0.2. Ejecutar una sola vez con el propietario tras revisar permisos.
-- Sin triggers sobre public.sales_orders. No importa ni modifica datos de BC.
BEGIN;
CREATE SCHEMA order_history;
REVOKE ALL ON SCHEMA order_history FROM PUBLIC;

CREATE TABLE order_history.sales_order_sync_batches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source text NOT NULL CHECK (btrim(source) <> ''), -- entorno y empresa
  execution_key text NOT NULL CHECK (btrim(execution_key) <> ''),
  fetched_at timestamptz NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  status text NOT NULL CHECK (status IN ('accepted','rejected')),
  is_initial boolean NOT NULL DEFAULT false,
  pages integer NOT NULL CHECK (pages >= 0),
  received integer NOT NULL CHECK (received >= 0),
  reason text,
  UNIQUE (source, execution_key),
  UNIQUE (source, id),
  CHECK ((status = 'accepted' AND pages > 0 AND received > 0 AND reason IS NULL)
      OR (status = 'rejected' AND NOT is_initial AND nullif(btrim(reason),'') IS NOT NULL))
);
CREATE UNIQUE INDEX one_initial_batch ON order_history.sales_order_sync_batches(source)
  WHERE is_initial;
CREATE INDEX batches_by_time ON order_history.sales_order_sync_batches(source, fetched_at DESC);

-- Tipo observado separado de la interpretación comercial posterior.
CREATE TABLE order_history.sales_order_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  source text NOT NULL,
  batch_id uuid NOT NULL,
  document_number varchar(50) NOT NULL CHECK (btrim(document_number) <> ''),
  line_no integer NOT NULL,
  version_no integer NOT NULL CHECK (version_no > 0),
  bc_system_id uuid,
  bc_modified_at timestamptz,
  detected_at timestamptz NOT NULL DEFAULT now(),
  event_type text NOT NULL CHECK (event_type IN
    ('INITIAL','CREATED','CHANGED','DISAPPEARED','REACTIVATED')),
  previous_data jsonb CHECK (jsonb_typeof(previous_data) = 'object'),
  new_data jsonb CHECK (jsonb_typeof(new_data) = 'object'),
  changed_fields text[] NOT NULL DEFAULT '{}',
  amount_delta numeric(20,4),
  backlog_delta numeric(20,4),
  FOREIGN KEY (source,batch_id) REFERENCES order_history.sales_order_sync_batches(source,id),
  UNIQUE (source,document_number,line_no,version_no),
  UNIQUE (batch_id,document_number,line_no),
  CHECK (CASE
    WHEN event_type IN ('INITIAL','CREATED') THEN previous_data IS NULL AND new_data IS NOT NULL
    WHEN event_type = 'DISAPPEARED' THEN previous_data IS NOT NULL AND new_data IS NULL
    ELSE previous_data IS NOT NULL AND new_data IS NOT NULL AND previous_data <> new_data END),
  CHECK (event_type <> 'INITIAL' OR (amount_delta = 0 AND amount_delta IS NOT NULL
    AND backlog_delta = 0 AND backlog_delta IS NOT NULL))
);
CREATE INDEX events_by_time ON order_history.sales_order_events(source,detected_at);

CREATE TABLE order_history.sales_order_daily_snapshots (
  source text NOT NULL,
  snapshot_date date NOT NULL, -- día de negocio en Europe/Madrid
  batch_id uuid NOT NULL,
  document_number varchar(50) NOT NULL CHECK (btrim(document_number) <> ''),
  line_no integer NOT NULL,
  customer_code varchar(50) NOT NULL,
  item_code varchar(50) NOT NULL,
  division_code text,
  outstanding_quantity numeric(18,4) NOT NULL,
  qty_shipped_not_invoiced numeric(18,4) NOT NULL,
  pending_amount numeric(20,4) NOT NULL, -- incluye enviado sin facturar una sola vez
  currency_code text NOT NULL CHECK (btrim(currency_code) <> ''),
  line_data jsonb NOT NULL CHECK (jsonb_typeof(line_data) = 'object'),
  PRIMARY KEY (source,snapshot_date,document_number,line_no),
  FOREIGN KEY (source,batch_id) REFERENCES order_history.sales_order_sync_batches(source,id)
);
CREATE INDEX snapshots_by_batch ON order_history.sales_order_daily_snapshots(batch_id);

-- Un lote rechazado nunca puede aportar líneas ni eventos.
CREATE FUNCTION order_history.check_batch() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE initial_batch boolean;
BEGIN
  SELECT is_initial INTO initial_batch FROM order_history.sales_order_sync_batches
    WHERE source = NEW.source AND id = NEW.batch_id AND status = 'accepted';
  IF NOT FOUND THEN RAISE EXCEPTION 'Lote inexistente o rechazado'; END IF;
  IF TG_TABLE_NAME = 'sales_order_events' THEN
    IF initial_batch <> (NEW.event_type = 'INITIAL') THEN
      RAISE EXCEPTION 'Evento incompatible con saldo inicial';
    END IF;
  END IF;
  RETURN NEW;
END $$;

CREATE FUNCTION order_history.reject_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'El histórico solo permite añadir registros';
END $$;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['sales_order_sync_batches','sales_order_events','sales_order_daily_snapshots'] LOOP
    EXECUTE format('CREATE TRIGGER immutable BEFORE UPDATE OR DELETE OR TRUNCATE ON order_history.%I
                    FOR EACH STATEMENT EXECUTE FUNCTION order_history.reject_change()', t);
    IF t <> 'sales_order_sync_batches' THEN
      EXECUTE format('CREATE TRIGGER valid_batch BEFORE INSERT ON order_history.%I
                      FOR EACH ROW EXECUTE FUNCTION order_history.check_batch()', t);
    END IF;
  END LOOP;
END $$;
REVOKE ALL ON ALL TABLES IN SCHEMA order_history FROM PUBLIC;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA order_history FROM PUBLIC;
COMMIT;
