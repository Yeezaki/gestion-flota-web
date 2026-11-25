import React from 'react';
import { useTheme, type ThemeMode } from '../../context/ThemeContext';

interface ThemeSwitcherProps {
  floating?: boolean;
}

export const ThemeSwitcher: React.FC<ThemeSwitcherProps> = ({ floating = false }) => {
  const { theme, setTheme } = useTheme();

  const opciones: Array<{ id: ThemeMode; label: string; icon: React.ReactNode }> = [
    {
      id: 'system',
      label: 'Dispositivo',
      icon: (
        <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="2" y="3" width="20" height="14" rx="2" ry="2" />
          <line x1="8" y1="21" x2="16" y2="21" />
          <line x1="12" y1="17" x2="12" y2="21" />
        </svg>
      )
    },
    {
      id: 'light',
      label: 'Claro',
      icon: (
        <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="5" />
          <line x1="12" y1="1" x2="12" y2="3" />
          <line x1="12" y1="21" x2="12" y2="23" />
          <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
          <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
          <line x1="1" y1="12" x2="3" y2="12" />
          <line x1="21" y1="12" x2="23" y2="12" />
          <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
          <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
        </svg>
      )
    },
    {
      id: 'dark',
      label: 'Oscuro',
      icon: (
        <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
        </svg>
      )
    }
  ];

  const contenedorClase = floating
    ? 'fixed bottom-4 right-4 z-[90] shadow-2xl'
    : '';

  return (
    <div
      role="group"
      aria-label="Seleccionar tema de interfaz"
      className={`${contenedorClase} inline-flex items-center p-1 rounded-2xl border backdrop-blur-xl transition-colors bg-white/90 border-slate-200/90 dark:bg-slate-900/90 dark:border-white/15`}
    >
      {opciones.map((op) => {
        const activo = theme === op.id;
        return (
          <button
            key={op.id}
            type="button"
            onClick={() => setTheme(op.id)}
            title={`Tema: ${op.label}`}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-bold transition-all cursor-pointer ${
              activo
                ? 'bg-emerald-600 text-white shadow-sm shadow-emerald-600/25 dark:bg-emerald-500 dark:text-slate-950'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-white/[0.06]'
            }`}
          >
            {op.icon}
            <span className="hidden sm:inline">{op.label}</span>
          </button>
        );
      })}
    </div>
  );
};