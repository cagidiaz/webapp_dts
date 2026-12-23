-- Consultas de solo lectura para el propietario. Antes de instalar, ejecutar
-- únicamente el primer bloque. Si aparece el esquema, revisar antes de continuar.
SELECT current_database(), current_user, to_regnamespace('order_history') AS esquema,
       to_regclass('public.sales_orders') AS pedidos,
       has_database_privilege(current_database(), 'CREATE') AS puede_crear_esquema;

-- Tras la migración se esperan tres tablas y cinco triggers de usuario.
SELECT event_object_table, trigger_name, string_agg(event_manipulation, ', ' ORDER BY event_manipulation)
FROM information_schema.triggers WHERE trigger_schema = 'order_history'
GROUP BY event_object_table, trigger_name ORDER BY 1, 2;

SELECT 'lotes' AS objeto, count(*) FROM order_history.sales_order_sync_batches
UNION ALL SELECT 'eventos', count(*) FROM order_history.sales_order_events
UNION ALL SELECT 'cierres', count(*) FROM order_history.sales_order_daily_snapshots;

-- Confirmar el rol real de n8n antes de asignar permisos.
SELECT grantee, table_name, privilege_type
FROM information_schema.table_privileges
WHERE table_schema = 'order_history' ORDER BY 1, 2, 3;
