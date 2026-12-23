-- Instala la función sin ejecutarla. Uso exclusivo del flujo de la empresa actual.
BEGIN;
CREATE FUNCTION order_history.sync_sales_orders_v1(
  p_lines jsonb, p_pages integer, p_execution text, p_started timestamptz,
  p_apply boolean DEFAULT false
) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog AS $$
DECLARE
  src CONSTANT text := 'dts_produccion/BC/Production';
  excluded_keys CONSTANT text[] := ARRAY['id','accion','created_at','updated_at','archived_at'];
  batch uuid;
  initial_load boolean;
  summary record;
  last_start timestamptz;
BEGIN
  IF p_apply IS NULL OR p_started IS NULL OR nullif(btrim(p_execution),'') IS NULL
     OR coalesce(p_pages,0)<1 OR jsonb_typeof(p_lines) IS DISTINCT FROM 'array'
     OR jsonb_array_length(p_lines)=0 THEN
    RAISE EXCEPTION 'Lote vacío o parámetros incompletos';
  END IF;
  IF p_apply THEN
    PERFORM pg_advisory_xact_lock(722122601);
    IF EXISTS (SELECT FROM order_history.sales_order_sync_batches
               WHERE source=src AND execution_key=p_execution) THEN
      RETURN jsonb_build_object('aplicado',false,'motivo','ejecución repetida');
    END IF;
  END IF;
  SELECT max(fetched_at) INTO last_start FROM order_history.sales_order_sync_batches
    WHERE source=src AND status='accepted';
  initial_load := last_start IS NULL;
  IF p_started <= last_start THEN RAISE EXCEPTION 'Lote fuera de orden'; END IF;
  IF EXISTS (SELECT FROM jsonb_populate_recordset(NULL::public.sales_orders,p_lines) r
    GROUP BY document_number,line_no
    HAVING count(*)>1 OR nullif(btrim(document_number),'') IS NULL OR line_no IS NULL
      OR bool_or(nullif(btrim(customer_code),'') IS NULL OR item_code IS NULL)) THEN
    RAISE EXCEPTION 'Claves duplicadas o incompletas';
  END IF;
  -- El preparador n8n debe comprobar paginación y recuentos antes de llamar.
  IF p_apply THEN
    INSERT INTO order_history.sales_order_sync_batches
      (source,execution_key,fetched_at,status,is_initial,pages,received)
    VALUES (src,p_execution,p_started,'accepted',initial_load,p_pages,jsonb_array_length(p_lines))
    RETURNING id INTO batch;
  END IF;

