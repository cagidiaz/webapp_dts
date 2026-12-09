import { useState } from 'react';
import { Popover, PopoverButton, PopoverPanel } from '@headlessui/react';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';

const monthFormat = new Intl.DateTimeFormat('es-ES', { month: 'long', year: 'numeric' });
const dateFormat = new Intl.DateTimeFormat('es-ES', { dateStyle: 'short' });
const fullDateFormat = new Intl.DateTimeFormat('es-ES', { dateStyle: 'full' });
const weekdays = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

export function OfferClosingDatePicker({ value, onSelect }: {
  value: string;
  onSelect: (date: string) => void;
}) {
  const selected = value ? new Date(`${value}T00:00:00`) : null;
  const initialDate = selected ?? new Date();
  const [month, setMonth] = useState(initialDate);
  const year = month.getFullYear();
  const monthIndex = month.getMonth();
  const offset = (new Date(year, monthIndex, 1).getDay() + 6) % 7;
  const days = new Date(year, monthIndex + 1, 0).getDate();
  const navigationStyle = 'rounded p-1 hover:bg-slate-100 dark:hover:bg-white/10';

  return (
    <Popover className="relative">
      {({ open, close }) => (
        <>
          <PopoverButton
            type="button"
            aria-label={selected ? `Cierre previsto: ${fullDateFormat.format(selected)}` : 'Elegir fecha de cierre prevista'}
            onClick={() => { if (!open) setMonth(initialDate); }}
            className="flex w-full items-center justify-between rounded-lg border border-gray-200 bg-slate-50 p-2 text-left text-xs text-gray-900 focus-visible:ring-1 focus-visible:ring-dts-secondary dark:border-gray-800 dark:bg-dts-primary-dark dark:text-white"
          >
            <span>{selected ? dateFormat.format(selected) : 'Elegir fecha'}</span>
            <Calendar size={14} aria-hidden="true" />
          </PopoverButton>
          <PopoverPanel className="absolute left-0 z-10 mt-1 w-60 rounded-lg border border-gray-200 bg-white p-2 text-xs text-gray-900 shadow-lg dark:border-gray-700 dark:bg-dts-primary-dark dark:text-white">
            <div className="mb-1 flex items-center justify-between">
              <button type="button" aria-label="Mes anterior" className={navigationStyle} onClick={() => setMonth(new Date(year, monthIndex - 1, 1))}><ChevronLeft size={16} /></button>
              <span aria-live="polite" className="capitalize">{monthFormat.format(month)}</span>
              <button type="button" aria-label="Mes siguiente" className={navigationStyle} onClick={() => setMonth(new Date(year, monthIndex + 1, 1))}><ChevronRight size={16} /></button>
            </div>
            <div className="grid grid-cols-7 text-center">
              {weekdays.map(day => <span key={day} aria-hidden="true" className="py-1 text-gray-500 dark:text-gray-400">{day}</span>)}
              {Array.from({ length: offset }, (_, i) => <span key={`empty-${i}`} />)}
              {Array.from({ length: days }, (_, i) => {
                const day = i + 1;
                const date = `${String(year).padStart(4, '0')}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                return (
                  <button
                    key={day}
                    type="button"
                    aria-label={fullDateFormat.format(new Date(year, monthIndex, day))}
                    aria-pressed={date === value}
                    className={`h-7 rounded ${date === value ? 'bg-dts-secondary text-white' : navigationStyle}`}
                    onClick={() => {
                      close();
                      if (date !== value) onSelect(date);
                    }}
                  >{day}</button>
                );
              })}
            </div>
          </PopoverPanel>
        </>
      )}
    </Popover>
  );
}
