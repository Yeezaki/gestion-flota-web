import React from 'react';

interface ResponsiveLayoutProps {
  titulo: string;
  subtitulo?: React.ReactNode;
  badge?: string;
  acciones?: React.ReactNode;
  children: React.ReactNode;
}

export const ResponsiveLayout: React.FC<ResponsiveLayoutProps> = ({
  titulo,
  subtitulo,
  badge,
  acciones,
  children
}) => {
  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 dark:bg-slate-950 dark:text-slate-100 antialiased transition-colors">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6 lg:py-8 space-y-6">

        <header className="bg-white border border-slate-200/90 dark:bg-slate-900/90 dark:border-white/10 rounded-3xl p-5 sm:p-6 shadow-sm dark:shadow-2xl relative overflow-hidden">
          <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-emerald-500 via-green-400 to-teal-500" />
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              {badge && (
                <span className="inline-block text-[10px] font-bold uppercase tracking-widest text-emerald-700 bg-emerald-50 border border-emerald-200 dark:text-emerald-300 dark:bg-emerald-500/15 dark:border-emerald-400/30 px-3 py-1 rounded-full mb-2">
                  {badge}
                </span>
              )}
              <h1 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold uppercase text-slate-900 dark:text-white leading-none">
                {titulo}
              </h1>
              {subtitulo && (
                <div className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-medium mt-1">
                  {subtitulo}
                </div>
              )}
            </div>

            {acciones && (
              <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
                {acciones}
              </div>
            )}
          </div>
        </header>

        <main className="space-y-6">
          {children}
        </main>

      </div>
    </div>
  );
};