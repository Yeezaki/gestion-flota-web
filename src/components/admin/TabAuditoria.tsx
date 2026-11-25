import { useState, useEffect } from 'react';
import { collection, query, orderBy, onSnapshot, limit } from 'firebase/firestore';
import { db } from '../../lib/firebase';

interface RegistroAuditoria {
  id: string;
  usuario?: string;
  rol?: 'taller' | 'prevencion' | 'torre' | 'admin' | string;
  accion: string;
  detalles: string;
  fecha?: any;
}

export default function TabAuditoria() {
  const [registros, setRegistros] = useState<RegistroAuditoria[]>([]);
  const [cargando, setCargando] = useState<boolean>(true);

  const [filtroRol, setFiltroRol] = useState<string>('todos');
  const [busquedaTexto, setBusquedaTexto] = useState<string>('');

  const [limiteVisible, setLimiteVisible] = useState<number>(20);

  useEffect(() => {
    const q = query(
      collection(db, 'historial_acciones'),
      orderBy('fecha', 'desc'),
      limit(300)
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const data = snapshot.docs.map((docSnap) => ({
          id: docSnap.id,
          ...docSnap.data()
        })) as RegistroAuditoria[];
        setRegistros(data);
        setCargando(false);
      },
      (error) => {
        console.error('Error al escuchar auditoria:', error);
        setCargando(false);
      }
    );

    return () => unsubscribe();
  }, []);

  const inferirRol = (reg: RegistroAuditoria): string => {
    if (reg.rol) return reg.rol.toLowerCase();
    const texto = `${reg.accion} ${reg.detalles} ${reg.usuario}`.toLowerCase();
    if (texto.includes('taller') || texto.includes('mantenimiento') || texto.includes('torque') || texto.includes('cita')) return 'taller';
    if (texto.includes('alcotest') || texto.includes('droga') || texto.includes('procedimiento') || texto.includes('fatiga') || texto.includes('pvt') || texto.includes('prevencion')) return 'prevencion';
    if (texto.includes('gps') || texto.includes('velocidad') || texto.includes('telemetria') || texto.includes('torre')) return 'torre';
    return 'admin';
  };

  const registrosFiltrados = registros.filter((reg) => {
    const rolDetectado = inferirRol(reg);

    if (rolDetectado === 'conductor') return false;

    const cumpleRol = filtroRol === 'todos' || rolDetectado === filtroRol.toLowerCase();
    const queryStr = busquedaTexto.toLowerCase();
    const cumpleTexto =
      !queryStr ||
      (reg.usuario && reg.usuario.toLowerCase().includes(queryStr)) ||
      (reg.accion && reg.accion.toLowerCase().includes(queryStr)) ||
      (reg.detalles && reg.detalles.toLowerCase().includes(queryStr));

    return cumpleRol && cumpleTexto;
  });

  const registrosVisibles = registrosFiltrados.slice(0, limiteVisible);
  const quedanMasRegistros = registrosFiltrados.length > limiteVisible;

  const handleMostrarMas = () => {
    setLimiteVisible((prev) => prev + 20);
  };

  const getBadgeRol = (rol: string) => {
    switch (rol) {
      case 'taller':
        return 'bg-orange-50 text-orange-800 border-orange-200 dark:bg-orange-500/15 dark:text-orange-300 dark:border-orange-400/30';
      case 'prevencion':
        return 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-400/30';
      case 'torre':
        return 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-400/30';
      case 'admin':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-400/30';
      default:
        return 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-white/[0.06] dark:text-slate-300 dark:border-white/10';
    }
  };

  return (
    <div className="bg-white border-slate-200 dark:bg-slate-900/90 rounded-3xl border dark:border-white/10 p-4 sm:p-6 shadow-sm dark:shadow-xl space-y-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 dark:border-white/10 pb-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="font-display text-2xl font-bold uppercase text-slate-900 dark:text-white">
              Registro General de Auditoría
            </h2>
            <span className="text-[11px] font-bold bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 px-2.5 py-0.5 rounded-full border dark:border-emerald-400/30">
              {registrosFiltrados.length} eventos
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Trazabilidad de modificaciones y operaciones de Taller, Prevención, Torre y Administración.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <input
            type="text"
            placeholder="Buscar por usuario, acción o detalle..."
            value={busquedaTexto}
            onChange={(e) => {
              setBusquedaTexto(e.target.value);
              setLimiteVisible(20);
            }}
            className="px-3.5 py-2 bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400 focus:border-emerald-500 dark:bg-slate-950/80 border dark:border-slate-700 rounded-xl text-xs sm:text-sm dark:text-slate-100 dark:placeholder-slate-500 dark:focus:border-emerald-400 focus:outline-none w-full sm:w-64"
          />

          <div className="flex items-center gap-2 shrink-0">
            <label htmlFor="select-filtro-auditoria" className="text-xs font-bold text-slate-600 dark:text-slate-400">
              Vista:
            </label>
            <select
              id="select-filtro-auditoria"
              value={filtroRol}
              onChange={(e) => {
                setFiltroRol(e.target.value);
                setLimiteVisible(20);
              }}
              className="px-3 py-2 bg-slate-50 border-slate-300 text-slate-800 focus:border-emerald-500 dark:bg-slate-950/80 border dark:border-slate-700 rounded-xl text-xs font-bold dark:text-slate-200 dark:focus:border-emerald-400 focus:outline-none cursor-pointer"
            >
              <option value="todos" className="bg-white dark:bg-slate-900">Todas las Vistas Operativas</option>
              <option value="taller" className="bg-white dark:bg-slate-900">Taller Mecánico</option>
              <option value="prevencion" className="bg-white dark:bg-slate-900">Prevención de Riesgos</option>
              <option value="torre" className="bg-white dark:bg-slate-900">Torre de Control</option>
              <option value="admin" className="bg-white dark:bg-slate-900">Administración Central</option>
            </select>
          </div>
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-white/10 scroll-touch">
        <table className="w-full text-left text-xs min-w-[700px]">
          <thead className="bg-slate-100 text-slate-600 dark:bg-slate-950/90 dark:text-slate-400 uppercase text-[10px] tracking-widest">
            <tr>
              <th className="p-3.5">Fecha y Hora</th>
              <th className="p-3.5">Módulo / Rol</th>
              <th className="p-3.5">Usuario Responsable</th>
              <th className="p-3.5">Acción Ejecutada</th>
              <th className="p-3.5">Detalles del Registro</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-white/[0.06]">
            {cargando ? (
              <tr>
                <td colSpan={5} className="p-6 text-center text-slate-500 dark:text-slate-400">
                  Cargando eventos de auditoría...
                </td>
              </tr>
            ) : registrosVisibles.length === 0 ? (
              <tr>
                <td colSpan={5} className="p-6 text-center text-slate-500 font-medium">
                  No se encontraron acciones registradas para los filtros aplicados.
                </td>
              </tr>
            ) : (
              registrosVisibles.map((item) => {
                const rolCalculado = inferirRol(item);
                const fechaFormateada = item.fecha?.toDate
                  ? item.fecha.toDate().toLocaleString('es-CL')
                  : item.fecha
                  ? new Date(item.fecha).toLocaleString('es-CL')
                  : 'Fecha no registrada';

                return (
                  <tr key={item.id} className="hover:bg-slate-50 dark:hover:bg-white/[0.03] transition-colors">
                    <td className="p-3.5 whitespace-nowrap text-slate-500 dark:text-slate-400 font-mono text-[11px]">
                      {fechaFormateada}
                    </td>
                    <td className="p-3.5">
                      <span className={`px-2.5 py-0.5 rounded-lg text-[10px] font-bold uppercase border ${getBadgeRol(rolCalculado)}`}>
                        {rolCalculado === 'admin' ? 'Administración' : rolCalculado}
                      </span>
                    </td>
                    <td className="p-3.5 font-bold text-slate-900 dark:text-slate-100">
                      {item.usuario || 'Sistema / Anónimo'}
                    </td>
                    <td className="p-3.5 font-mono text-emerald-700 dark:text-emerald-300 font-semibold">
                      {item.accion}
                    </td>
                    <td className="p-3.5 text-slate-600 dark:text-slate-300 max-w-md break-words leading-relaxed">
                      {item.detalles}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {!cargando && registrosFiltrados.length > 0 && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
          <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
            Mostrando <strong className="text-slate-900 dark:text-white">{registrosVisibles.length}</strong> de <strong className="text-slate-900 dark:text-white">{registrosFiltrados.length}</strong> registros
          </span>

          {quedanMasRegistros && (
            <button
              type="button"
              onClick={handleMostrarMas}
              className="px-6 py-2.5 bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-700 dark:bg-white/[0.06] dark:hover:bg-white/[0.12] active:scale-[0.98] dark:text-slate-200 font-bold text-xs rounded-xl border dark:border-white/15 transition-all"
            >
              Mostrar más (+20)
            </button>
          )}
        </div>
      )}
    </div>
  );
}