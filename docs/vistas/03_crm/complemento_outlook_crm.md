# 📬 Vista y Complemento: Add-in de Microsoft Outlook para CRM (OutlookAddinPage)

> **Entrega del 19/10/2026, pendiente de despliegue:** Outlook verificado para todos los perfiles activos con permiso CRM por rol. Sin listas por correo ni flags de piloto. Ajustes utiliza el ZIP Classic 1.1.0 y la vinculación de equipos. Véase «Uso general de Outlook verificado» al final; las secciones anteriores fechadas describen entregas históricas.

## 1. Propósito y Descripción General
El **Complemento de Outlook para dTS CRM** es una aplicación integrada dentro del panel lateral de Microsoft Outlook (compatible con Outlook Desktop, Outlook para Mac y Outlook Web).

Su función principal es permitir que los comerciales y gestores de cuentas registren correos electrónicos recibidos o enviados directamente en el CRM sin salir de Outlook, asociándolos automáticamente con:
1. El **Contacto** de la empresa.
2. La **Empresa / Cliente** en Business Central (limitado a su cartera comercial).
3. Una **Oferta Comercial viva (Quote)** existente en el CRM.
4. Una **Categoría comercial tipificada** (Petición de oferta, seguimiento, dudas técnicas, pedido confirmado, etc.).
5. Su **Identidad Inmutable Estable (`ImmutableId`)** en Microsoft Graph para garantizar aperturas futuras fiables y deterministas.

---

