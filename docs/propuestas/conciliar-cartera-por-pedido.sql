-- Consulta de solo lectura. Editar las dos fechas del bloque parametros.
-- El periodo de facturación es (fecha_apertura, fecha_cierre], por fecha de registro.
-- Para el primer cierre sin apertura, la consulta devuelve el cruce documental
-- y deja el puente de cartera pendiente. Usar fechas de cierre reales.
-- Los documentos se valoran sin IVA. Comparar importes solo si están en la misma
-- moneda y con el mismo alcance. Las cabeceras incluyen los conceptos que BC
-- haya facturado. Esta consulta no separa portes ni compensa anticipos.

WITH parametros AS (
    SELECT DATE '2026-12-22' AS fecha_apertura,
           DATE '2026-12-23' AS fecha_cierre,
           'dts_produccion/BC/Production'::text AS origen
),
fotos AS (
    SELECT s.snapshot_date, s.document_number, s.pending_amount,
           s.currency_code, b.fetched_at
    FROM order_history.sales_order_daily_snapshots s
    JOIN parametros p ON p.origen = s.source
         AND s.snapshot_date IN (p.fecha_apertura, p.fecha_cierre)
    JOIN order_history.sales_order_sync_batches b
         ON b.id = s.batch_id AND b.source = s.source
),
cortes AS (
    SELECT p.*,
           max(f.fetched_at) FILTER (WHERE f.snapshot_date = p.fecha_apertura) AS captura_apertura,
           max(f.fetched_at) FILTER (WHERE f.snapshot_date = p.fecha_cierre) AS captura_cierre,
           CASE WHEN count(DISTINCT f.currency_code) = 1 THEN min(f.currency_code) END AS moneda_cartera
    FROM parametros p
    LEFT JOIN fotos f ON true
    GROUP BY p.fecha_apertura, p.fecha_cierre, p.origen
),
cartera AS (
    SELECT f.document_number AS pedido,
           sum(f.pending_amount) FILTER (WHERE f.snapshot_date = c.fecha_apertura) AS apertura,
           sum(f.pending_amount) FILTER (WHERE f.snapshot_date = c.fecha_cierre) AS cierre
    FROM fotos f CROSS JOIN cortes c
    GROUP BY f.document_number
),
documentos_periodo AS (
    SELECT d.document_no, d.document_type, d.customer_no, d.posting_date,
           d.total_amount_excl_vat AS importe,
           nullif(btrim(d.order_no), '') AS pedido_directo,
           nullif(btrim(d.corrected_invoice_no), '') AS factura_rectificada
    FROM public.sales_documents d
    CROSS JOIN parametros p
    WHERE d.posting_date > p.fecha_apertura AND d.posting_date <= p.fecha_cierre
      AND d.document_type IN ('Factura', 'Abono')
),
referencias AS (
    SELECT d.*, nullif(btrim(f.order_no), '') AS pedido_factura,
           CASE
               WHEN d.document_type = 'Factura' AND d.pedido_directo IS NULL THEN 'Factura sin pedido'
               WHEN d.document_type = 'Abono' AND f.document_no IS NULL THEN 'Abono sin factura original verificable'
               WHEN d.document_type = 'Abono' AND f.customer_no IS DISTINCT FROM d.customer_no THEN 'Cliente del abono distinto al de la factura'
               WHEN d.document_type = 'Abono' AND (f.posting_date IS NULL OR f.posting_date > d.posting_date) THEN 'Fecha de la factura original incompatible'
               WHEN d.document_type = 'Abono' AND nullif(btrim(f.order_no), '') IS NULL THEN 'Factura original sin pedido'
               WHEN d.document_type = 'Abono' AND d.pedido_directo IS NOT NULL
                    AND d.pedido_directo <> nullif(btrim(f.order_no), '') THEN 'Referencias de pedido contradictorias'
           END AS incidencia_referencia
    FROM documentos_periodo d
    LEFT JOIN public.sales_documents f ON d.document_type = 'Abono'
         AND f.document_no = d.factura_rectificada AND f.document_type = 'Factura'
),
asignados AS (
    SELECT r.*,
           CASE WHEN incidencia_referencia IS NULL
                THEN CASE WHEN document_type = 'Factura' THEN pedido_directo ELSE pedido_factura END
           END AS pedido
    FROM referencias r
),
facturacion AS (
    SELECT pedido,
           count(*) FILTER (WHERE document_type = 'Factura') AS facturas,
           count(*) FILTER (WHERE document_type = 'Abono') AS abonos,
           coalesce(sum(importe) FILTER (WHERE document_type = 'Factura'), 0) AS facturado,
           coalesce(sum(abs(importe)) FILTER (WHERE document_type = 'Abono'), 0) AS abonado,
           count(*) FILTER (WHERE importe IS NULL OR (document_type = 'Factura' AND importe < 0)) AS importes_invalidos,
           jsonb_agg(jsonb_build_object('documento',document_no,'tipo',document_type,'registro',posting_date,
                    'importe_sin_iva',importe,'factura_rectificada',factura_rectificada)
                    ORDER BY posting_date, document_no) AS documentos
    FROM asignados
    WHERE pedido IS NOT NULL
    GROUP BY pedido
),
eventos AS (
    SELECT e.document_number AS pedido,
           coalesce(sum(e.amount_delta) FILTER (WHERE e.event_type IN ('CREATED','CHANGED')),0) AS variacion_observada,
           count(*) FILTER (WHERE e.event_type = 'DISAPPEARED') AS desapariciones,
           count(*) FILTER (WHERE e.event_type = 'REACTIVATED') AS reactivaciones,
           count(*) FILTER (WHERE e.event_type IN ('CREATED','CHANGED') AND e.amount_delta IS NULL) AS sin_importe
    FROM order_history.sales_order_events e
    JOIN order_history.sales_order_sync_batches b ON b.source = e.source AND b.id = e.batch_id
    JOIN cortes c ON c.origen = e.source
         AND b.fetched_at > c.captura_apertura AND b.fetched_at <= c.captura_cierre
    GROUP BY e.document_number
),
pedidos AS (
    SELECT pedido FROM cartera UNION SELECT pedido FROM facturacion UNION SELECT pedido FROM eventos
),
resumen AS (
    SELECT p.pedido, c.moneda_cartera, c.captura_apertura, c.captura_cierre,
           CASE WHEN c.captura_apertura IS NOT NULL THEN coalesce(k.apertura,0) END AS cartera_inicial,
           CASE WHEN c.captura_cierre IS NOT NULL THEN coalesce(k.cierre,0) END AS cartera_final,
           coalesce(f.facturas,0) AS facturas, coalesce(f.abonos,0) AS abonos,
           CASE WHEN coalesce(f.importes_invalidos,0) = 0 THEN coalesce(f.facturado,0) END AS facturado,
           CASE WHEN coalesce(f.importes_invalidos,0) = 0 THEN coalesce(f.abonado,0) END AS abonado,
           CASE WHEN c.captura_apertura < c.captura_cierre AND coalesce(e.sin_importe,0) = 0
                THEN coalesce(e.variacion_observada,0) END AS variacion_observada,
           coalesce(e.desapariciones,0) AS desapariciones, coalesce(e.reactivaciones,0) AS reactivaciones,
           coalesce(f.importes_invalidos,0) AS importes_invalidos,
           coalesce(f.documentos,'[]'::jsonb) AS documentos
    FROM pedidos p CROSS JOIN cortes c
    LEFT JOIN cartera k USING (pedido)
    LEFT JOIN facturacion f USING (pedido)
    LEFT JOIN eventos e USING (pedido)
),
salida AS (
    SELECT 'PEDIDO' AS tipo, r.pedido, NULL::text AS documento,
           r.cartera_inicial, r.cartera_final, r.facturas, r.abonos, r.facturado, r.abonado,
           r.facturado - r.abonado AS facturacion_neta,
           r.variacion_observada,
           -- Residuo provisional. El abono afecta a la facturación neta y solo
           -- afecta a cartera si su reapertura consta en el estado observado.
           CASE WHEN r.moneda_cartera IS NOT NULL THEN
                r.cartera_final - (r.cartera_inicial + r.variacion_observada - r.facturado)
           END AS diferencia_provisional_cartera,
           array_remove(ARRAY[
               CASE WHEN r.captura_apertura IS NULL OR r.captura_cierre IS NULL THEN 'Falta un cierre' END,
               CASE WHEN r.importes_invalidos > 0 THEN 'Importe documental inválido' END,
               CASE WHEN r.desapariciones > 0 THEN 'Revisar desapariciones' END,
               CASE WHEN r.reactivaciones > 0 THEN 'Revisar reactivaciones' END,
               CASE WHEN r.cartera_inicial = 0 AND r.cartera_final = 0 AND r.facturas > 0
                    THEN 'Facturado sin presencia en los cierres. Fecha de alta por verificar' END
           ],NULL) AS avisos,
           r.documentos
    FROM resumen r
    UNION ALL
    SELECT 'DOCUMENTO_SIN_CONCILIAR',NULL,a.document_no,
           NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,ARRAY[a.incidencia_referencia],
           jsonb_build_array(jsonb_build_object('tipo',a.document_type,'registro',a.posting_date,
               'importe_sin_iva',a.importe,'pedido_directo',a.pedido_directo,
               'factura_rectificada',a.factura_rectificada,'pedido_factura',a.pedido_factura))
    FROM asignados a
    WHERE a.pedido IS NULL
)
SELECT s.*, c.fecha_apertura, c.fecha_cierre, c.captura_apertura, c.captura_cierre, c.moneda_cartera
FROM salida s CROSS JOIN cortes c
ORDER BY s.tipo DESC,s.pedido,s.documento;
