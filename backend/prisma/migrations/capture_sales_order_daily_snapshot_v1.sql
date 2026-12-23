-- Instala el cierre diario. La llamada de prueba usa p_apply=false.
BEGIN;
CREATE FUNCTION order_history.capture_sales_order_daily_snapshot_v1(
    p_currency text,
    p_apply boolean DEFAULT false
) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog AS $$
DECLARE
    source_key CONSTANT text := 'dts_produccion/BC/Production';
    current_time_utc timestamptz;
    business_date date;
    latest_batch order_history.sales_order_sync_batches;
    active_count bigint;
    invalid_count bigint;
    pending_total numeric;
    inserted_count bigint := 0;
BEGIN
    IF p_apply IS NULL OR p_currency IS NULL OR p_currency !~ '^[A-Z]{3}$' THEN
        RAISE EXCEPTION 'Indicar la moneda confirmada de los importes y el modo de ejecución';
    END IF;

    -- Comparte el bloqueo de sync_sales_orders_v1.
    PERFORM pg_advisory_xact_lock(722122601);
    current_time_utc := clock_timestamp();
    business_date := (current_time_utc AT TIME ZONE 'Europe/Madrid')::date;

    IF EXISTS (SELECT FROM order_history.sales_order_daily_snapshots
        WHERE source = source_key AND snapshot_date = business_date) THEN
        RETURN jsonb_build_object('aplicado',false,'fecha',business_date,'motivo','Cierre ya guardado');
    END IF;

    SELECT * INTO latest_batch
    FROM order_history.sales_order_sync_batches
    WHERE source = source_key AND status = 'accepted'
    ORDER BY fetched_at DESC LIMIT 1;

    IF NOT FOUND OR (latest_batch.fetched_at AT TIME ZONE 'Europe/Madrid')::date <> business_date
        OR latest_batch.fetched_at NOT BETWEEN current_time_utc - interval '45 minutes' AND current_time_utc THEN
        RETURN jsonb_build_object('aplicado',false,'fecha',business_date,'motivo','Falta un lote reciente del día',
            'captura_bc',latest_batch.fetched_at);
    END IF;

    -- Precio efectivo de línea, con descuentos incluidos. Se suma lo enviado sin facturar
    -- al pendiente de envío. Se conserva el saldo previo a compensar anticipos.
    WITH lines AS MATERIALIZED (
        SELECT s.*,
            round(CASE WHEN quantity > 0 THEN
                line_amount / quantity * (outstanding_quantity + qty_shipped_not_invoiced)
                ELSE 0 END,4) AS pending_amount
        FROM public.sales_orders s
        WHERE is_active
    ), totals AS (
        SELECT count(*) AS line_count,
            count(*) FILTER (WHERE line_no IS NULL OR outstanding_quantity IS NULL
              OR qty_shipped_not_invoiced IS NULL OR pending_amount IS NULL
              OR ((outstanding_quantity <> 0 OR qty_shipped_not_invoiced <> 0)
                   AND (quantity IS NULL OR quantity <= 0))) AS invalid_lines,
            sum(pending_amount) AS pending_total
        FROM lines
    ), written AS (
        INSERT INTO order_history.sales_order_daily_snapshots
            (source,snapshot_date,batch_id,document_number,line_no,customer_code,item_code,
             outstanding_quantity,qty_shipped_not_invoiced,pending_amount,currency_code,line_data)
        SELECT source_key,business_date,latest_batch.id,document_number,line_no,customer_code,item_code,
               outstanding_quantity,qty_shipped_not_invoiced,pending_amount,p_currency,to_jsonb(lines)
        FROM lines CROSS JOIN totals
        WHERE p_apply AND totals.line_count = latest_batch.received AND totals.invalid_lines = 0
        RETURNING 1
    )
    SELECT line_count,invalid_lines,totals.pending_total,(SELECT count(*) FROM written)
    INTO active_count,invalid_count,pending_total,inserted_count FROM totals;

    RETURN jsonb_build_object('aplicado',inserted_count > 0,'fecha',business_date,
        'lote',latest_batch.id,'captura_bc',latest_batch.fetched_at,'moneda',p_currency,
        'lineas_lote',latest_batch.received,'lineas_activas',active_count,'lineas_invalidas',invalid_count,
        'lineas_guardadas',inserted_count,
        'importe_pendiente',CASE WHEN active_count = latest_batch.received AND invalid_count = 0 THEN pending_total END,
        'motivo',CASE WHEN active_count <> latest_batch.received THEN 'No coincide el recuento'
                       WHEN invalid_count <> 0 THEN 'Hay líneas sin valoración válida'
                       WHEN NOT p_apply THEN 'Simulación' END);
END $$;
REVOKE ALL ON FUNCTION order_history.capture_sales_order_daily_snapshot_v1(text,boolean) FROM PUBLIC;
COMMIT;
