import React, { useEffect, useState, useMemo } from 'react';
import {
  Building2,
  User,
  CheckCircle2,
  AlertCircle,
  FileText,
  Search,
  Clock,
  Sparkles,
  ExternalLink,
  ShieldCheck,
  Send,
  Inbox,
  Briefcase,
  Users,
  X,
  FileQuestion,
  Truck,
  FileEdit,
} from 'lucide-react';
import {
  lookupEmailInAddin,
  logEmailToAddin,
  searchCompaniesForAddin,
  getCompanyContactsForAddin,
  getCompanyQuotesForAddin,
  type LookupResult,
  type CompanyCandidate,
  type CompanyContactCandidate,
  type OpenQuoteCandidate,
  type OutlookEmailCategory,
} from '../../api/outlookAddin';

import { OutlookAddinSession } from './OutlookAddinSession';

declare const Office: any;

const OutlookAddinContent: React.FC = () => {
  const [isInsideOutlook, setIsInsideOutlook] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Email item data from Outlook
  const [userEmail, setUserEmail] = useState<string>('');
  const [itemId, setItemId] = useState<string>('');
  const [subject, setSubject] = useState<string>('');
  const [bodyText, setBodyText] = useState<string>('');
  const [fromEmail, setFromEmail] = useState<string>('');
  const [fromName, setFromName] = useState<string>('');
  const [toEmails, setToEmails] = useState<string[]>([]);
  const [sentDate, setSentDate] = useState<string>('');

  // Lookup results
  const [lookupData, setLookupData] = useState<LookupResult | null>(null);

  // Form options
  const [selectedCategory, setSelectedCategory] = useState<OutlookEmailCategory>('PETICION_OFERTA');
  const [selectedQuoteDocNo, setSelectedQuoteDocNo] = useState<string>('');
  const [cleanBody, setCleanBody] = useState<boolean>(true);

  // Company association state (when sender is not in contacts or to link manually)
  const [companySearchQuery, setCompanySearchQuery] = useState('');
  const [companyResults, setCompanyResults] = useState<CompanyCandidate[]>([]);
  const [selectedCompany, setSelectedCompany] = useState<CompanyCandidate | null>(null);
  const [manualAssociation, setManualAssociation] = useState(false);

  // Dynamic contacts & quotes state for selected/detected company
  const [availableContacts, setAvailableContacts] = useState<CompanyContactCandidate[]>([]);
  const [selectedManualContact, setSelectedManualContact] = useState<CompanyContactCandidate | null>(null);
  const [contactSearchFilter, setContactSearchFilter] = useState('');
  const [isLoadingContacts, setIsLoadingContacts] = useState(false);
  const [manualQuotes, setManualQuotes] = useState<OpenQuoteCandidate[]>([]);

  // Action state
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');

  // Office starts in the HTML entry point, independently of CRM session state.
  useEffect(() => {
    let active = true;
    const ready = window.__dtsOfficeReady || Promise.resolve(null);
    void ready.then(info => {
      if (!active) return;
      const hasMailbox = Boolean((window as any).Office?.context?.mailbox);
      const hosted = window.self !== window.top || /(?:[?&])_host_info=/i.test(window.location.search);
      if (String(info?.host || '').toLowerCase() === 'outlook' || hasMailbox) {
        setIsInsideOutlook(true);
        extractOutlookItemData();
      } else if (hosted) {
        setError('No se pudo acceder al correo de Outlook. Cierra el panel y vuelve a abrir el complemento desde un mensaje.');
        setIsLoading(false);
      } else {
        setIsInsideOutlook(false);
        setupMockDataForTesting();
      }
    }, () => {
      if (!active) return;
      setError('No se pudo inicializar Office.js. Revisa la conexión y vuelve a abrir el complemento.');
      setIsLoading(false);
    });
    return () => { active = false; };
  }, []);

  // Extraer datos del correo actual desde Office.js (con reintentos si el item aún está enlazando)
  const extractOutlookItemData = (attempt = 1) => {
    try {
      const OfficeObj = (window as any).Office;
      const mailbox = OfficeObj?.context?.mailbox;
      const item = mailbox?.item;

      if (!item) {
        if (attempt <= 10) {
          setTimeout(() => extractOutlookItemData(attempt + 1), 250);
          return;
        }
        setError('No se pudo acceder al mensaje seleccionado en Outlook. Asegúrate de tener un correo abierto.');
        setIsLoading(false);
        return;
      }

      // Email del usuario que tiene abierto Outlook
      const currentMailboxUser = mailbox.userProfile?.emailAddress || '';
      setUserEmail(currentMailboxUser);

      // Metadatos del mensaje
      const mailItemId = item.itemId || '';
      const mailDate = item.dateTimeCreated ? new Date(item.dateTimeCreated).toISOString() : new Date().toISOString();

      setItemId(mailItemId);
      setSentDate(mailDate);

      // Remitente (en modo lectura o enviado)
      const fromObj = item.from || item.sender;
      const fromAddr = fromObj?.emailAddress || fromObj?.address || '';
      const fromDisplay = fromObj?.displayName || fromAddr || 'Remitente desconocido';
      setFromEmail(fromAddr);
      setFromName(fromDisplay);

      // Destinatarios
      const toList: string[] = Array.isArray(item.to)
        ? item.to.map((t: any) => t?.emailAddress || t?.address).filter(Boolean)
        : [];
      setToEmails(toList);

      // Obtener Asunto de forma robusta
      const resolveSubject = (cb: (subj: string) => void) => {
        if (typeof item.subject === 'string') {
          cb(item.subject || '(Sin Asunto)');
        } else if (item.subject && typeof item.subject.getAsync === 'function') {
          item.subject.getAsync((res: any) => {
            cb(res?.value || '(Sin Asunto)');
          });
        } else {
          cb('(Sin Asunto)');
        }
      };

      // Iniciar búsqueda en backend inmediatamente sin esperar a descargar el cuerpo completo
      resolveSubject((finalSubject) => {
        setSubject(finalSubject);
        const activeUser = currentMailboxUser || '';
        if (!activeUser) { setError('No se pudo identificar la cuenta de Outlook.'); setIsLoading(false); return; }
        setUserEmail(activeUser);

        // Disparo inmediato de la consulta al CRM (ahorra hasta 1.5s de espera)
        performLookup({
          userEmail: activeUser,
          fromEmail: fromAddr,
          fromName: fromDisplay,
          toEmails: toList,
          subject: finalSubject,
          itemId: mailItemId,
          itemIdType: 'ewsId',
        });

        // Lectura del cuerpo del correo en segundo plano de forma no bloqueante
        if (item.body && typeof item.body.getAsync === 'function') {
          item.body.getAsync('text', (result: any) => {
            const bodyVal = result && (result.status === 'succeeded' || result.status === OfficeObj?.AsyncResultStatus?.Succeeded)
              ? (result.value || '')
              : '';
            setBodyText(bodyVal);
          });
        }
      });
    } catch (err: any) {
      console.error('Error al extraer datos de Outlook:', err);
      setError('Error al leer los datos de Outlook: ' + (err.message || String(err)));
      setIsLoading(false);
    }
  };

  // Datos mock para pruebas en navegador local
  const setupMockDataForTesting = () => {
    const mockUser = 'gdiaz@dtsinstruments.com';
    const mockFrom = 'juan.perez@cliente-ejemplo.es';
    const mockFromName = 'Juan Pérez';
    const mockTo = ['gdiaz@dtsinstruments.com'];
    const mockSubject = 'Re: Propuesta técnica para sistema de pesaje continuo';
    const mockBody = `Estimado Gabriel,\n\nHemos revisado la propuesta económica enviada y nos parece adecuada. Quedamos a la espera de las condiciones de entrega definitivas para proceder con la orden de compra.\n\nAtentamente,\nJuan Pérez\nDirector de Planta\nCliente Ejemplo S.A.\n\nAVISO LEGAL: Este mensaje es confidencial y para uso exclusivo de su destinatario...`;
    const mockItemId = 'MOCK_EXCHANGE_ITEM_12345';

    setUserEmail(mockUser);
    setFromEmail(mockFrom);
    setFromName(mockFromName);
    setToEmails(mockTo);
    setSubject(mockSubject);
    setBodyText(mockBody);
    setItemId(mockItemId);
    setSentDate(new Date().toISOString());

    performLookup({
      userEmail: mockUser,
      fromEmail: mockFrom,
      fromName: mockFromName,
      toEmails: mockTo,
      subject: mockSubject,
      itemId: mockItemId,
    });
  };

  // Ejecutar búsqueda contextual en backend
  const performLookup = async (params: any) => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await lookupEmailInAddin(params);
      setLookupData(data);
      setManualAssociation(!data.matchedCustomer);
      setSelectedCompany(null);
      setSelectedManualContact(null);
      setSelectedQuoteDocNo('');
    } catch (err: any) {
      console.error('Error en lookupEmailInAddin:', err);
      const serverMsg = err.response?.data?.message;
      const detail = Array.isArray(serverMsg) ? serverMsg.join(', ') : serverMsg;
      setError(detail || 'No se pudo consultar el CRM. Verifica que el backend esté en ejecución.');
    } finally {
      setIsLoading(false);
    }
  };

  // Buscar empresas si el contacto no existe
  const handleCompanySearch = async (val: string) => {
    setCompanySearchQuery(val);
    if (val.trim().length >= 2) {
      try {
        const results = await searchCompaniesForAddin(val);
        setCompanyResults(results);
      } catch (err) {
        console.error('Error al buscar empresas:', err);
      }
    } else {
      setCompanyResults([]);
    }
  };

  // Determinar con certeza si el correo es saliente (enviado por nosotros) o entrante (recibido del cliente)
  const isOutgoingEmail = useMemo(() => {
    if (lookupData && typeof lookupData.isOutgoing === 'boolean') {
      return lookupData.isOutgoing;
    }
    const cleanFrom = (fromEmail || '').toLowerCase().trim();
    const cleanUser = (userEmail || '').toLowerCase().trim();
    if (cleanFrom && cleanUser && cleanFrom === cleanUser) return true;
    if (cleanFrom && cleanFrom.endsWith('@dtsinstruments.com')) return true;
    return false;
  }, [lookupData?.isOutgoing, fromEmail, userEmail]);

  // Efecto: cuando se selecciona una empresa manual o se detecta una empresa sin contacto emparejado, cargar sus contactos y ofertas
  useEffect(() => {
    const activeClientId = manualAssociation ? selectedCompany?.client_id : (!lookupData?.matchedContact ? lookupData?.matchedCustomer?.clientId : null);

    if (!activeClientId) {
      setAvailableContacts([]);
      setSelectedManualContact(null);
      setManualQuotes([]);
      return;
    }

    let isSubscribed = true;

    const fetchContactsAndQuotes = async () => {
      setIsLoadingContacts(true);
      setAvailableContacts([]);
      setManualQuotes([]);
      try {
        const [contactsRes, quotesRes] = await Promise.all([
          getCompanyContactsForAddin(activeClientId),
          getCompanyQuotesForAddin(activeClientId),
        ]);

        if (isSubscribed) {
          setAvailableContacts(contactsRes || []);
          setManualQuotes(quotesRes || []);

          // Auto-sugerencia inteligente: si algún contacto de la empresa coincide en nombre con fromName
          const detected = manualAssociation && selectedCompany?.client_id === lookupData?.matchedCustomer?.clientId
            ? contactsRes.find(c => c.id === lookupData?.matchedContact?.id) : undefined;
          if (detected) {
            setSelectedManualContact(detected);
          } else if (!manualAssociation && fromName && contactsRes && contactsRes.length > 0) {
            const cleanFrom = fromName.toLowerCase().trim();
            const autoMatch = contactsRes.find((c) => {
              const cName = (c.name || '').toLowerCase();
              return cName.includes(cleanFrom) || cleanFrom.includes(cName);
            });
            if (autoMatch) {
              setSelectedManualContact(autoMatch);
            }
          }
        }
      } catch (err) {
        console.error('Error al cargar contactos u ofertas de la empresa:', err);
      } finally {
        if (isSubscribed) {
          setIsLoadingContacts(false);
        }
      }
    };

    fetchContactsAndQuotes();

    return () => {
      isSubscribed = false;
    };
  }, [manualAssociation, selectedCompany?.client_id, lookupData?.matchedCustomer?.clientId, lookupData?.matchedContact, fromName]);

  // Lista de contactos filtrada por el buscador
  const filteredContacts = useMemo(() => {
    if (!contactSearchFilter.trim()) return availableContacts;
    const q = contactSearchFilter.toLowerCase().trim();
    return availableContacts.filter((c) =>
      (c.name || '').toLowerCase().includes(q) ||
      (c.job_title || '').toLowerCase().includes(q) ||
      (c.email || '').toLowerCase().includes(q)
    );
  }, [availableContacts, contactSearchFilter]);

  // Ofertas consolidadas (las detectadas en el lookup inicial o las cargadas al seleccionar empresa manual)
  const effectiveOpenQuotes = useMemo(() => {
    if (manualAssociation) return selectedCompany ? manualQuotes : [];
    return lookupData?.matchedContact ? (lookupData.openQuotes || []) : manualQuotes;
  }, [manualAssociation, selectedCompany, manualQuotes, lookupData?.openQuotes, lookupData?.matchedContact]);

  // Guardar correo en CRM
  const handleLogEmail = async () => {
    if (!(manualAssociation ? selectedCompany : lookupData?.matchedCustomer)) {
      setError('Debes seleccionar o asociar una empresa cliente antes de guardar.');
      return;
    }

    setIsSaving(true);
    setError(null);

    const targetClientId = manualAssociation ? selectedCompany?.client_id : lookupData?.matchedCustomer?.clientId;
    const targetContactId = manualAssociation ? selectedManualContact?.id : (lookupData?.matchedContact?.id || selectedManualContact?.id);
    const interlocutor = isOutgoingEmail ? (toEmails[0] || fromEmail) : (fromEmail || toEmails[0]);

    // Asegurar que el cuerpo del correo está cargado antes de enviar
    let finalBody = bodyText;
    if (!finalBody && typeof (window as any).Office !== 'undefined') {
      const currentItem = (window as any).Office?.context?.mailbox?.item;
      if (currentItem?.body && typeof currentItem.body.getAsync === 'function') {
        try {
          finalBody = await new Promise<string>((resolve) => {
            currentItem.body.getAsync('text', (result: any) => {
              if (result && (result.status === 'succeeded' || result.status === (window as any).Office?.AsyncResultStatus?.Succeeded)) {
                resolve(result.value || '');
              } else {
                resolve('');
              }
            });
          });
          setBodyText(finalBody);
        } catch {
          finalBody = '';
        }
      }
    }

    try {
      if (!isInsideOutlook) { setError('La vista previa no registra correos. Abre el complemento dentro de Outlook.'); return; }
      const capturedItem = (window as any).Office?.context?.mailbox?.item;
      const selectedItem = () => (window as any).Office?.context?.mailbox?.item;
      if (!window.DtsEmailAttachments.sameItem(capturedItem, selectedItem(), itemId)) throw new Error('Ha cambiado el correo seleccionado. Vuelve a abrir el complemento.');
      const emailAttachments = await window.DtsEmailAttachments.capture(capturedItem);
      if (!window.DtsEmailAttachments.sameItem(capturedItem, selectedItem(), itemId)) throw new Error('Ha cambiado el correo seleccionado. Vuelve a abrir el complemento.');
      const result = await logEmailToAddin({
        emailAttachments,
        userEmail,
        exchangeItemId: itemId,
        itemIdType: 'ewsId',
        subject,
        body: finalBody,
        sentDate,
        contactId: targetContactId,
        clientId: targetClientId,
        direction: isOutgoingEmail ? 'OUTGOING' : 'INCOMING',
        interlocutorEmail: interlocutor,
        categoryTag: selectedCategory,
        quoteDocumentNo: selectedQuoteDocNo || undefined,
        cleanBody,
      });

      setSaveSuccess(true);
      setSuccessMessage(result.message || 'Correo registrado correctamente en dTS CRM.');
      
      // Actualizar estado para mostrar ya registrado
      setLookupData(prev => prev ? { ...prev, isAlreadyLogged: true } : null);
    } catch (err: any) {
      setError(err.response?.data?.message || err.message || 'Error al registrar el correo en el CRM.');
    } finally {
      setIsSaving(false);
    }
  };

  const categoryOptions: {
    id: OutlookEmailCategory;
    label: string;
    icon: React.ComponentType<{ size?: number; className?: string }>;
    color: string;
  }[] = [
    { id: 'PETICION_OFERTA', label: 'Petición oferta', icon: FileQuestion, color: 'text-blue-500' },
    { id: 'OFERTA_PROVEEDOR', label: 'Oferta proveedor', icon: Truck, color: 'text-amber-500' },
    { id: 'REVISION_OFERTA', label: 'Revisión oferta', icon: FileEdit, color: 'text-purple-500' },
    { id: 'NEGOCIACION', label: 'Negociación', icon: Briefcase, color: 'text-dts-secondary' },
    { id: 'CIERRE_ACEPTACION', label: 'Cierre/Aceptación', icon: CheckCircle2, color: 'text-emerald-500' },
  ];

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-[#071318] text-gray-800 dark:text-gray-100 font-sans p-3 sm:p-4 text-xs select-none">
      {/* Cabecera Corporativa dTS */}
      <div className="flex items-center justify-between pb-3 mb-3 border-b border-gray-200 dark:border-white/10">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-dts-primary text-dts-secondary flex items-center justify-center font-black text-sm shadow-xs">
            dTS
          </div>
          <div>
            <h1 className="text-xs font-bold text-dts-primary dark:text-white uppercase tracking-wider flex items-center gap-1">
              dTS Instruments CRM
            </h1>
            <p className="text-[10px] text-gray-400">Complemento Oficial Outlook</p>
          </div>
        </div>

        {!isInsideOutlook && (
          <span className="px-1.5 py-0.5 rounded text-[9px] bg-amber-100 text-amber-800 font-bold border border-amber-300">
            Vista Previa (Web)
          </span>
        )}
      </div>

      {/* Alerta de error si ocurre */}
      {error && (
        <div className="p-2.5 mb-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 rounded-lg text-rose-700 dark:text-rose-300 text-xs flex items-start gap-2">
          <AlertCircle size={14} className="shrink-0 mt-0.5" />
          <div className="flex-1">{error}</div>
        </div>
      )}

      {/* Estado cargando con Skeleton estructurado */}
      {isLoading ? (
        <div className="space-y-3 animate-pulse">
          {/* Skeleton Tarjeta Correo */}
          <div className="bg-white dark:bg-[#00222C]/60 border border-gray-200 dark:border-white/10 rounded-xl p-3 shadow-2xs space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="h-4 w-28 bg-gray-200 dark:bg-white/10 rounded-full"></div>
              <div className="h-3 w-16 bg-gray-200 dark:bg-white/10 rounded"></div>
            </div>
            <div className="space-y-1.5 pt-1">
              <div className="h-3.5 w-4/5 bg-gray-200 dark:bg-white/10 rounded"></div>
              <div className="h-3 w-3/5 bg-gray-200 dark:bg-white/10 rounded"></div>
            </div>
            <div className="pt-2 border-t border-gray-100 dark:border-white/5 flex flex-col gap-2">
              <div className="flex justify-between items-center">
                <div className="h-3 w-8 bg-gray-200 dark:bg-white/10 rounded"></div>
                <div className="h-3 w-40 bg-gray-200 dark:bg-white/10 rounded"></div>
              </div>
              <div className="flex justify-between items-center">
                <div className="h-3 w-10 bg-gray-200 dark:bg-white/10 rounded"></div>
                <div className="h-3 w-44 bg-gray-200 dark:bg-white/10 rounded"></div>
              </div>
            </div>
          </div>

          {/* Skeleton Tarjeta Interlocutor */}
          <div className="bg-white dark:bg-[#00222C]/60 border border-gray-200 dark:border-white/10 rounded-xl p-3 shadow-2xs space-y-2.5">
            <div className="flex justify-between items-center">
              <div className="h-3 w-28 bg-gray-200 dark:bg-white/10 rounded"></div>
              <div className="h-3 w-16 bg-gray-200 dark:bg-white/10 rounded"></div>
            </div>
            <div className="flex items-center gap-2 p-2 rounded-lg bg-gray-50 dark:bg-white/5 border border-gray-100 dark:border-white/5">
              <div className="w-7 h-7 rounded-full bg-gray-200 dark:bg-white/10 shrink-0"></div>
              <div className="flex-1 space-y-1.5">
                <div className="h-3 w-32 bg-gray-200 dark:bg-white/10 rounded"></div>
                <div className="h-2.5 w-44 bg-gray-200 dark:bg-white/10 rounded"></div>
              </div>
            </div>
          </div>

          {/* Skeleton Botón de Acción con indicador sutil */}
          <div className="w-full py-2.5 px-4 bg-gray-100 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl flex items-center justify-center gap-2 text-gray-400">
            <div className="w-3.5 h-3.5 border-2 border-dts-secondary border-t-transparent rounded-full animate-spin"></div>
            <span className="text-xs font-semibold">Identificando interlocutor en CRM...</span>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {/* Tarjeta del Correo Detectado con Indicador Claro de Flujo */}
          <div className="bg-white dark:bg-[#00222C]/60 border border-gray-200 dark:border-white/10 rounded-xl p-3 shadow-2xs space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                {isOutgoingEmail ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 shrink-0">
                    <Send size={10} /> Correo Enviado (Saliente)
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 shrink-0">
                    <Inbox size={10} /> Correo Recibido (Entrante)
                  </span>
                )}
              </div>
              <div className="text-[10px] text-gray-400 flex items-center gap-1 shrink-0 font-medium">
                <Clock size={10} />
                <span>{new Date(sentDate).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' })}</span>
              </div>
            </div>

            <div className="font-bold text-gray-900 dark:text-white line-clamp-2 leading-tight text-xs">
              {subject}
            </div>

            <div className="pt-2 border-t border-gray-100 dark:border-white/5 flex flex-col gap-1.5 text-[11px]">
              <div className="flex items-center justify-between text-gray-500 gap-2">
                <span className="text-gray-400 font-semibold shrink-0">De:</span>
                <span className="font-medium text-gray-700 dark:text-gray-200 truncate text-right" title={fromName ? `${fromName} <${fromEmail}>` : fromEmail}>
                  {fromEmail || fromName}
                </span>
              </div>
              {toEmails.length > 0 && (
                <div className="flex items-center justify-between text-gray-500 gap-2">
                  <span className="text-gray-400 font-semibold shrink-0">Para:</span>
                  <span className="text-gray-600 dark:text-gray-300 truncate text-right" title={toEmails.join(', ')}>
                    {toEmails.join(', ')}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Detección de Contacto y Cliente */}
          <div className="bg-white dark:bg-[#00222C]/60 border border-gray-200 dark:border-white/10 rounded-xl p-3 shadow-2xs space-y-2.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400 flex items-center justify-between">
              <span>Interlocutor en dTS CRM</span>
              {!manualAssociation && lookupData?.matchedContact && (
                <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400 text-[9px] font-bold">
                  <ShieldCheck size={11} /> Identificado
                </span>
              )}
            </div>

            {!manualAssociation && lookupData?.matchedContact ? (
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 p-2 rounded-lg bg-gray-50 dark:bg-white/5 border border-gray-100 dark:border-white/5">
                  <div className="w-7 h-7 rounded-full bg-dts-secondary/20 text-dts-secondary flex items-center justify-center font-bold">
                    <User size={13} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="font-bold text-gray-900 dark:text-white truncate">
                      {lookupData.matchedContact.name}
                    </div>
                    <div className="text-[10px] text-gray-400 truncate">
                      {lookupData.matchedContact.jobTitle || lookupData.matchedContact.email}
                    </div>
                  </div>
                </div>

                {lookupData.matchedCustomer && (
                  <div className="flex items-center gap-2 px-2 py-1 text-gray-600 dark:text-gray-300">
                    <Building2 size={12} className="text-dts-secondary shrink-0" />
                    <span className="font-medium truncate">{lookupData.matchedCustomer.name}</span>
                    <span className="text-[9px] px-1 py-0.2 rounded bg-gray-100 dark:bg-white/10 text-gray-500 font-mono">
                      {lookupData.matchedCustomer.clientId}
                    </span>
                  </div>
                )}
              </div>
            ) : !manualAssociation && lookupData?.matchedCustomer ? (
              <div className="space-y-2">
                <div className="p-2.5 rounded-lg bg-blue-50/70 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-900/40 space-y-1.5">
                  <div className="text-blue-900 dark:text-blue-300 text-[11px] font-bold flex items-center justify-between">
                    <div className="flex items-center gap-1.5 truncate">
                      <Building2 size={13} className="text-dts-secondary shrink-0" />
                      <span className="truncate">{lookupData.matchedCustomer.name}</span>
                    </div>
                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-blue-100 dark:bg-white/10 text-blue-700 dark:text-gray-300 font-mono shrink-0">
                      {lookupData.matchedCustomer.clientId}
                    </span>
                  </div>
                  <p className="text-[10px] text-blue-800/80 dark:text-blue-300/80 leading-relaxed">
                    El remitente <b>{fromEmail}</b> no figura como contacto registrado. Puedes vincularlo a un contacto de esta empresa a continuación:
                  </p>
                </div>

                {/* Selector de Contacto de la Empresa Detectada */}
                <div className="space-y-1.5 pt-1">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 flex items-center justify-between">
                    <span className="flex items-center gap-1">
                      <Users size={11} className="text-dts-secondary" />
                      Asignar a Contacto de la Empresa
                    </span>
                    {availableContacts.length > 0 && (
                      <span className="text-[9px] text-gray-400 font-normal">
                        ({availableContacts.length} contactos)
                      </span>
                    )}
                  </label>

                  {isLoadingContacts ? (
                    <div className="p-2 bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-lg text-[10px] text-gray-400 flex items-center gap-2">
                      <div className="w-3 h-3 border-2 border-dts-secondary border-t-transparent rounded-full animate-spin"></div>
                      Cargando contactos de {lookupData.matchedCustomer.name}...
                    </div>
                  ) : availableContacts.length === 0 ? (
                    <div className="p-2 bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-lg text-[10px] text-gray-400 italic">
                      No hay contactos registrados en esta empresa. Se archivará en la ficha general de la empresa.
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      {availableContacts.length > 4 && (
                        <div className="relative">
                          <Search size={11} className="absolute left-2 top-2 text-gray-400" />
                          <input
                            type="text"
                            placeholder="Filtrar por nombre, cargo o email..."
                            value={contactSearchFilter}
                            onChange={(e) => setContactSearchFilter(e.target.value)}
                            className="w-full pl-6 pr-2 py-1 bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-md text-[11px] outline-none focus:border-dts-secondary"
                          />
                        </div>
                      )}

                      <select
                        value={selectedManualContact?.id || ''}
                        onChange={(e) => {
                          const contactId = e.target.value;
                          const found = availableContacts.find((c) => c.id === contactId) || null;
                          setSelectedManualContact(found);
                        }}
                        className="w-full px-2 py-1.5 bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-lg text-xs text-gray-800 dark:text-gray-200 outline-none focus:border-dts-secondary"
                      >
                        <option value="">(Sin contacto específico - Registrar a nivel de empresa)</option>
                        {filteredContacts.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name} {c.job_title ? `· ${c.job_title}` : ''} {c.email ? `(${c.email})` : ''}
                          </option>
                        ))}
                      </select>

                      {selectedManualContact && (
                        <div className="p-2 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900/40 flex items-center justify-between text-[11px]">
                          <div className="truncate">
                            <span className="font-bold text-emerald-900 dark:text-emerald-300 block truncate">
                              👤 {selectedManualContact.name}
                            </span>
                            <span className="text-[10px] text-emerald-700/80 dark:text-emerald-400 block truncate">
                              {selectedManualContact.job_title || selectedManualContact.email || 'Contacto seleccionado'}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setSelectedManualContact(null)}
                            className="text-gray-400 hover:text-rose-500 p-1 cursor-pointer"
                            title="Quitar asignación de contacto"
                          >
                            <X size={12} />
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="p-2.5 rounded-lg bg-gray-50 dark:bg-white/5 border border-dashed border-gray-300 dark:border-white/15 text-center">
                  <AlertCircle size={16} className="mx-auto text-amber-500 mb-1" />
                  <p className="text-gray-700 dark:text-gray-200 font-bold text-[11px]">{manualAssociation ? 'Asociación manual' : 'Remitente no registrado'}</p>
                  <p className="text-[10px] text-gray-400 mt-0.5">
                    Busca y asocia este correo a una empresa cliente y a un contacto en dTS CRM.
                  </p>
                </div>

                {!selectedCompany ? (
                  <div className="space-y-2 pt-1">
                    <div className="relative">
                      <Search size={12} className="absolute left-2.5 top-2.5 text-gray-400" />
                      <input
                        type="text"
                        placeholder="Buscar empresa cliente (mín. 2 letras)..."
                        value={companySearchQuery}
                        onChange={(e) => handleCompanySearch(e.target.value)}
                        className="w-full pl-7 pr-2.5 py-1.5 bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-lg text-xs outline-none focus:border-dts-secondary"
                      />
                    </div>

                    {companyResults.length > 0 && (
                      <div className="max-h-36 overflow-y-auto divide-y divide-gray-100 dark:divide-white/5 border border-gray-200 dark:border-white/10 rounded-lg bg-white dark:bg-[#001820] shadow-sm">
                        {companyResults.map((c) => (
                          <div
                            key={c.client_id}
                            onClick={() => {
                              setSelectedCompany(c);
                              setSelectedQuoteDocNo('');
                              setContactSearchFilter('');
                              setCompanyResults([]);
                              setCompanySearchQuery('');
                              setSelectedManualContact(null);
                            }}
                            className="p-2 hover:bg-dts-secondary/15 cursor-pointer text-[11px] flex justify-between items-center transition-colors"
                          >
                            <span className="font-semibold text-gray-800 dark:text-gray-100 truncate">{c.name}</span>
                            <span className="text-[9px] text-gray-400 font-mono ml-2 shrink-0">{c.city || c.client_id}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="p-2.5 rounded-lg bg-dts-secondary/10 border border-dts-secondary/30 flex justify-between items-center">
                      <div className="truncate">
                        <span className="text-[9px] text-gray-400 block uppercase font-bold">Empresa asignada</span>
                        <span className="font-bold text-dts-primary dark:text-dts-secondary text-xs truncate block">{selectedCompany.name}</span>
                        <span className="text-[10px] text-gray-500 block font-mono">{selectedCompany.client_id}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedCompany(null);
                          setSelectedQuoteDocNo('');
                          setManualQuotes([]);
                          setSelectedManualContact(null);
                          setAvailableContacts([]);
                          setCompanySearchQuery('');
                        }}
                        className="text-xs text-gray-400 hover:text-rose-500 font-bold px-1.5 py-1 rounded hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors cursor-pointer"
                        title="Cambiar empresa"
                      >
                        Cambiar
                      </button>
                    </div>

                    {/* Selector de Contacto para la empresa seleccionada manualmente */}
                    <div className="space-y-1.5 pt-1">
                      <label className="text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 flex items-center justify-between">
                        <span className="flex items-center gap-1">
                          <Users size={11} className="text-dts-secondary" />
                          Asignar a Contacto de {selectedCompany.name}
                        </span>
                        {availableContacts.length > 0 && (
                          <span className="text-[9px] text-gray-400 font-normal">
                            ({availableContacts.length} contactos)
                          </span>
                        )}
                      </label>

                      {isLoadingContacts ? (
                        <div className="p-2 bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-lg text-[10px] text-gray-400 flex items-center gap-2">
                          <div className="w-3 h-3 border-2 border-dts-secondary border-t-transparent rounded-full animate-spin"></div>
                          Cargando contactos de {selectedCompany.name}...
                        </div>
                      ) : availableContacts.length === 0 ? (
                        <div className="p-2 bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-lg text-[10px] text-gray-400 italic">
                          Esta empresa no tiene contactos específicos en Business Central. Se archivará en la ficha general de la empresa.
                        </div>
                      ) : (
                        <div className="space-y-1.5">
                          {availableContacts.length > 4 && (
                            <div className="relative">
                              <Search size={11} className="absolute left-2 top-2 text-gray-400" />
                              <input
                                type="text"
                                placeholder="Filtrar por nombre, cargo o email..."
                                value={contactSearchFilter}
                                onChange={(e) => setContactSearchFilter(e.target.value)}
                                className="w-full pl-6 pr-2 py-1 bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-md text-[11px] outline-none focus:border-dts-secondary"
                              />
                            </div>
                          )}

                          <select
                            value={selectedManualContact?.id || ''}
                            onChange={(e) => {
                              const contactId = e.target.value;
                              const found = availableContacts.find((c) => c.id === contactId) || null;
                              setSelectedManualContact(found);
                            }}
                            className="w-full px-2 py-1.5 bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-lg text-xs text-gray-800 dark:text-gray-200 outline-none focus:border-dts-secondary"
                          >
                            <option value="">(Sin contacto específico - Registrar a nivel de empresa)</option>
                            {filteredContacts.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.name} {c.job_title ? `· ${c.job_title}` : ''} {c.email ? `(${c.email})` : ''}
                              </option>
                            ))}
                          </select>

                          {selectedManualContact && (
                            <div className="p-2 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900/40 flex items-center justify-between text-[11px]">
                              <div className="truncate">
                                <span className="font-bold text-emerald-900 dark:text-emerald-300 block truncate">
                                  👤 {selectedManualContact.name}
                                </span>
                                <span className="text-[10px] text-emerald-700/80 dark:text-emerald-400 block truncate">
                                  {selectedManualContact.job_title || selectedManualContact.email || 'Contacto seleccionado'}
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() => setSelectedManualContact(null)}
                                className="text-gray-400 hover:text-rose-500 p-1 cursor-pointer"
                                title="Quitar asignación de contacto"
                              >
                                <X size={12} />
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
            {!manualAssociation && lookupData?.matchedCustomer && !lookupData.isAlreadyLogged && (
              <button type="button" onClick={() => {
                const customer = lookupData.matchedCustomer!;
                setSelectedCompany({ client_id: customer.clientId, name: customer.name, city: customer.city, salesperson_code: customer.salespersonCode });
                setSelectedManualContact(null);
                setSelectedQuoteDocNo('');
                setManualAssociation(true);
              }} className="text-xs font-semibold text-dts-secondary hover:underline cursor-pointer">Cambiar empresa o contacto</button>
            )}
          </div>

          {/* Opciones de Registro */}
          <div className="bg-white dark:bg-[#00222C]/60 border border-gray-200 dark:border-white/10 rounded-xl p-3 shadow-2xs space-y-3">
            {/* Vinculación a Oferta Comercial */}
            {effectiveOpenQuotes && effectiveOpenQuotes.length > 0 && (
              <div className="space-y-1">
                <label className="text-[10px] font-bold uppercase tracking-wider text-gray-400 flex items-center gap-1">
                  <FileText size={10} /> Vincular a Oferta Abierta
                </label>
                <select
                  value={selectedQuoteDocNo}
                  onChange={(e) => setSelectedQuoteDocNo(e.target.value)}
                  className="w-full px-2 py-1.5 bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-lg text-xs text-gray-800 dark:text-gray-200 outline-none focus:border-dts-secondary"
                >
                  <option value="">(Sin vincular a oferta - Solo ficha cliente)</option>
                  {effectiveOpenQuotes.map((q) => (
                    <option key={q.document_no} value={q.document_no}>
                      {q.document_no} — {q.amount ? `${q.amount.toLocaleString('es-ES')} €` : 'S/I'} ({q.estado ?? 'Sin fase'})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Clasificación de Tipología */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                Tipología del Correo
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {categoryOptions.map((cat, idx) => {
                  const Icon = cat.icon;
                  const isSelected = selectedCategory === cat.id;
                  const isLastOdd = idx === categoryOptions.length - 1 && categoryOptions.length % 2 !== 0;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setSelectedCategory(cat.id)}
                      className={`p-1.5 rounded-lg border text-[10px] font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                        isLastOdd ? 'col-span-2 justify-center' : ''
                      } ${
                        isSelected
                          ? 'border-dts-secondary bg-dts-secondary/15 text-dts-primary dark:text-dts-secondary shadow-2xs'
                          : 'border-gray-200 dark:border-white/10 bg-gray-50/50 dark:bg-white/2 hover:bg-gray-100 dark:hover:bg-white/5 text-gray-600 dark:text-gray-300'
                      }`}
                    >
                      <Icon size={12} className={cat.color} />
                      <span className="truncate">{cat.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Checkbox de limpieza inteligente */}
            <label className="flex items-center gap-2 pt-1 cursor-pointer text-gray-600 dark:text-gray-300">
              <input
                type="checkbox"
                checked={cleanBody}
                onChange={(e) => setCleanBody(e.target.checked)}
                className="w-3.5 h-3.5 rounded border-gray-300 text-dts-secondary focus:ring-dts-secondary"
              />
              <span className="text-[10px] flex items-center gap-1">
                <Sparkles size={11} className="text-dts-secondary" />
                Limpiar avisos legales RGPD y firmas pesadas
              </span>
            </label>
          </div>

          {/* Botón de Acción Principal / Estado */}
          {lookupData?.isAlreadyLogged ? (
            <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 rounded-xl flex items-center justify-between text-emerald-800 dark:text-emerald-200">
              <div className="flex items-center gap-2">
                <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
                <div>
                  <div className="font-bold text-xs">Ya registrado en dTS CRM</div>
                  <div className="text-[10px] text-emerald-600/80 dark:text-emerald-400">
                    {lookupData.existingActivity?.createdAt
                      ? `Guardado el ${new Date(lookupData.existingActivity.createdAt).toLocaleDateString('es-ES')}`
                      : 'Disponible en el Timeline'}
                  </div>
                </div>
              </div>

              {(manualAssociation ? selectedManualContact : lookupData.matchedContact || selectedManualContact) && (
                <a
                  href={`/crm/contacts/${manualAssociation ? selectedManualContact?.id : (lookupData.matchedContact?.id || selectedManualContact?.id)}?tab=emails`}
                  target="_blank"
                  rel="noreferrer"
                  className="px-2 py-1 bg-emerald-600 text-white rounded text-[10px] font-bold hover:bg-emerald-700 flex items-center gap-1"
                >
                  Ver <ExternalLink size={10} />
                </a>
              )}
            </div>
          ) : (
            <div className="space-y-2 pt-1">
              {/* Resumen visual de vinculación */}
              {(manualAssociation ? selectedCompany : lookupData?.matchedCustomer) && (
                <div className="p-2 rounded-lg bg-gray-100/70 dark:bg-white/5 border border-gray-200 dark:border-white/10 text-[10px] space-y-1">
                  <div className="flex justify-between items-center text-gray-500 dark:text-gray-400">
                    <span className="font-semibold">Destino en CRM:</span>
                    <span className="font-bold text-gray-800 dark:text-gray-200 truncate ml-2">
                      {manualAssociation ? selectedCompany?.name : lookupData?.matchedCustomer?.name}
                    </span>
                  </div>
                  <div className="flex justify-between items-center text-gray-500 dark:text-gray-400">
                    <span className="font-semibold">Contacto vinculado:</span>
                    <span className="font-bold text-dts-primary dark:text-dts-secondary truncate ml-2">
                      {(manualAssociation ? selectedManualContact?.name : (lookupData?.matchedContact?.name || selectedManualContact?.name)) || '(General de Empresa)'}
                    </span>
                  </div>
                </div>
              )}
              <button
                type="button"
                onClick={handleLogEmail}
                disabled={isSaving || !(manualAssociation ? selectedCompany : lookupData?.matchedCustomer) || isLoadingContacts}
                className="w-full py-2.5 px-4 bg-dts-primary hover:bg-dts-primary/90 dark:bg-dts-secondary dark:hover:brightness-110 text-white dark:text-[#071318] font-black rounded-xl text-xs flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isSaving ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white dark:border-[#071318] border-t-transparent rounded-full animate-spin"></div>
                    <span>Guardando en dTS CRM...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 size={14} className="text-dts-secondary dark:text-[#071318]" />
                    <span>Guardar Correo en dTS CRM</span>
                  </>
                )}
              </button>

              {saveSuccess && (
                <div className="p-2.5 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 rounded-lg text-emerald-800 dark:text-emerald-200 text-center font-bold text-[11px] animate-fadeIn">
                  {successMessage}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export const OutlookAddinPage: React.FC = () => <OutlookAddinSession><OutlookAddinContent /></OutlookAddinSession>;

export default OutlookAddinPage;
