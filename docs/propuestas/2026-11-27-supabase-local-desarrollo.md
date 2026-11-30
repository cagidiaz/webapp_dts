# Proyecto pendiente: Supabase local para desarrollo

**Fecha:** 27 de noviembre de 2026. **Estado:** propuesta; no implementado.

## Objetivo

Disponer de una instalación local aislada de Supabase para ejecutar WebAPP dTS y probar funcionalidades con un usuario administrador, incluidas creaciones, ediciones y borrados, sin modificar los datos de producción. El entorno actual sigue conectado a producción mediante SSH hasta que se construya y valide esta alternativa.

## Alcance y decisiones pendientes

- Definir instalación, versiones compatibles con PostgreSQL 17 y recursos necesarios en Windows; inventariar Auth, API, base de datos, Storage y demás componentes realmente utilizados.
- Decidir el origen de los datos: datos sintéticos o copia autorizada y anonimizada. Determinar alcance, frecuencia, tratamiento de datos personales, usuarios y credenciales. Una copia no estará actualizada en tiempo real.
- Reproducir el esquema, funciones, vistas, roles y políticas RLS necesarios; verificar compatibilidad de extensiones, migraciones y dependencias sin ejecutar restauraciones sobre producción.
- Crear cuentas locales de prueba para administrador y otros roles; comprobar restricciones por vendedor y permisos de las vistas. La cuenta de administrador de la app y la cuenta PostgreSQL del backend son capas distintas.
- Identificar columnas de `contacts` propias de la aplicación y campos sincronizados de Business Central. Conservar las funcionalidades de edición legítimas y la protección de los datos de BC.
- Aislar frontend, backend, Auth, API, Storage y complementos de producción. Inventariar Microsoft/Outlook, n8n, correo y otras integraciones; sustituirlas por alternativas de prueba o desactivarlas explícitamente. No enviar correos ni ejecutar flujos productivos desde pruebas.
- Preparar configuración local separada, secretos fuera de Git y una forma clara de identificar el entorno y comprobar los destinos efectivos antes de iniciar. Adaptar el arranque para no abrir el túnel de producción al usar la instalación local.

## Fases propuestas

1. Inventario de dependencias y configuración efectiva, con plan de aislamiento y recuperación.
2. Preparación de instalación y datos autorizados en un entorno local separado.
3. Configuración del backend y frontend, usuarios de prueba y bloqueo de integraciones externas no autorizadas.
4. Validación de login, roles, cartera comercial, consultas y escrituras de CRM; comprobar que no hay conexiones a producción y que las pruebas sobreviven a reinicios.
5. Documentar arranque, parada, restauración y actualización; decidir cómo refrescar los datos sin perder trazabilidad.

## Criterios de aceptación

El entorno debe funcionar sin túnel a producción, mostrar de forma inequívoca que es local, permitir probar las operaciones autorizadas como administrador y evitar escrituras, correos o ejecuciones en servicios de producción. Validar también el aislamiento con usuarios no administradores. No iniciar la implantación ni copiar datos reales hasta resolver las decisiones anteriores y acordar el alcance.
