import { mergePublicCalendarBody } from './calendar-public-body';
import { Injectable, Logger, BadRequestException, InternalServerErrorException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../prisma/prisma.service';

// PidTagMessageLocaleId determines Content-Language and iCalendar LANGUAGE.
// LCID 3082 = Spanish (Spain); mailbox language alone does not set item language.
// https://learn.microsoft.com/en-us/openspecs/exchange_server_protocols/ms-oxcmail/4c30333f-b3c8-489d-a78e-f4072a15c74f
const SPANISH_INVITATION_LOCALE = { id: 'Integer 0x3FF1', value: '3082' };

export interface CalendarEventPayload {
  transactionId?: string;
  publicInvitation?: boolean;
  title: string;
  description?: string;
  startDate: string; // ISO String o YYYY-MM-DD
  endDate?: string;
  timeScheduled?: string; // HH:mm
  isAllDay?: boolean;
  location?: string;
  isOnlineMeeting?: boolean;
  attendees?: { email: string; name?: string }[];
  categories?: string[];
}

export interface SendMailPayload {
  to: string[];
  cc?: string[];
  bcc?: string[];
  subject: string;
  body: string;
  isHtml?: boolean;
  saveToSentItems?: boolean;
}

@Injectable()
export class MicrosoftGraphService {
  private readonly logger = new Logger(MicrosoftGraphService.name);
  private readonly clientId: string;
  private readonly clientSecret: string;
  private readonly tenantId: string;
  private readonly defaultRedirectUri: string;

  constructor(
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    const rawClientId = this.configService.get<string>('AZURE_CLIENT_ID') || process.env.AZURE_CLIENT_ID || '';
    const rawSecret = this.configService.get<string>('AZURE_CLIENT_SECRET') || process.env.AZURE_CLIENT_SECRET || '';
    const rawTenant = this.configService.get<string>('AZURE_TENANT_ID') || process.env.AZURE_TENANT_ID || 'common';
    const rawRedirect = this.configService.get<string>('EXCHANGE_REDIRECT_URI') || process.env.EXCHANGE_REDIRECT_URI || 'http://localhost:5173/crm?exchange_auth=callback';

    this.clientId = rawClientId.replace(/^["']|["']$/g, '').trim();
    this.clientSecret = rawSecret.replace(/^["']|["']$/g, '').trim();
    this.tenantId = rawTenant.replace(/^["']|["']$/g, '').trim();
    this.defaultRedirectUri = rawRedirect.replace(/^["']|["']$/g, '').trim();

    if (this.clientId) {
      this.logger.log(`MicrosoftGraphService configurado con Client ID: ${this.clientId.substring(0, 8)}... (Tenant: ${this.tenantId})`);
    } else {
      this.logger.warn('MicrosoftGraphService: AZURE_CLIENT_ID no está definido en las variables de entorno.');
    }
  }

  /**
   * Genera la URL de autorización OAuth 2.0 para que el empleado conecte su cuenta de Microsoft 365 / Exchange.
   */
  getAuthorizationUrl(userId: string, customRedirectUri?: string): string {
    if (!this.clientId) {
      throw new BadRequestException(
        'La integración con Microsoft 365 no está configurada en el servidor: falta la variable AZURE_CLIENT_ID en el archivo .env.',
      );
    }

    const redirectUri = customRedirectUri || this.defaultRedirectUri;
    const scopes = [
      'openid',
      'profile',
      'email',
      'offline_access',
      'User.Read',
      'Calendars.ReadWrite',
      'MailboxSettings.ReadWrite',
      'Mail.ReadWrite',
      'Mail.Send',
    ].join(' ');

    const params = new URLSearchParams({
      client_id: this.clientId,
      response_type: 'code',
      redirect_uri: redirectUri,
      response_mode: 'query',
      scope: scopes,
      state: userId,
      prompt: 'select_account',
    });

    return `https://login.microsoftonline.com/${this.tenantId}/oauth2/v2.0/authorize?${params.toString()}`;
  }

  /**
   * Intercambia el código de autorización por tokens de acceso y actualización (OAuth 2.0 PKCE / Code Grant).
   */
  async acquireTokenByCode(code: string, customRedirectUri?: string) {
    const redirectUri = customRedirectUri || this.defaultRedirectUri;
    const tokenEndpoint = `https://login.microsoftonline.com/${this.tenantId}/oauth2/v2.0/token`;

    const bodyParams = new URLSearchParams({
      client_id: this.clientId,
      client_secret: this.clientSecret,
      grant_type: 'authorization_code',
      code,
      redirect_uri: redirectUri,
      scope: 'openid profile email offline_access User.Read Calendars.ReadWrite MailboxSettings.ReadWrite Mail.ReadWrite Mail.Send',
    });

    const response = await fetch(tokenEndpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: bodyParams.toString(),
    });

    if (!response.ok) {
      const errorText = await response.text();
      this.logger.error(`Error al canjear código por tokens de Microsoft: ${errorText}`);
      let detail = errorText;
      try {
        const json = JSON.parse(errorText);
        detail = json.error_description || json.error || errorText;
      } catch {}
      throw new BadRequestException(`No se pudo autenticar con Microsoft Exchange: ${detail}`);
    }

    const tokenData = await response.json();

    // Obtener información del perfil del usuario de Microsoft Graph
    const userProfileResponse = await fetch('https://graph.microsoft.com/v1.0/me', {
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`,
      },
    });

    let msUserProfile = { id: '', mail: '', userPrincipalName: '', displayName: '' };
    if (userProfileResponse.ok) {
      msUserProfile = await userProfileResponse.json();
    }

    const expiresAt = new Date(Date.now() + (tokenData.expires_in || 3600) * 1000);

    return {
      accessToken: tokenData.access_token as string,
      refreshToken: tokenData.refresh_token as string,
      expiresAt,
      email: msUserProfile.mail || msUserProfile.userPrincipalName,
      microsoftUserId: msUserProfile.id,
      displayName: msUserProfile.displayName,
    };
  }

  /**
   * Obtiene un access_token válido para el usuario, renovándolo automáticamente si ha expirado.
   */
  async getValidAccessToken(userId: string): Promise<string | null> {
    const account = await this.prisma.user_exchange_accounts.findUnique({
      where: { user_id: userId },
    });

    if (!account) {
      return null;
    }

    // Si la cuenta requiere consentimiento o re-autenticación interactiva, no reintentar automáticamente
    if (account.access_token === 'CONSENT_REQUIRED' || account.access_token === 'AUTH_REQUIRED') {
      return null;
    }

    // Si el token expira en menos de 5 minutos, refrescarlo
    const fiveMinutes = 5 * 60 * 1000;
    const isExpired = new Date(account.token_expires_at).getTime() - Date.now() < fiveMinutes;

    if (!isExpired) {
      return account.access_token;
    }

    // Refrescar token
    try {
      this.logger.log(`Refrescando access_token de Microsoft para el usuario: ${userId}`);
      const tokenEndpoint = `https://login.microsoftonline.com/${this.tenantId}/oauth2/v2.0/token`;

      const bodyParams = new URLSearchParams({
        client_id: this.clientId,
        client_secret: this.clientSecret,
        grant_type: 'refresh_token',
        refresh_token: account.refresh_token,
        scope: 'openid profile email offline_access User.Read Calendars.ReadWrite MailboxSettings.ReadWrite Mail.ReadWrite Mail.Send',
      });

      const response = await fetch(tokenEndpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: bodyParams.toString(),
      });

      if (!response.ok) {
        const errorText = await response.text();

        // Si Microsoft responde que se requiere consentimiento interactivo (AADSTS65001) o el grant es inválido
        if (
          errorText.includes('invalid_grant') ||
          errorText.includes('consent_required') ||
          errorText.includes('AADSTS65001')
        ) {
          this.logger.warn(
            `La sesión de Microsoft 365 para el usuario ${userId} ha caducado o requiere consentimiento interactivo (AADSTS65001 / consent_required). Se desactiva la renovación en segundo plano hasta que el usuario vuelva a conectar su cuenta en la WebApp.`
          );

          // Marcamos el token como CONSENT_REQUIRED y posponemos la expiración para detener el bucle infinito de reintentos
          await this.prisma.user_exchange_accounts.update({
            where: { user_id: userId },
            data: {
              access_token: 'CONSENT_REQUIRED',
              token_expires_at: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
              updated_at: new Date(),
            },
          }).catch(() => {});

          return null;
        }

        this.logger.error(`Error al refrescar token de Microsoft: ${errorText}`);
        return null;
      }

      const tokenData = await response.json();
      const newExpiresAt = new Date(Date.now() + (tokenData.expires_in || 3600) * 1000);

      await this.prisma.user_exchange_accounts.update({
        where: { user_id: userId },
        data: {
          access_token: tokenData.access_token,
          refresh_token: tokenData.refresh_token || account.refresh_token,
          token_expires_at: newExpiresAt,
          updated_at: new Date(),
        },
      });

      return tokenData.access_token;
    } catch (err) {
      this.logger.error(`Excepción al refrescar token de Microsoft para ${userId}:`, err);
      return null;
    }
  }

  /**
   * Asegura que las categorías maestras "dTS CRM" (preset7 - Azul dTS) y "dTS CRM - Completado" (preset4 - Verde éxito)
   * estén creadas en Outlook para que los eventos sincronizados aparezcan coloreados en el calendario según su estado.
   */
  async ensureDtsCategory(userId: string): Promise<void> {
    await this.ensureDtsCategories(userId);
  }

  async ensureDtsCategories(userId: string): Promise<void> {
    const categoriesToEnsure = [
      { name: 'dTS CRM', color: 'preset7' }, // Azul corporativo dTS (#003E51)
      { name: 'dTS CRM - Completado', color: 'preset4' }, // Verde esmeralda (#107c41 / Green)
    ];

    const accessToken = await this.getValidAccessToken(userId);
    if (!accessToken) throw new Error('Conexión de Outlook no disponible para configurar categorías.');

    try {
      const listRes = await fetch('https://graph.microsoft.com/v1.0/me/outlook/masterCategories', {
        headers: { Authorization: `Bearer ${accessToken}` },
      });

      if (!listRes.ok) throw new Error(`Outlook rechazó consultar categorías (HTTP ${listRes.status}).`);
      if (listRes.ok) {
        const data = await listRes.json();
        const existingList = data.value || [];

        for (const cat of categoriesToEnsure) {
          const existing = existingList.find(
            (c: any) => c.displayName?.toLowerCase().trim() === cat.name.toLowerCase().trim(),
          );

          if (!existing) {
            const createRes = await fetch('https://graph.microsoft.com/v1.0/me/outlook/masterCategories', {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${accessToken}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                displayName: cat.name,
                color: cat.color,
              }),
            });
            if (!createRes.ok) throw new Error(`Outlook rechazó crear la categoría (HTTP ${createRes.status}).`);
            if (createRes.ok) {
              this.logger.log(`Categoría "${cat.name}" (${cat.color}) registrada exitosamente en Outlook para ${userId}`);
            }
          } else if (existing.color !== cat.color) {
            const patchRes = await fetch(`https://graph.microsoft.com/v1.0/me/outlook/masterCategories/${existing.id}`, {
              method: 'PATCH',
              headers: {
                Authorization: `Bearer ${accessToken}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({ color: cat.color }),
            });
            if (!patchRes.ok) throw new Error(`Outlook rechazó actualizar la categoría (HTTP ${patchRes.status}).`);
            this.logger.log(`Categoría "${cat.name}" actualizada a ${cat.color} para ${userId}`);
          }
        }
      }
    } catch (error) {
      this.logger.warn(`No se pudieron asegurar las categorías de Outlook para ${userId}:`, error);
      throw error;
    }
  }

  /**
   * Crea un evento en el calendario de Outlook del usuario mediante Microsoft Graph.
   */
  async createCalendarEvent(userId: string, eventData: CalendarEventPayload) {
    const accessToken = await this.getValidAccessToken(userId);
    if (!accessToken) {
      this.logger.warn(`No hay cuenta de Exchange conectada para el usuario ${userId}`);
      return null;
    }

    // Asegurar categoría maestra de color en Outlook
    await this.ensureDtsCategory(userId);

    let startDateTime = eventData.startDate;
    let endDateTime = eventData.endDate || eventData.startDate;

    if (eventData.timeScheduled && !startDateTime.includes('T')) {
      startDateTime = `${eventData.startDate}T${eventData.timeScheduled}:00`;
      // Por defecto 1 hora de duración si no se especifica fin
      const [h, m] = eventData.timeScheduled.split(':').map(Number);
      const endHour = (h + 1).toString().padStart(2, '0');
      endDateTime = `${eventData.startDate}T${endHour}:${m.toString().padStart(2, '0')}:00`;
    } else if (!startDateTime.includes('T')) {
      startDateTime = `${eventData.startDate}T09:00:00`;
      endDateTime = `${eventData.startDate}T10:00:00`;
    }

    const payload: any = {
      subject: eventData.title,
      ...(eventData.publicInvitation ? { singleValueExtendedProperties: [{ ...SPANISH_INVITATION_LOCALE }] } : {}),
      ...(eventData.transactionId ? { transactionId: eventData.transactionId } : {}),
      categories: eventData.categories && eventData.categories.length > 0 ? eventData.categories : ['dTS CRM'],
      body: {
        contentType: 'HTML',
        content: eventData.description || `<p>${eventData.title}</p>`,
      },
      start: {
        dateTime: startDateTime,
        timeZone: 'Europe/Madrid',
      },
      end: {
        dateTime: endDateTime,
        timeZone: 'Europe/Madrid',
      },
      isAllDay: eventData.isAllDay || false,
    };

    if (eventData.location) {
      payload.location = {
        displayName: eventData.location,
      };
    }

    if (eventData.isOnlineMeeting) {
      payload.isOnlineMeeting = true;
      payload.onlineMeetingProvider = 'teamsForBusiness';
    }

    if (eventData.attendees && eventData.attendees.length > 0) {
      payload.attendees = eventData.attendees.map((att) => ({
        emailAddress: {
          address: att.email,
          name: att.name || att.email,
        },
        type: 'required',
      }));
    }

    const response = await fetch('https://graph.microsoft.com/v1.0/me/events', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const errorText = await response.text();
      this.logger.error(`Error al crear evento en Microsoft Graph: ${errorText}`);
      throw new InternalServerErrorException(`Error de Microsoft Graph: ${errorText}`);
    }

    const createdEvent = await response.json();
    return {
      id: createdEvent.id as string,
      changeKey: createdEvent.changeKey as string,
      webLink: createdEvent.webLink as string,
      onlineMeetingUrl: createdEvent.onlineMeeting?.joinUrl as string | undefined,
    };
  }

  /**
   * Actualiza un evento existente en el calendario de Outlook.
   */
  async updateCalendarCategoryOnly(userId: string, eventId: string, completed: boolean) {
    const accessToken = await this.getValidAccessToken(userId);
    if (!accessToken) throw new Error('Conexión de Outlook no disponible para actualizar el color.');
    await this.ensureDtsCategory(userId);
    const url = `https://graph.microsoft.com/v1.0/me/events/${encodeURIComponent(eventId)}`;
    const current = await fetch(`${url}?$select=categories`, { headers: { Authorization: `Bearer ${accessToken}` } });
    if (!current.ok) throw new Error(`No se pudieron consultar las categorías (HTTP ${current.status}).`);
    const event = await current.json();
    const currentCategories: string[] = event.categories || [];
    const categories = [...new Set([...currentCategories.filter(name => !['dTS CRM', 'dTS CRM - Completado'].includes(name)), completed ? 'dTS CRM - Completado' : 'dTS CRM'])];
    if (categories.length === currentCategories.length && categories.every(name => currentCategories.includes(name))) return;
    const result = await fetch(url, { method: 'PATCH', headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ categories }) });
    if (!result.ok) throw new Error(`Outlook rechazó actualizar el color (HTTP ${result.status}).`);
  }

  async updateCalendarEvent(userId: string, eventId: string, eventData: Partial<CalendarEventPayload>) {
    const accessToken = await this.getValidAccessToken(userId);
    if (!accessToken) throw new Error('Conexión de Outlook no disponible para actualizar el evento.');

    // Asegurar categoría maestra de color en Outlook
    await this.ensureDtsCategory(userId);

    const payload: any = {};
    if (eventData.categories !== undefined) {
      payload.categories = eventData.categories;
    } else {
      payload.categories = ['dTS CRM'];
    }
    if (eventData.title !== undefined) payload.subject = eventData.title;
    if (eventData.description !== undefined) {
      payload.body = {
        contentType: 'HTML',
        content: eventData.description,
      };
    }

    if (eventData.startDate) {
      let startDateTime = eventData.startDate;
      let endDateTime = eventData.endDate || eventData.startDate;

      if (eventData.timeScheduled && !startDateTime.includes('T')) {
        startDateTime = `${eventData.startDate}T${eventData.timeScheduled}:00`;
        const [h, m] = eventData.timeScheduled.split(':').map(Number);
        const endHour = (h + 1).toString().padStart(2, '0');
        endDateTime = `${eventData.startDate}T${endHour}:${m.toString().padStart(2, '0')}:00`;
      }

      payload.start = { dateTime: startDateTime, timeZone: 'Europe/Madrid' };
      payload.end = { dateTime: endDateTime, timeZone: 'Europe/Madrid' };
    }

    if (eventData.location !== undefined) {
      payload.location = { displayName: eventData.location };
    }

    if (eventData.attendees !== undefined) {
      payload.attendees = eventData.attendees.map((att) => ({
        emailAddress: { address: att.email, name: att.name || att.email },
        type: 'required',
      }));
    }

    if (eventData.publicInvitation) {
      const currentRes = await fetch(`https://graph.microsoft.com/v1.0/me/events/${encodeURIComponent(eventId)}?$select=body,isOnlineMeeting,onlineMeeting,subject,start,end,location,attendees,categories`, {
        headers: { Authorization: `Bearer ${accessToken}`, Prefer: 'outlook.timezone="Europe/Madrid"' },
      });
      if (!currentRes.ok) throw new Error(`No se pudo comprobar la convocatoria existente (HTTP ${currentRes.status}).`);
      const current = await currentRes.json();
      if (payload.body) {
        payload.body.content = mergePublicCalendarBody(current.body?.content || '', payload.body.content, !!current.isOnlineMeeting, current.onlineMeeting?.joinUrl);
        if (payload.body.content === current.body?.content) delete payload.body;
      }
      if (payload.subject === current.subject) delete payload.subject;
      if (payload.location?.displayName === (current.location?.displayName || '')) delete payload.location;
      if (payload.start?.dateTime === current.start?.dateTime?.slice(0, 19) && payload.end?.dateTime === current.end?.dateTime?.slice(0, 19)) { delete payload.start; delete payload.end; }
      const emails = (items: any[]) => items.map(item => String(item.emailAddress?.address || '').toLowerCase()).sort().join(';');
      if (payload.attendees && emails(payload.attendees) === emails(current.attendees || [])) delete payload.attendees;
      // Conservar categorías personales y cambiar únicamente el estado CRM del organizador.
      payload.categories = [...new Set([...(current.categories || []).filter((name: string) => !['dTS CRM', 'dTS CRM - Completado'].includes(name)), ...(payload.categories || [])])];
      // Only stamp locale when updating the public invitation. Completing an
      // activity must remain a categories-only patch without sending an update.
      if (['subject', 'body', 'start', 'end', 'location', 'attendees'].some(key => key in payload)) {
        payload.singleValueExtendedProperties = [{ ...SPANISH_INVITATION_LOCALE }];
      }
    }

    const response = await fetch(`https://graph.microsoft.com/v1.0/me/events/${eventId}`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const errorText = await response.text();
      this.logger.error(`Error al actualizar evento ${eventId} en Microsoft Graph: ${errorText}`);
      throw new Error(`Outlook rechazó actualizar el evento (HTTP ${response.status}).`);
    }

    const updatedEvent = await response.json();
    return {
      id: updatedEvent.id as string,
      changeKey: updatedEvent.changeKey as string,
      webLink: updatedEvent.webLink as string,
    };
  }

  /**
   * Elimina un evento del calendario de Outlook.
   */
  async deleteCalendarEvent(userId: string, eventId: string) {
    const accessToken = await this.getValidAccessToken(userId);
    if (!accessToken) return null;

    const response = await fetch(`https://graph.microsoft.com/v1.0/me/events/${eventId}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    if (!response.ok && response.status !== 404) {
      const errorText = await response.text();
      this.logger.error(`Error al eliminar evento ${eventId} en Microsoft Graph: ${errorText}`);
      return false;
    }

    return true;
  }

  /**
   * Comprueba si un evento específico sigue existiendo en el calendario de Outlook del usuario.
   * Devuelve { exists: false } si Microsoft Graph devuelve 404 (eliminado en Outlook).
   */
  async checkCalendarEventExists(userId: string, eventId: string): Promise<{ exists: boolean; isCancelled?: boolean }> {
    const accessToken = await this.getValidAccessToken(userId);
    if (!accessToken) return { exists: true };

    try {
      const response = await fetch(`https://graph.microsoft.com/v1.0/me/events/${eventId}?$select=id,isCancelled`, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      });

      if (response.status === 404) {
        return { exists: false };
      }

      if (response.ok) {
        const data = await response.json();
        return { exists: true, isCancelled: !!data.isCancelled };
      }

      return { exists: true };
    } catch {
      return { exists: true };
    }
  }

  /**
   * Envía un correo electrónico a través de la cuenta de Exchange del usuario (quedando archivado en Enviados).
   */
  async sendMail(userId: string, mailPayload: SendMailPayload) {
    const accessToken = await this.getValidAccessToken(userId);
    if (!accessToken) {
      throw new BadRequestException('Tu cuenta de Microsoft 365 / Exchange no está conectada. Conéctala para enviar correos.');
    }

    const message: any = {
      subject: mailPayload.subject,
      body: {
        contentType: mailPayload.isHtml ? 'HTML' : 'Text',
        content: mailPayload.body,
      },
      toRecipients: mailPayload.to.map((email) => ({
        emailAddress: { address: email },
      })),
    };

    if (mailPayload.cc && mailPayload.cc.length > 0) {
      message.ccRecipients = mailPayload.cc.map((email) => ({
        emailAddress: { address: email },
      }));
    }

    if (mailPayload.bcc && mailPayload.bcc.length > 0) {
      message.bccRecipients = mailPayload.bcc.map((email) => ({
        emailAddress: { address: email },
      }));
    }

    const payload = {
      message,
      saveToSentItems: mailPayload.saveToSentItems !== false,
    };

    const response = await fetch('https://graph.microsoft.com/v1.0/me/sendMail', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const errorText = await response.text();
      this.logger.error(`Error al enviar correo en Microsoft Graph: ${errorText}`);
      throw new InternalServerErrorException(`No se pudo enviar el correo desde Exchange: ${errorText}`);
    }

    return { success: true };
  }

  /**
   * Crea un borrador de correo electrónico en la carpeta de Borradores de Exchange y devuelve el webLink de Outlook.
   */
  async createDraftMail(userId: string, mailPayload: SendMailPayload) {
    const accessToken = await this.getValidAccessToken(userId);
    if (!accessToken) {
      throw new BadRequestException('Tu cuenta de Microsoft 365 / Exchange no está conectada. Conéctala para preparar borradores en Outlook.');
    }

    const profile = await this.prisma.profiles.findUnique({ where: { id: userId }, select: { email: true, is_active: true } });
    const immutable = !!profile?.is_active;
    const message: any = {
      subject: mailPayload.subject,
      body: {
        contentType: mailPayload.isHtml ? 'HTML' : 'Text',
        content: mailPayload.body,
      },
      toRecipients: mailPayload.to.map((email) => ({
        emailAddress: { address: email },
      })),
    };

    if (mailPayload.cc && mailPayload.cc.length > 0) {
      message.ccRecipients = mailPayload.cc.map((email) => ({
        emailAddress: { address: email },
      }));
    }

    if (mailPayload.bcc && mailPayload.bcc.length > 0) {
      message.bccRecipients = mailPayload.bcc.map((email) => ({
        emailAddress: { address: email },
      }));
    }

    const response = await fetch('https://graph.microsoft.com/v1.0/me/messages', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
        ...(immutable ? { Prefer: 'IdType="ImmutableId"' } : {}),
      },
      body: JSON.stringify(message),
    });

    if (!response.ok) {
      const errorText = await response.text();
      this.logger.error(`Error al crear borrador en Microsoft Graph: ${errorText}`);
      throw new InternalServerErrorException(`No se pudo crear el borrador en Exchange: ${errorText}`);
    }

    const createdDraft = await response.json();
    return {
      id: createdDraft.id as string,
      idType: immutable ? 'restImmutableEntryId' as const : 'restId' as const,
      webLink: createdDraft.webLink as string,
      conversationId: createdDraft.conversationId as string,
      subject: createdDraft.subject as string,
    };
  }

  /**
   * Obtiene eventos recientes o deltas del calendario del usuario para sincronización hacia el CRM.
   * Recorre todas las páginas delta (@odata.nextLink) y gestiona el refresco completo ante expiración (410 Gone).
   */
  async getCalendarEventsDelta(
    userId: string,
    deltaTokenOrUrl?: string,
  ): Promise<{ events: any[]; nextDeltaLink?: string } | null> {
    const accessToken = await this.getValidAccessToken(userId);
    if (!accessToken) return null;

    let currentUrl: string | undefined = deltaTokenOrUrl;
    if (!currentUrl) {
      // Sincronizar desde hace 30 días hasta dentro de 90 días
      const startDateTime = new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString();
      const endDateTime = new Date(Date.now() + 90 * 24 * 3600 * 1000).toISOString();
      currentUrl = `https://graph.microsoft.com/v1.0/me/calendarView/delta?startDateTime=${startDateTime}&endDateTime=${endDateTime}`;
    }

    const allEvents: any[] = [];
    let deltaLink: string | undefined = undefined;

    try {
      while (currentUrl) {
        const fetchRes: any = await fetch(currentUrl, {
          headers: {
            Authorization: `Bearer ${accessToken}`,
            Prefer: 'outlook.timezone="Europe/Madrid", odata.maxpagesize=50',
          },
        });

        // 410 Gone: El delta token expiró en Microsoft Exchange. Reintentar con sincronización completa.
        if (fetchRes.status === 410 && deltaTokenOrUrl) {
          this.logger.warn(`Delta token expirado para ${userId}, reiniciando sync completo de calendario.`);
          return await this.getCalendarEventsDelta(userId, undefined);
        }

        if (!fetchRes.ok) {
          const errorText = await fetchRes.text();
          this.logger.error(`Error en delta de calendario de Microsoft Graph: ${errorText}`);
          return null;
        }

        const data: any = await fetchRes.json();
        if (Array.isArray(data.value)) {
          allEvents.push(...data.value);
        }

        if (data['@odata.nextLink']) {
          currentUrl = data['@odata.nextLink'];
        } else {
          deltaLink = data['@odata.deltaLink'];
          currentUrl = undefined;
        }
      }

      return {
        events: allEvents,
        nextDeltaLink: deltaLink,
      };
    } catch (err) {
      this.logger.error(`Excepción en getCalendarEventsDelta para ${userId}:`, err);
      return null;
    }
  }

  /** Send only the draft explicitly created by this request. Never retries a send. */
  async sendDraft(userId: string, immutableId: string): Promise<void> {
    if (!immutableId || /[\s\x00-\x1f]/.test(immutableId)) throw new BadRequestException('Referencia de borrador no válida.');
    const token = await this.getValidAccessToken(userId);
    if (!token) throw new BadRequestException('Reconecta tu cuenta de Microsoft 365.');
    try {
      const response = await fetch(`https://graph.microsoft.com/v1.0/me/messages/${encodeURIComponent(immutableId)}/send`, {
        method: 'POST', redirect: 'error', signal: AbortSignal.timeout(15000),
        headers: { Authorization: `Bearer ${token}`, Prefer: 'IdType="ImmutableId"' },
      });
      if (!response.ok) throw new Error('SEND_NOT_CONFIRMED');
    } catch {
      throw new BadRequestException('No se pudo confirmar el envío. Comprueba Outlook antes de volver a enviar para evitar duplicados.');
    }
  }
}
