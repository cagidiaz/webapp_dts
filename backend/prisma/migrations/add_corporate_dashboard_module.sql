BEGIN;

INSERT INTO public.modules (name, route_path, is_active)
SELECT 'Panel Corporativo', '/corporate', true
WHERE NOT EXISTS (SELECT 1 FROM public.modules WHERE route_path = '/corporate');

INSERT INTO public.role_modules (role_id, module_id, can_view)
SELECT role.id, module.id, upper(role.name) IN ('ADMIN', 'DIRECCION')
FROM public.roles role
CROSS JOIN public.modules module
WHERE module.route_path = '/corporate'
ON CONFLICT (role_id, module_id) DO NOTHING;

COMMIT;
