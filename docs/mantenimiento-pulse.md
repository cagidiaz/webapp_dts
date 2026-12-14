# Mantenimiento navideño de PULSE

Para ver la animación abre `frontend/public/mantenimiento/index.html` en el navegador. La carpeta se puede servir de forma independiente. La URL estática siempre muestra la escena, incluso para administradores.

## Uso

Con un usuario ADMIN, entra en **Configuración → Ajustes Generales → Modo mantenimiento**. Usa **Vista previa** para revisar la escena sin activar el aviso. Enciende el interruptor y confirma para activar. Apágalo para recuperar el acceso. Avisa antes a los usuarios para que guarden su trabajo.

Las pestañas visibles consultan el estado cada 15 segundos y al volver al primer plano. Si la consulta falla conservan el último estado conocido. Si aún no hay datos, permiten el acceso normal. La configuración muestra un error y deshabilita el interruptor mientras no pueda confirmar el estado.

## Instalación inicial

Antes del despliegue aplica una vez [pulse_maintenance.sql](../backend/prisma/migrations/pulse_maintenance.sql) en la base de destino con el propietario del backend. El usuario de conexión de Prisma necesita USAGE en el esquema y SELECT, INSERT y UPDATE en la tabla. El esquema interno debe permanecer fuera de los esquemas publicados en Supabase.

El backend separa los valores según `PULSE_ENVIRONMENT`, con `NODE_ENV` como alternativa y `development` por defecto. Si se comparte base entre instalaciones, usa un valor distinto para cada una y el mismo para las réplicas de una instalación. Sin fila guardada el modo está desactivado. Despliega frontend y backend juntos. Después, cambiar el estado no requiere recompilar.

En la aplicación, el inicio de sesión sigue disponible. Tras cargar el perfil, ADMIN y DIRECCION conservan sus permisos habituales. El resto ve la escena y puede cerrar sesión. Outlook queda fuera de este cambio.

La vista web no bloquea la API ni suspende trabajos en segundo plano. La excepción requiere que la aplicación y la autenticación funcionen. Si se detiene el servidor de PULSE, para mantener el aviso hay que servir la carpeta estática desde otro servidor, sin distinción de roles.

## Validación local del 14/12/2026

El usuario confirmó la ejecución del SQL en Supabase y probó el interruptor con ADMIN y la vista de mantenimiento con VENTAS en `localhost`. La prueba usó el entorno `local-f970` y quedó desactivado al finalizar.

El acceso de DIRECCIÓN se comprobó con un perfil simulado. Queda pendiente su comprobación con una cuenta real y el despliegue de la funcionalidad en producción.

Consulta la [vista de Ajustes Generales](vistas/06_administracion_configuracion/ajustes_generales.md#modo-mantenimiento-de-pulse) y el [manual de usuario](manual-usuario.md#modo-mantenimiento-de-pulse).