## 2. Ficheros y Rutas del Código
* **Componente Contenedor de Sesión:** [`frontend/src/pages/outlook-addin/OutlookAddinSession.tsx`](file:///c:/proyectos/webapp_dts/frontend/src/pages/outlook-addin/OutlookAddinSession.tsx)
* **Componente Principal Frontend:** [`frontend/src/pages/outlook-addin/OutlookAddinPage.tsx`](file:///c:/proyectos/webapp_dts/frontend/src/pages/outlook-addin/OutlookAddinPage.tsx)
* **API Client Frontend:** [`frontend/src/api/outlookAddin.ts`](file:///c:/proyectos/webapp_dts/frontend/src/api/outlookAddin.ts)
* **Controlador NestJS:** [`backend/src/modules/exchange-sync/outlook-addin.controller.ts`](file:///c:/proyectos/webapp_dts/backend/src/modules/exchange-sync/outlook-addin.controller.ts)
* **Servicio NestJS:** [`backend/src/modules/exchange-sync/outlook-addin.service.ts`](file:///c:/proyectos/webapp_dts/backend/src/modules/exchange-sync/outlook-addin.service.ts)
* **Control de Acceso y Cartera RBAC:** [`backend/src/modules/exchange-sync/outlook-addin-access.service.ts`](file:///c:/proyectos/webapp_dts/backend/src/modules/exchange-sync/outlook-addin-access.service.ts)
* **Servicio de Identidad Estable Graph:** [`backend/src/modules/exchange-sync/email-identity.service.ts`](file:///c:/proyectos/webapp_dts/backend/src/modules/exchange-sync/email-identity.service.ts)
* **Ruta de Carga del Panel:** `/outlook-addin`
* **Manifiesto XML de Office:** Fichero de configuración que registra el botón "Exportar a dTS CRM" en la cinta de opciones de Outlook.

---

## 3. Arquitectura y Ciclo de Vida del Add-in

### 3.1. Detección Dual de Entorno (Office.js vs Modo Standalone)
Para garantizar máxima robustez y facilidad de prueba:
* El componente detecta si se está ejecutando dentro del iframe de Microsoft Office (`window.Office?.context?.mailbox` o query string `_host_info`).
* **Dentro de Outlook:** El arranque HTML carga la librería oficial `https://appsforoffice.microsoft.com/lib/1/hosted/office.js` antes del acceso CRM; tras autenticarse, el contenido extrae los datos del elemento seleccionado en tiempo real (`item.subject`, `item.from`, `item.to`, `item.itemId`, `item.body.getAsync`).
* **Fuera de Outlook (Navegador normal):** Activa automáticamente un entorno de prueba simulado (*mock*) con datos de prueba realistas para permitir su depuración y diseño visual. **El modo vista previa bloquea el registro real** de correos para evitar crear registros ficticios en la base de datos de producción.

### 3.2. Autenticación Integrada y Aislamiento de Sesión (`OutlookAddinSession.tsx`)
* **Protección JWT por Endpoint:** Todas las rutas del controlador (`lookup`, `log`, `companies`, `contacts`, `quotes`) exigen autenticación con token JWT del CRM validado mediante `@UseGuards(JwtAuthGuard)`.
* **Manejo de Expiración en Iframe:** Si la sesión expira o no se comparten cookies entre Outlook y el navegador, el interceptor de `apiClient.ts` emite el evento `dts:outlook-session-expired`. El panel presenta un formulario de login embebido con branding corporativo sin expulsar ni redirigir al comercial fuera de Outlook (`window.location.href = '/login'`).

### 3.3. Control de Acceso y Ámbito de Cartera Comercial (RBAC)
* **Validación de Cartera (`customerScope`):**
  * Los comerciales con roles `VENTAS` u `OPERACIONES` solo pueden buscar clientes, seleccionar contactos y asociar ofertas que pertenezcan estrictamente a su código de comercial asignado (`salesperson_code`).
  * Los roles `ADMIN` y `DIRECCION` mantienen visión consolidada global del CRM, pero no obtienen acceso a buzones de correo de otros usuarios.
* **Integridad Cruzada:** Se valida que el contacto pertenezca a la empresa seleccionada y que la oferta comercial pertenezca al cliente y a la cartera autorizada antes de persistir cualquier actividad.

### 3.4. Proceso de Búsqueda y Coincidencia Automática (Lookup)
Al abrir el correo en el panel, el frontend llama a `POST /outlook-addin/lookup`:
1. **Búsqueda por Correo Exacto:** Consulta si el remitente existe en `contacts` dentro de la cartera del usuario. Si existe, recupera su ficha, empresa asociada y ofertas recientes.
2. **Búsqueda por Dominio de Correo:** Si el correo exacto no existe (ej. nuevo contacto de un cliente existente), analiza el dominio del remitente (ej. `@cliente.com`) y localiza empresas registradas con ese dominio dentro de su cartera autorizada.
3. **Búsqueda Manual Asistida:** Si no hay coincidencia automática, el comercial dispone de un buscador en tiempo real limitado a su cartera para seleccionar empresas, contactos existentes u ofertas.

En ambos recorridos, el selector lee número, fecha e importe de `sales_quotes` y obtiene la fase y la probabilidad del seguimiento en `crm_offer_followups`, relacionado por `document_no`. Una oferta sin fase se muestra como «Sin fase» y se puede vincular. Se mantiene el alcance comercial y el orden por fecha de oferta. El usuario confirmó el funcionamiento del complemento tras migrar esta lectura.

---

## 4. Tipologías y Categorización de Correos
El add-in clasifica el correo en las siguientes categorías comerciales oficiales:

| Código | Etiqueta | Icono / Propósito |
| :--- | :--- | :--- |
| `PETICION_OFERTA` | Petición de Oferta | Solicitud de cotización de cliente. |
| `SEGUIMIENTO_OFERTA` | Seguimiento de Oferta | Preguntas sobre estado de negociación o plazos. |
| `ENVIO_OFERTA` | Envío de Oferta | Envío formal de cotización económica. |
| `DUDA_CONSULTA` | Duda o Consulta | Cuestiones técnicas sobre instrumentación. |
| `REUNION_CONFERENCIA` | Reunión / Llamada | Acuerdos sobre demostraciones o llamadas. |
| `PEDIDO_CONFIRMADO` | Pedido Confirmado | Confirmación formal de adjudicación o compra. |
| `OTRO` | Otro Asunto | Comunicaciones generales. |

---

## 5. Limpieza Inteligente de Texto (`cleanBody`)
Los correos corporativos suelen incluir largos hilos citados ("De: ... Enviado el: ...") y firmas extensas con avisos legales y de privacidad.
* El add-in incluye la opción **"Limpiar firmas e hilos anteriores automáticamente"** (activada por defecto).
* El backend NestJS procesa el contenido mediante expresiones regulares inteligentes para extraer únicamente el mensaje actual, eliminando disclaimers de RGPD y firmas duplicadas, manteniendo el historial del CRM limpio y legible.

---

## 6. Persistencia e Identidad Estable (`ImmutableId`)
Al pulsar **"Registrar en dTS CRM"**:
1. Se inserta una actividad de tipo `EMAIL` en `crm_activities` y opcionalmente en el seguimiento comercial de ofertas.
2. **Transformación a Identidad Inmutable:** El backend toma el `exchangeItemId` (en formato `ewsId` devuelto por Office.js) y, mediante Microsoft Graph API (`/me/translateExchangeIds`), lo traduce a un `ImmutableId` binario estable que no cambia aunque el correo se mueva de carpeta en el buzón.
3. **Contrato de 7 Campos de Identidad:**
   * `exchange_tenant_id`: Tenant verificado de Microsoft 365.
   * `exchange_mailbox_id`: Identificador del buzón del comercial.
   * `exchange_immutable_id`: Identificador estable inmutable de Graph.
   * `exchange_item_id_type`: Tipo de ID recibido (`ewsId` / `restImmutableEntryId`).
   * `exchange_internet_message_id`: Cabecera estándar RFC 822 (`InternetMessageId`).
   * `exchange_resolution_status`: Estado determinista (`resolved`, `pending`, `not_found`, `access_denied`, `temporary_error`).
   * `exchange_resolved_at`: Timestamp de verificación de identidad.
4. **Control de Duplicados en Cartera:** La comprobación de duplicados evalúa `exchange_immutable_id` junto con el creador, cliente y contacto, evitando falsos duplicados cruzados entre diferentes comerciales o asociaciones comerciales independientes del mismo correo.
5. **Historial de la oferta:** Cuando existe un registro en `crm_offer_followups`, el correo también se refleja en `crm_offer_activities`. Registrar el correo conserva la fase y el resto del seguimiento de la oferta.

**Actualización 12/11/2026, pendiente de validación funcional:** la oferta seleccionada se guarda en los metadatos de `crm_activities`. Si existe seguimiento en `crm_offer_followups`, se registra además en `crm_offer_activities`. El complemento ya no escribe en `sales_quote_activities`; el correo sigue vinculado aunque no exista fila de seguimiento. No se modifica la fase de la oferta.

## 7. Relación con el componente Windows de apertura (15/10/2026)

El Add-in de Office registra el correo en el CRM; el componente Windows abre desde el CRM un mensaje ya registrado en Outlook Classic. Son instalaciones y permisos distintos: el ZIP de Classic no instala el Add-in, no cambia su manifiesto de Microsoft 365 y no necesita un certificado de firma de código.

La apertura exacta requiere una referencia verificada del propio buzón Microsoft 365, permisos CRM actuales y un equipo vinculado. Admin y Dirección pueden consultar actividades autorizadas, pero no abrir con su cuenta un mensaje del buzón privado de otro comercial. Los registros antiguos sin referencia verificable pueden necesitar recuperación o revinculación; no se resuelven automáticamente por asunto.

Las tablas `crm_outlook_devices` y `crm_outlook_requests` son exclusivas del componente Classic, no del registro del Add-in. Ya se ha comprobado su creación en Supabase; falta aceptar el circuito completo instalado. El modo vista previa del Add-in continúa bloqueando el registro real.

Véase [manual conjunto de instalación y vinculación](../../manual-instalacion-addin-outlook.md#7-instalador-interno-para-abrir-correos-en-outlook-classic).

## 8. Arranque de Outlook Web independiente de la sesión CRM (16/10/2026)

Se ha identificado una dependencia incorrecta: la carga dinámica de Office.js estaba dentro del contenido protegido por `OutlookAddinSession`. En un panel sin sesión CRM, el formulario de acceso impedía montar ese contenido y no se iniciaba la comunicación con Office. La corrección se ha desplegado y el usuario confirma que el complemento ya abre correctamente en Outlook Web el 16/10/2026.

`frontend/index.html` carga ahora `frontend/public/outlook-bootstrap.js` antes del módulo React. El arranque solo actúa en las rutas `/outlook-crm` y `/outlook-addin`; en host Office solicita inmediatamente `Office.onReady()` y guarda una promesa compartida. `main.tsx` espera esa preparación antes de renderizar la aplicación. No necesita sesión CRM, tokens ni consultas a base de datos. La autenticación continúa siendo obligatoria para registrar correos.

El arranque conserva y restaura `history.replaceState` y `history.pushState`, que Office.js puede alterar, para mantener React Router. Las páginas normales y `/outlook-classic` no cargan Office.js. La vista previa abierta directamente fuera de Office sigue siendo simulada; un fallo de inicialización dentro del host no se convierte en datos simulados. Los errores de descarga o espera muestran una indicación y permiten reintentar, con espera máxima de 15 segundos.

La página estática heredada `/outlook-addin/index.html` solicita también `Office.onReady()` inmediatamente después del script de Office, antes de las demás dependencias. No se cambia el manifiesto ni los identificadores de los complementos; este ajuste no requiere reinstalar el componente Classic ni ejecutar SQL.

Verificación: prueba de arranque con host simulado sin sesión CRM, restauración de History API, aislamiento de vista previa y rutas normales, errores de descarga y timeout. Backend y frontend deben compilar antes de entregar. El usuario ha confirmado la apertura real del panel Web después del despliegue.

Referencias oficiales: [inicialización de Office](https://learn.microsoft.com/en-us/office/dev/add-ins/develop/initialize-add-in) y [integración con frameworks e History API](https://learn.microsoft.com/en-us/office/dev/add-ins/develop/connect-to-javascript-frameworks).

## 10. Captura de nombres de adjuntos (16/10/2026)

**Estado:** implementado y comprobado automáticamente; captura y visualización de nombres confirmadas por el usuario con un correo real el 16/10/2026. Ambos paneles cargan `/email-attachment-metadata.js`. El helper obtiene metadatos de `item.attachments` en lectura o `getAttachmentsAsync` en redacción cuando está disponible (espera máxima de 3 segundos). Un fallo no impide registrar el correo: se guarda estado unavailable. Si cambia el mensaje seleccionado se cancela el registro y se pide volver a abrir el panel, para no mezclar cuerpo, asociación y adjuntos de dos correos.

El panel React envía `emailAttachments` opcional a `POST /outlook-addin/log-email`. El panel estático usa también esa ruta autorizada y con control de duplicados cuando el correo tiene ID y usuario de buzón; los elementos sin guardar mantienen `POST /crm-activities`, compatible con redacción. Esta ruta sin ID conserva su comportamiento anterior y no ofrece deduplicación por identidad ni conciliación del envío. Los correos guardados repetidos no sustituyen la fotografía ya registrada. No se enriquece el histórico automáticamente.

El backend normaliza mediante `email-attachments.ts`: versión 1, estados complete/partial/pending/unavailable, origen office/graph/crm, fecha de captura servidor, lista acotada y total conocido o null. Solo persiste nombre y tamaño válido; descarta cualquier campo adicional (tokens, URLs, bytes, IDs). Admite clientes anteriores que omitan el bloque. La validación de DTO rechaza un bloque de tipo array.

Los borradores nuevos de `createDraftFromCrm` incorporan un marcador pending. Una vez enviados, el proceso de conciliación que ya existe resuelve la identidad exacta y pide a Graph únicamente `name,size,isInline`, con hasta cuatro páginas y 100 nombres persistidos. Las páginas siguientes deben mantener host, mensaje y proyección; nunca se solicita `/value` ni contenido binario. Si falla esta consulta, la identidad puede confirmarse igualmente y la captura queda unavailable. La transición y el cambio de la clave JSON se confirman en una transacción. Las ediciones de categoría/oferta combinan solo las claves afectadas y no sobrescriben el bloque.

No hay nuevo planificador, recuperación de históricos, SQL, tablas ni cambios en manifiestos o permisos Microsoft. No hay llamadas Graph al pintar tarjetas. La distribución Classic 1.1.0 ya instalada sigue siendo válida.

**Despliegue:** publicar backend compatible antes que frontend; volver a abrir el panel del complemento para cargar el script nuevo. Comprobar correo nuevo con PDF/Excel en Classic y Web, enviado/recibido, firma incrustada, nombres repetidos, expansión y conservación al editar. Ver el [plan y registro de ejecución](../../propuestas/2026-10-16-plan-nombres-adjuntos-correos-crm.md).

### Referencias operativas de esta entrega

El usuario confirmó que, al sincronizar un correo real con adjuntos, los nombres se muestran correctamente. Esta verificación no detalla el cliente Outlook ni todos los casos de la matriz. [Guía técnica de adjuntos y diagnóstico](../../guia-integracion-outlook-exchange.md#7-nombres-de-adjuntos-en-el-crm) y [procedimiento de despliegue y aceptación](../../manual-instalacion-addin-outlook.md#10-nombres-de-adjuntos-actualización-del-registro). La corrección de arranque Web y las respuestas de la entrega anterior ya fueron confirmadas por el usuario en producción.

### Verificación real comunicada el 16/10/2026

El usuario indicó: «he probado sincronizar un correo con adjuntos y los muestra perfectamente, esa funcionalidad ya esta verificada». Queda registrada la captura y visualización correcta de los nombres para el correo probado. No se especificó si se utilizó Classic o Web, si era enviado o recibido, ni se confirmó individualmente la matriz completa (ambas pestañas, expansión, modos claro/oscuro, incrustados o conciliación de borradores).

La corrección del borrado exclusivo del CRM y los contadores de tipología por oferta son cambios posteriores independientes: su verificación real sigue pendiente de confirmación. No se inicia ninguna recuperación histórica ni se modifica ningún registro por esta actualización documental.

## Uso general de Outlook verificado (19/10/2026)

**Entrega preparada para desplegar y validar.** Se retira el fallback antiguo de apertura y el configurador `dts-mail` de Ajustes y de las descargas públicas. Abrir un mensaje concreto, Responder y Responder a todos utilizan siempre la identidad verificada: Microsoft Graph en Web y componente `dts-outlook` en Classic. Si falta una identidad o un equipo vinculado, se explica el problema y se ofrece la configuración o Web; no se busca otro mensaje por asunto.

La búsqueda de conversaciones se conserva como **«Buscar conversación en Outlook Web»**, independiente de la preferencia Classic/Web. Copiar datos de búsqueda continúa disponible. La redacción de correos nuevos y los eventos de calendario conservan sus flujos existentes; no son el fallback antiguo de apertura de mensajes.

Ajustes descarga **`/downloads/outlook-classic/OutlookClassic.zip`**, versión **1.1.0**, cuando su metadata está publicada, y enlaza a **`/outlook-classic`** para vincular, revisar o revocar equipos propios. Extraer el ZIP completo y ejecutar `Instalar_Outlook_dTS.bat` con el usuario Windows habitual, sin administrador. Si el componente ya estaba instalado y la base restaurada perdió el vínculo, usar `Vincular_Outlook_dTS.bat`. El ejecutable no cambia en esta entrega; no es necesario reinstalar un componente 1.1.0 que funciona y conserva su vínculo.

El acceso se administra mediante los permisos de rol ya existentes para CRM/Contactos y los perfiles activos. No hay excepciones por correo electrónico. Las antiguas variables `CRM_EMAIL_IDENTITY_ENABLED`, `CRM_EMAIL_IDENTITY_EMAILS`, `CRM_OUTLOOK_CLASSIC_ENABLED` y `CRM_EMAIL_REPLY_ENABLED` dejan de controlar el flujo; pueden retirarse de Dokploy al desplegar. No alteran ya la disponibilidad aunque conserven valores antiguos. Se mantienen OAuth por usuario, pertenencia al buzón y cartera, firma de solicitudes, versión compatible del componente y vinculación/revocación de cada equipo. Los permisos se revisan en backend en cada operación.

**Despliegue:** publicar backend y frontend de esta entrega, recargar la app y comprobar perfil activo/rol, apertura Web/Classic, respuestas, descarga del ZIP y búsqueda Web. No requiere SQL adicional si ya están recuperados el esquema de identidad, las tablas Classic y `action`. No se modifica ninguna tabla sincronizada desde BC ni se inicia recuperación histórica. Tras desplegar, comprobar también que denegar el permiso de CRM por rol impide las operaciones aunque el equipo permanezca vinculado.


### Conclusiones y color de los eventos en Outlook — 21/10/2026

Al guardar conclusiones no vacías, el CRM completa la actividad. En **Visita a Cliente**, al finalizar o reabrir se prepara una actualización exclusiva de la categoría en Outlook; las conclusiones permanecen en el CRM. La ausencia de avisos al contacto está pendiente de prueba real. En otras actividades la sincronización depende del tipo; en videollamadas las conclusiones no se incluyen en el cuerpo público. Los correos EMAIL no se exportan como eventos.

Si se guarda otra modificación mientras se está enviando la anterior, se conserva y se envía una nueva lectura de los datos al finalizar. Los errores de permisos, categorías o actualización ya no se ocultan como sincronización correcta. Sin cuenta o calendario habilitado se conserva el estado de falta de conexión.

La sincronización habitual de Outlook/CRM vuelve a intentar hasta 20 actualizaciones pendientes, fallidas o sin conexión de eventos ya vinculados. No crea otra convocatoria para sustituir un evento cuya actualización falló. Una lectura desde Outlook no confirma que los cambios del CRM hayan llegado al calendario ni borra un envío pendiente. Si detecta una categoría distinta de la esperada en un evento CRM, registra `out_of_sync`; este estado histórico no dispara reparaciones masivas.

**Comprobación pendiente:** reiniciar la app local, finalizar una visita con invitación o registrar conclusiones y comprobar que quedan en el CRM y el contacto no recibe ninguna actualización. Separar la edición de fecha, hora, ubicación o invitados del cierre: guardar primero la convocatoria y después la finalización. Cambiar la convocatoria puede avisar a los invitados.

Las pruebas automatizadas comprueban concurrencia, estados, reintentos y errores de Microsoft Graph. La aceptación real en Outlook queda pendiente de esa comprobación del usuario. No se ha realizado una reparación masiva ni modificado tablas de Business Central. No se necesita SQL adicional.


### Convocatorias con varios invitados — 21/10/2026

En la ficha de un contacto de cliente, **Eventos → Nueva actividad** permite configurar invitados para **Visita a Cliente** y **Videollamada**. Los mismos campos están disponibles al editar estas actividades desde la ficha, agenda o resumen inicial. Esta selección de contactos de empresa corresponde a actividades de cliente; no modifica el formulario de prospectos sin cliente BC.

1. Elegir el tipo, título, fecha y hora. En las visitas, indicar la dirección.
2. La casilla **Enviar invitación al contacto** aparece activada al crear una visita o videollamada. El contacto de la ficha se selecciona si tiene email válido. Desactivarla permite un apunte personal sin invitados.
3. En **Contactos invitados de la empresa**, seleccionar o deseleccionar destinatarios. Solo se ofrecen contactos de esa empresa y los que carecen de email válido no pueden añadirse. El servidor vuelve a verificar empresa y cartera.
4. Solo en **Videollamada**, utilizar **Otros invitados** para escribir emails externos. Confirmar con Enter o Añadir; también se admiten direcciones separadas por coma, punto y coma o espacios. Cada dirección se puede quitar. Se validan y se eliminan duplicados al preparar la convocatoria. No se crean contactos nuevos.
5. Elegir duración (60 minutos por defecto) y escribir el **Mensaje para los invitados**. Este es el contenido externo. La descripción y las conclusiones son internas y no se envían.
6. Guardar. El backend sincroniza una sola convocatoria con todos los invitados; las videollamadas incluyen Teams y las visitas no. Es necesario tener Microsoft 365 conectado y la sincronización de calendario habilitada. El contacto decide si acepta y su proveedor determina cómo incorpora el evento al calendario.
7. Al editar fecha, mensaje, ubicación o participantes se actualiza el mismo evento. Al retirar invitados o borrar la actividad vinculada, Outlook gestiona las actualizaciones/cancelaciones. Desactivar el envío en una actividad ya invitada retira sus asistentes. Los participantes pueden ver a los demás invitados.

**Privacidad y finalización:** al completar o reabrir una visita se actualiza exclusivamente la categoría del calendario del comercial; las conclusiones permanecen en el CRM. La ausencia de avisos al contacto está pendiente de prueba real. En videollamadas, las conclusiones no se incluyen en el cuerpo externo. Las actualizaciones evitan reenviar campos que no han cambiado y preservan el bloque generado por Teams. En eventos antiguos, si no se identifica de forma segura dicho bloque, se deja un fallo de sincronización para revisión en lugar de sobrescribirlo o compartir notas antiguas. No se ha reparado ni enviado ninguna convocatoria real durante estas pruebas.

**Datos y permisos:** la configuración y la lista resuelta se guardan en `crm_activities.attendees.calendarInvitation`. La fusión conserva el resto del JSON. No se necesitan tablas, columnas ni SQL nuevos. Los contactos y clientes de Business Central se consultan en solo lectura. Solo el propietario o Admin puede cambiar invitados; se mantiene la comprobación de cartera para el comercial.

**Prueba real pendiente:** crear una visita con dos contactos, comprobar convocatoria sin Teams; crear una videollamada con contactos y un email externo, comprobar enlace y recepción; añadir/quitar participantes y reprogramar; completar con una conclusión interna y verificar que no llega al destinatario. Comprobar también el modo sin invitación y los estilos claro/oscuro.
