-- Ejecutar después de desplegar las reglas compatibles con ETM y DTSTEMP.
DO $dtstemp$
DECLARE
  dynamic_codes text[] := ARRAY['AC5', 'IRP', 'RES', 'SP5', 'TIM', 'TS2', 'TS3', 'TT1', 'TW1', 'TW2'];
  fixed_codes text[] := ARRAY['TS1O', 'TS1P'];
  target_codes text[] := dynamic_codes || fixed_codes;
BEGIN
  LOCK TABLE public.product_categories, public.crm_segment_subcategories IN SHARE ROW EXCLUSIVE MODE;

  IF (SELECT count(*) FROM public.product_categories
      WHERE subfamily_code = ANY(target_codes)
        AND family_code IN ('ETM', 'DTSTEMP')
        AND intermediate_subfamily_code IS NOT NULL) <> 12 THEN
    RAISE EXCEPTION 'Se esperaban 12 categorías ETM/DTSTEMP con subfamilia intermedia';
  END IF;

  IF (SELECT count(*) FROM public.crm_segment_subcategories
      WHERE subfamily_code = ANY(dynamic_codes)) <> 10
     OR (SELECT count(DISTINCT subfamily_code) FROM public.crm_segment_subcategories
         WHERE subfamily_code = ANY(dynamic_codes)
           AND family_code IN ('ETM', 'DTSTEMP') AND segment_code IS NULL) <> 10 THEN
    RAISE EXCEPTION 'Los mapeos CRM de temperatura difieren de los diez mapeos dinámicos esperados';
  END IF;

  IF EXISTS (SELECT 1 FROM public.crm_segment_subcategories
      WHERE subfamily_code = ANY(fixed_codes) AND NOT (family_code = 'DTSTEMP'
        AND segment_code IS NOT DISTINCT FROM CASE subfamily_code WHEN 'TS1O' THEN 'dtstemp-oem' ELSE 'dtstemp-process' END)) THEN
    RAISE EXCEPTION 'Los mapeos fijos de TS1O o TS1P difieren de los esperados';
  END IF;

  ALTER TABLE public.crm_segment_subcategories
    DROP CONSTRAINT crm_segment_subcategories_etm,
    ADD CONSTRAINT crm_segment_subcategories_etm
      CHECK (segment_code IS NOT NULL OR family_code IN ('ETM', 'DTSTEMP'));

  UPDATE public.product_categories
  SET family_code = 'DTSTEMP', family_name = 'Instrumentación de Temperatura'
  WHERE subfamily_code = ANY(target_codes) AND family_code = 'ETM';

  UPDATE public.crm_segment_subcategories
  SET family_code = 'DTSTEMP'
  WHERE subfamily_code = ANY(dynamic_codes) AND family_code = 'ETM';
  INSERT INTO public.crm_segment_subcategories (family_code, subfamily_code, segment_code)
  VALUES ('DTSTEMP', 'TS1O', 'dtstemp-oem'), ('DTSTEMP', 'TS1P', 'dtstemp-process')
  ON CONFLICT (family_code, subfamily_code) DO NOTHING;
END $dtstemp$;