WITH entrada AS MATERIALIZED (
    SELECT *
    FROM jsonb_populate_recordset(NULL::public.sales_orders, p_lines)
),
plan AS MATERIALIZED (
    SELECT e.*,
           CASE
               WHEN s.id IS NULL THEN 'nueva'
               WHEN NOT s.is_active THEN 'reactivar'
               WHEN s.archived_at IS NOT NULL
                 OR ROW(s.posting_date, s.document_type, s.type, s.item_code,
                        s.description, s.unit_of_measure, s.quantity,
                        s.outstanding_quantity, s.quantity_invoice,
                        s.qty_shipped_not_invoiced, s.unit_price, s.line_amount,
                        s.customer_code, s.shipment_date)
                    IS DISTINCT FROM
                    ROW(e.posting_date, e.document_type, e.type, e.item_code,
                        e.description, e.unit_of_measure, e.quantity,
                        e.outstanding_quantity, e.quantity_invoice,
                        e.qty_shipped_not_invoiced, e.unit_price, e.line_amount,
                        e.customer_code, e.shipment_date)
                 THEN 'actualizar'
           END AS accion
    FROM entrada AS e
    LEFT JOIN public.sales_orders AS s USING (document_number, line_no)
),
ausentes AS MATERIALIZED (
    SELECT s.id
    FROM public.sales_orders AS s
    WHERE s.is_active
      AND s.line_no IS NOT NULL
      AND EXISTS (SELECT 1 FROM entrada)
      AND NOT EXISTS (
          SELECT 1
          FROM entrada AS e
          WHERE e.document_number = s.document_number
            AND e.line_no = s.line_no
      )
),
changes AS (
    SELECT p.document_number, p.line_no,
      CASE WHEN initial_load THEN 'INITIAL' WHEN accion='nueva' THEN 'CREATED'
           WHEN accion='reactivar' THEN 'REACTIVATED' ELSE 'CHANGED' END AS kind,
      CASE WHEN NOT initial_load THEN to_jsonb(s) - excluded_keys END AS old_row,
      (to_jsonb(p) - excluded_keys) || '{"is_active":true}'::jsonb AS new_row
    FROM plan p LEFT JOIN public.sales_orders s USING(document_number,line_no)
    WHERE initial_load OR p.accion IS NOT NULL
    UNION ALL
    SELECT s.document_number,s.line_no,'DISAPPEARED',to_jsonb(s) - excluded_keys,NULL
    FROM ausentes a JOIN public.sales_orders s ON s.id=a.id WHERE NOT initial_load
),
events AS (
    INSERT INTO order_history.sales_order_events
      (source,batch_id,document_number,line_no,version_no,event_type,
       previous_data,new_data,changed_fields,amount_delta,backlog_delta)
    SELECT src,batch,c.document_number,c.line_no,1+coalesce((
      SELECT max(e.version_no) FROM order_history.sales_order_events e
      WHERE e.source=src AND e.document_number=c.document_number AND e.line_no=c.line_no
    ),0),kind,old_row,new_row,
    ARRAY(SELECT k FROM jsonb_object_keys(coalesce(new_row,old_row)) k
          WHERE old_row->k IS DISTINCT FROM new_row->k ORDER BY k),
    CASE WHEN initial_load THEN 0
         WHEN kind='CREATED' THEN (new_row->>'line_amount')::numeric
         WHEN kind='CHANGED' THEN (new_row->>'line_amount')::numeric-(old_row->>'line_amount')::numeric END,
    CASE WHEN initial_load THEN 0 END
    FROM changes c WHERE p_apply RETURNING 1
),
guardadas AS (
    INSERT INTO public.sales_orders (
        document_number, line_no, posting_date, document_type, type, item_code,
        description, unit_of_measure, quantity, outstanding_quantity,
        quantity_invoice, qty_shipped_not_invoiced, unit_price, line_amount,
        customer_code, shipment_date, is_active, archived_at
    )
    SELECT document_number, line_no, posting_date, document_type, type, item_code,
           description, unit_of_measure, quantity, outstanding_quantity,
           quantity_invoice, qty_shipped_not_invoiced, unit_price, line_amount,
           customer_code, shipment_date, true, NULL
    FROM plan
    WHERE accion IS NOT NULL AND p_apply
    ON CONFLICT (document_number, line_no) DO UPDATE
    SET posting_date = EXCLUDED.posting_date,
        document_type = EXCLUDED.document_type,
        type = EXCLUDED.type,
        item_code = EXCLUDED.item_code,
        description = EXCLUDED.description,
        unit_of_measure = EXCLUDED.unit_of_measure,
        quantity = EXCLUDED.quantity,
        outstanding_quantity = EXCLUDED.outstanding_quantity,
        quantity_invoice = EXCLUDED.quantity_invoice,
        qty_shipped_not_invoiced = EXCLUDED.qty_shipped_not_invoiced,
        unit_price = EXCLUDED.unit_price,
        line_amount = EXCLUDED.line_amount,
        customer_code = EXCLUDED.customer_code,
        shipment_date = EXCLUDED.shipment_date,
        is_active = true,
        archived_at = NULL,
        updated_at = now()
    RETURNING 1
),
archivadas AS (
    UPDATE public.sales_orders AS s
    SET is_active = false,
        archived_at = now(),
        updated_at = now()
    FROM ausentes AS a
    WHERE s.id = a.id AND p_apply
    RETURNING 1
)
SELECT p_apply AS aplicado, initial_load AS saldo_inicial,
       (SELECT count(*) FROM changes) AS eventos_previstos,
       (SELECT count(*) FROM events) AS eventos_guardados,
       count(*) AS lineas_recibidas,
       count(*) FILTER (WHERE accion IS NULL) AS sin_cambios,
       count(*) FILTER (WHERE accion = 'nueva') AS nuevas_detectadas,
       count(*) FILTER (WHERE accion = 'actualizar') AS actualizadas_detectadas,
       count(*) FILTER (WHERE accion = 'reactivar') AS reactivadas_detectadas,
       (SELECT count(*) FROM ausentes) AS a_historico_detectadas,
       (SELECT count(*) FROM guardadas) AS guardadas,
       (SELECT count(*) FROM archivadas) AS archivadas
INTO summary FROM plan;

  RETURN to_jsonb(summary);
END $$;
REVOKE ALL ON FUNCTION order_history.sync_sales_orders_v1(jsonb,integer,text,timestamptz,boolean) FROM PUBLIC;
COMMIT;
