import { useState, useEffect } from 'react';
import { collection, query, orderBy, getDocs, deleteDoc, doc, addDoc, serverTimestamp } from 'firebase/firestore';
import { ref, deleteObject } from 'firebase/storage';
import { db, storage, auth } from '../../lib/firebase';

type TabReportesProps = {
  busqueda: string;
  filtroTipoVehiculo: string;
};

export default function TabReportes({ busqueda, filtroTipoVehiculo }: TabReportesProps) {
  const [reportes, setReportes] = useState<any[]>([]);
  const [cargandoReportes, setCargandoReportes] = useState(true);
  const [limiteReportes, setLimiteReportes] = useState(10);
  const [filtroEstado, setFiltroEstado] = useState('todos');
  const [reporteSeleccionado, setReporteSeleccionado] = useState<any | null>(null);

  const logAccion = async (accion: string, detalles: string) => {
    try {
      const user = auth.currentUser;
      await addDoc(collection(db, 'historial_acciones'), {
        usuario: user?.email || 'Desconocido',
        accion,
        detalles,
        fecha: serverTimestamp()
      });
    } catch (e) {
      console.error("Error al guardar en el historial", e);
    }
  };

  useEffect(() => {
    const cargarReportesYLimpiar = async () => {
      try {
        const q = query(collection(db, 'reportes'), orderBy('fecha', 'asc'));
        const querySnapshot = await getDocs(q);
        const reportesData: any[] = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

        const limiteDias = new Date();
        limiteDias.setDate(limiteDias.getDate() - 15);

        const reportesValidos = [];

        for (const rep of reportesData) {
          if (rep.fecha && typeof rep.fecha.toDate === 'function') {
            if (rep.fecha.toDate().getTime() < limiteDias.getTime()) {
              try {
                if (rep.fotoPath && typeof rep.fotoPath === 'string' && !rep.fotoEliminada) {
                  const fotoRef = ref(storage, rep.fotoPath);
                  await deleteObject(fotoRef).catch(e => console.log("Foto ya no existe", e));
                }
                if (rep.firmaPath) {
                  const firmaRef = ref(storage, rep.firmaPath);
                  await deleteObject(firmaRef).catch(e => console.log("Firma ya no existe", e));
                }
                if (rep.licenciaPath) {
                  const licenciaRef = ref(storage, rep.licenciaPath);
                  await deleteObject(licenciaRef).catch(e => console.log("Licencia ya no existe", e));
                }
                await deleteDoc(doc(db, 'reportes', rep.id));
              } catch (e) {
                console.error("Error al borrar reporte antiguo:", e);
              }
            } else {
              if (rep.tipoVehiculo === 'Semi remolque') rep.tipoVehiculo = 'Semirremolque';
              reportesValidos.push(rep);
            }
          } else {
            if (rep.tipoVehiculo === 'Semi remolque') rep.tipoVehiculo = 'Semirremolque';
            reportesValidos.push(rep);
          }
        }

        setReportes(reportesValidos.reverse());
      } catch (error) {
        console.error(error);
      } finally {
        setCargandoReportes(false);
      }
    };
    cargarReportesYLimpiar();
  }, []);

  useEffect(() => {
    setLimiteReportes(10);
  }, [busqueda, filtroEstado, filtroTipoVehiculo]);

  const eliminarReporteIndividual = async (id: string, fotoPath: string | null, patente: string, firmaPath?: string, licenciaPath?: string) => {
    const confirmar = window.confirm("¿Estás seguro de que deseas eliminar este registro de forma permanente?");
    if (!confirmar) return;

    try {
      if (fotoPath) {
        const fotoRef = ref(storage, fotoPath);
        await deleteObject(fotoRef).catch(e => console.log("Error o foto ya borrada:", e));
      }
      if (firmaPath) {
        const firmaRef = ref(storage, firmaPath);
        await deleteObject(firmaRef).catch(e => console.log("Error o firma ya borrada:", e));
      }
      if (licenciaPath) {
        const licenciaRef = ref(storage, licenciaPath);
        await deleteObject(licenciaRef).catch(e => console.log("Error o licencia ya borrada:", e));
      }
      await deleteDoc(doc(db, 'reportes', id));
      await logAccion('ELIMINAR_REPORTE', `Se eliminó el reporte diario del vehículo: ${patente}`);
      setReportes(prev => prev.filter(r => r.id !== id));
      if (reporteSeleccionado?.id === id) setReporteSeleccionado(null);
    } catch (error) {
      console.error(error);
      alert("Hubo un error al eliminar el registro.");
    }
  };

  const eliminarTodosLosReportes = async () => {
    const confirmar = window.confirm("ADVERTENCIA: Vas a eliminar TODOS los registros diarios almacenados en la base de datos. Esto no se puede deshacer. ¿Continuar?");
    if (!confirmar) return;

    try {
      for (const rep of reportes) {
        if (rep.fotoPath && !rep.fotoEliminada) {
          const fotoRef = ref(storage, rep.fotoPath);
          await deleteObject(fotoRef).catch(e => console.log(e));
        }
        if (rep.firmaPath) {
          const firmaRef = ref(storage, rep.firmaPath);
          await deleteObject(firmaRef).catch(e => console.log(e));
        }
        if (rep.licenciaPath) {
          const licenciaRef = ref(storage, rep.licenciaPath);
          await deleteObject(licenciaRef).catch(e => console.log(e));
        }
        await deleteDoc(doc(db, 'reportes', rep.id));
      }
      setReportes([]);
      await logAccion('ELIMINAR_TODOS_REPORTES', `Se vació completamente la base de datos de reportes`);
      alert("Todos los registros han sido eliminados correctamente.");
    } catch (error) {
      console.error(error);
      alert("Hubo un error durante la eliminación masiva.");
    }
  };

  const formatearFechaCorta = (fechaStr?: string | null) => {
    if (!fechaStr) return 'No registrada';
    return fechaStr.split('-').reverse().join('-');
  };

  const reportesFiltrados = reportes.filter(r => {
    const coincidePatente = r.vehiculoId?.toLowerCase().includes(busqueda.toLowerCase()) ||
                            r.conductorNombre?.toLowerCase().includes(busqueda.toLowerCase()) ||
                            r.conductorRut?.toLowerCase().includes(busqueda.toLowerCase());
    let coincideEstado = true;
    if (filtroEstado === 'aprobados') coincideEstado = !r.fallaCritica;
    if (filtroEstado === 'bloqueados') coincideEstado = r.fallaCritica;
    const coincideTipo = filtroTipoVehiculo === 'todos' || r.tipoVehiculo === filtroTipoVehiculo;
    return coincidePatente && coincideEstado && coincideTipo;
  });

  const reportesPaginados = reportesFiltrados.slice(0, limiteReportes);

  return (
    <>
      <div className="bg-white border-slate-200 dark:bg-slate-900/90 rounded-3xl shadow-sm dark:shadow-xl overflow-hidden border dark:border-white/10">
        <div className="p-5 sm:p-6 bg-slate-50 border-slate-200 dark:bg-slate-950/70 border-b dark:border-white/10 flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
          <h2 className="font-display text-2xl font-bold uppercase text-slate-900 dark:text-white">
            Registros Diarios {filtroTipoVehiculo !== 'todos' && <span className="text-sm font-sans font-normal text-slate-500 dark:text-slate-400">({filtroTipoVehiculo}s)</span>}
          </h2>
          <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
            <div className="flex gap-1.5 bg-white border-slate-200 dark:bg-slate-950 p-1 rounded-xl border dark:border-white/10 shadow-xs">
              <button
                onClick={() => setFiltroEstado('todos')}
                className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${
                  filtroEstado === 'todos'
                    ? 'bg-emerald-600 text-white dark:bg-emerald-500 dark:text-slate-950 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-white/[0.06]'
                }`}
              >
                Todos
              </button>
              <button
                onClick={() => setFiltroEstado('aprobados')}
                className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${
                  filtroEstado === 'aprobados'
                    ? 'bg-emerald-600 text-white dark:bg-emerald-500 dark:text-slate-950 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-white/[0.06]'
                }`}
              >
                Aprobados
              </button>
              <button
                onClick={() => setFiltroEstado('bloqueados')}
                className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${
                  filtroEstado === 'bloqueados'
                    ? 'bg-rose-600 text-white dark:bg-rose-500 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-white/[0.06]'
                }`}
              >
                Bloqueados
              </button>
            </div>
            {reportes.length > 0 && (
              <button
                onClick={eliminarTodosLosReportes}
                className="px-4 py-2 rounded-xl text-xs font-bold transition-all bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-300 dark:bg-rose-500/15 dark:hover:bg-rose-500/25 dark:text-rose-300 border dark:border-rose-400/30 flex items-center gap-1.5"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
                Borrar Todos
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto scroll-touch">
          <table className="w-full text-left border-collapse min-w-[950px]">
            <thead>
              <tr className="bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-950/90 dark:text-slate-400 text-[10px] uppercase tracking-widest border-b dark:border-white/10">
                <th className="p-4 font-bold">Fecha / Hora</th>
                <th className="p-4 font-bold">Vehículo</th>
                <th className="p-4 font-bold">Conductor</th>
                <th className="p-4 font-bold text-center">Test Psicomotor</th>
                <th className="p-4 font-bold">Kilometraje</th>
                <th className="p-4 font-bold text-center">Estado</th>
                <th className="p-4 font-bold text-center">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-white/[0.06] text-sm">
              {cargandoReportes ? (
                <tr><td colSpan={7} className="p-8 text-center text-slate-500 dark:text-slate-400">Cargando reportes...</td></tr>
              ) : reportesPaginados.length === 0 ? (
                <tr><td colSpan={7} className="p-8 text-center text-slate-500">No se encontraron reportes.</td></tr>
              ) : reportesPaginados.map((rep) => {
                const esBloqueoPVT = rep.bloqueoPorTestCognitivo === true;
                const tieneFallaChecklist = rep.fallaCritica && !esBloqueoPVT;

                return (
                  <tr key={rep.id} className="hover:bg-slate-50 dark:hover:bg-white/[0.03] transition-colors">
                    <td className="p-4 text-slate-600 dark:text-slate-400 font-mono text-xs">{rep.fecha ? rep.fecha.toDate().toLocaleString('es-CL') : 'Reciente'}</td>
                    <td className="p-4">
                      <span className="font-plate font-extrabold text-slate-900 dark:text-white block text-base">{rep.vehiculoId}</span>
                      <span className="text-[10px] uppercase font-bold tracking-wider text-emerald-700 dark:text-emerald-400">{rep.tipoVehiculo || 'Camioneta'}</span>
                    </td>
                    <td className="p-4">
                      <span className="font-bold text-slate-900 dark:text-slate-100 block text-sm">{rep.conductorNombre || '---'}</span>
                      <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">{rep.conductorRut || '---'}</span>
                    </td>
                    <td className="p-4 text-center">
                      {rep.puntajePVT !== undefined ? (
                        <div className="inline-flex flex-col items-center">
                          <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${
                            rep.puntajePVT >= 70
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-400/30'
                              : 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-400/30'
                          }`}>
                            {rep.puntajePVT}%
                          </span>
                          <span className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold mt-0.5">
                            {esBloqueoPVT ? 'Reprobado' : 'Aprobado'}
                          </span>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400 dark:text-slate-500">Sin evaluar</span>
                      )}
                    </td>
                    <td className="p-4 text-slate-700 dark:text-slate-300 font-mono text-sm">{rep.kilometraje}</td>
                    <td className="p-4 text-center">
                      {esBloqueoPVT ? (
                        <span className="bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 px-3 py-1 rounded-full text-[11px] font-bold border dark:border-rose-400/30">
                          BLOQUEADO (PVT)
                        </span>
                      ) : tieneFallaChecklist ? (
                        <span className="bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 px-3 py-1 rounded-full text-[11px] font-bold border dark:border-amber-400/30">
                          BLOQUEADO (CHECKLIST)
                        </span>
                      ) : (
                        <span className="bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 px-3 py-1 rounded-full text-[11px] font-bold border dark:border-emerald-400/30">
                          APROBADO
                        </span>
                      )}
                    </td>
                    <td className="p-4 text-center">
                      <div className="flex justify-center gap-2">
                        <button
                          onClick={() => setReporteSeleccionado(rep)}
                          className="text-xs font-bold px-3 py-2 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 rounded-xl dark:hover:bg-emerald-500/25 transition-colors border dark:border-emerald-400/30"
                        >
                          Ver Detalles
                        </button>
                        <button
                          onClick={() => eliminarReporteIndividual(rep.id, rep.fotoPath, rep.vehiculoId, rep.firmaPath, rep.licenciaPath)}
                          className="text-xs font-bold px-3 py-2 bg-rose-50 text-rose-700 hover:bg-rose-100 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 rounded-xl dark:hover:bg-rose-500/25 transition-colors border dark:border-rose-400/30"
                        >
                          Eliminar
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {reportesFiltrados.length > limiteReportes && (
            <div className="p-4 bg-slate-50 border-slate-200 dark:bg-slate-950/70 border-t dark:border-white/10 text-center">
              <button
                onClick={() => setLimiteReportes(prev => prev + 10)}
                className="px-6 py-2 bg-white border-slate-300 text-slate-700 hover:bg-slate-100 dark:bg-white/[0.06] border dark:border-white/15 dark:text-slate-200 font-bold text-xs rounded-xl dark:hover:bg-white/[0.12] transition-colors"
              >
                Mostrar más registros
              </button>
            </div>
          )}
        </div>
      </div>

      {reporteSeleccionado && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4">
          <div className="glass-card rounded-3xl overflow-hidden w-full max-w-xl animate-fade-in max-h-[90vh] flex flex-col">
            <div className="h-1.5 w-full bg-gradient-to-r from-emerald-500 via-green-400 to-teal-500 shrink-0" />
            <div className="p-6 sm:p-8 overflow-y-auto space-y-6">
              <div className="flex justify-between items-center border-b border-slate-200 dark:border-white/10 pb-4">
                <div>
                  <h3 className="font-display text-2xl sm:text-3xl font-bold uppercase text-slate-900 dark:text-white leading-none">Detalles del Reporte</h3>
                  <p className="text-xs text-emerald-700 dark:text-emerald-300 mt-1.5 font-mono font-bold">
                    {reporteSeleccionado.vehiculoId} - {reporteSeleccionado.conductorNombre}
                  </p>
                </div>
                <button
                  onClick={() => setReporteSeleccionado(null)}
                  className="text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 border-slate-300 dark:text-slate-400 dark:hover:text-white font-bold text-base dark:bg-white/[0.06] dark:hover:bg-white/[0.12] border dark:border-white/10 w-9 h-9 rounded-full flex items-center justify-center"
                >
                  ✕
                </button>
              </div>

              <div className="bg-slate-50 border-slate-200 dark:bg-slate-950/70 p-4 rounded-2xl border dark:border-white/10 space-y-2">
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">Vehículo: <span className="font-plate font-bold text-slate-900 dark:text-white">{reporteSeleccionado.vehiculoId}</span></p>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">Conductor: <span className="font-bold text-slate-900 dark:text-white">{reporteSeleccionado.conductorNombre || 'No registrado'}</span></p>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">RUT: <span className="font-mono font-bold text-slate-800 dark:text-slate-200">{reporteSeleccionado.conductorRut || 'No registrado'}</span></p>

                {reporteSeleccionado.ubicacion?.enlaceMapa && (
                  <div className="pt-2.5 border-t border-slate-200 dark:border-white/10">
                    <a
                      href={reporteSeleccionado.ubicacion.enlaceMapa}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-2 text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border-emerald-200 dark:text-emerald-300 dark:bg-emerald-500/15 px-3 py-2 rounded-xl dark:hover:bg-emerald-500/25 transition-colors border dark:border-emerald-400/30"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                      </svg>
                      Ver Ubicación en Google Maps (±{reporteSeleccionado.ubicacion.precisionMetros}m)
                    </a>
                  </div>
                )}
              </div>

              <div className="bg-slate-50 border-slate-200 dark:bg-slate-950/70 p-4 rounded-2xl border dark:border-white/10">
                <h4 className="text-[11px] font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400 mb-3">Evaluación Psicomotora (PVT)</h4>
                <div className="grid grid-cols-2 gap-3 text-center mb-3">
                  <div className="bg-white border-slate-200 dark:bg-slate-900/90 p-3 rounded-xl border dark:border-white/10">
                    <span className="text-[10px] uppercase font-bold tracking-wider text-slate-500 dark:text-slate-400 block">Puntaje</span>
                    <span className={`font-display text-3xl font-bold ${
                      (reporteSeleccionado.puntajePVT ?? 100) >= 70 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                    }`}>
                      {reporteSeleccionado.puntajePVT ?? 'N/A'}%
                    </span>
                  </div>
                  <div className="bg-white border-slate-200 dark:bg-slate-900/90 p-3 rounded-xl border dark:border-white/10">
                    <span className="text-[10px] uppercase font-bold tracking-wider text-slate-500 dark:text-slate-400 block">Condición</span>
                    <span className={`text-sm font-bold mt-2 block ${
                      reporteSeleccionado.bloqueoPorTestCognitivo ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'
                    }`}>
                      {reporteSeleccionado.bloqueoPorTestCognitivo ? 'Reprobado (Bloqueo)' : 'Aprobado'}
                    </span>
                  </div>
                </div>

                {reporteSeleccionado.testsCognitivos && reporteSeleccionado.testsCognitivos.length > 0 && (
                  <div className="space-y-2">
                    {reporteSeleccionado.testsCognitivos.map((t: any, idx: number) => (
                      <div key={idx} className="bg-white border-slate-200 dark:bg-slate-900/90 p-2.5 rounded-xl border dark:border-white/[0.08] text-xs flex justify-between items-center">
                        <span className="font-bold text-slate-800 dark:text-slate-200">{t.tipoTest || `Prueba ${idx + 1}`}</span>
                        <div className="flex gap-3 text-[11px] text-slate-600 dark:text-slate-400">
                          {t.promedioMs > 0 && <span>Reacción: <strong className="text-slate-900 dark:text-white">{t.promedioMs} ms</strong></span>}
                          <span>Errores: <strong className={t.erroresComision > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-800 dark:text-slate-200'}>{t.erroresComision}</strong></span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <h4 className="text-[11px] font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400 mb-2">Respuestas del Checklist</h4>
                {reporteSeleccionado.respuestas && Object.keys(reporteSeleccionado.respuestas).length > 0 ? (
                  <div className="max-h-60 overflow-y-auto space-y-2 pr-1">
                    {Object.entries(reporteSeleccionado.respuestas).map(([k, v]) => (
                      <div key={k} className="flex justify-between items-center bg-slate-50 border-slate-200 dark:bg-slate-950/70 p-3 rounded-xl border dark:border-white/[0.07]">
                        <span className="capitalize text-slate-700 dark:text-slate-300 font-medium text-xs">{k.replace(/_/g, ' ')}</span>
                        <span className={`font-bold text-xs px-3 py-1 rounded-lg border ${
                          String(v).toLowerCase() === 'no'
                            ? 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-400/30'
                            : 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-400/30'
                        }`}>
                          {String(v).toUpperCase()}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : reporteSeleccionado.bloqueoPorTestCognitivo ? (
                  <div className="p-4 bg-rose-50 border-rose-200 text-rose-700 dark:bg-rose-500/15 border dark:border-rose-400/30 dark:text-rose-300 rounded-2xl text-xs font-bold text-center">
                    El conductor no completó el checklist debido al bloqueo preventivo por fatiga / psicomotor.
                  </div>
                ) : (
                  <p className="text-xs text-slate-500 text-center py-4">No hay respuestas registradas.</p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-slate-200 dark:border-white/10 pt-4">
                <div>
                  <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-2">Tablero (Km)</p>
                  {reporteSeleccionado.fotoUrl ? (
                    <a href={reporteSeleccionado.fotoUrl} target="_blank" rel="noreferrer" className="block border border-slate-200 bg-slate-50 dark:border-white/10 dark:bg-slate-950/70 rounded-2xl p-2 flex flex-col items-center justify-center hover:border-emerald-400 transition-colors">
                      <img src={reporteSeleccionado.fotoUrl} alt="Foto Tablero" className="h-24 object-contain" />
                      <span className="text-[11px] font-mono font-bold text-slate-700 dark:text-slate-300 mt-1.5">
                        {reporteSeleccionado.kilometraje || 'Sin km'} km
                      </span>
                    </a>
                  ) : (
                    <div className="border border-dashed border-slate-300 bg-slate-50 dark:border-slate-700 dark:bg-slate-950/60 rounded-2xl p-4 h-32 flex flex-col items-center justify-center text-center">
                      <span className="text-xs font-bold text-slate-500">Sin foto de tablero</span>
                      <span className="text-[11px] font-mono font-bold text-slate-600 dark:text-slate-400 mt-1">
                        Km digitado: {reporteSeleccionado.kilometraje || 'No ingresado'}
                      </span>
                    </div>
                  )}
                </div>

                <div>
                  <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-2">Licencia Municipal</p>
                  {reporteSeleccionado.licenciaUrl ? (
                    <a href={reporteSeleccionado.licenciaUrl} target="_blank" rel="noreferrer" className="block border border-slate-200 bg-slate-50 dark:border-white/10 dark:bg-slate-950/70 rounded-2xl p-2 flex flex-col items-center justify-center hover:border-emerald-400 transition-colors">
                      <img src={reporteSeleccionado.licenciaUrl} alt="Foto Licencia" className="h-24 object-contain" />
                      <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300 mt-1.5">
                        Vence: {formatearFechaCorta(reporteSeleccionado.vencimientoLicencia)}
                      </span>
                    </a>
                  ) : (
                    <div className="border border-dashed border-slate-300 bg-slate-50 dark:border-slate-700 dark:bg-slate-950/60 rounded-2xl p-4 h-32 flex flex-col items-center justify-center text-center">
                      <span className="text-xs font-bold text-slate-500">Sin foto de licencia</span>
                      <span className="text-[11px] font-bold text-slate-600 dark:text-slate-400 mt-1">
                        Vence: {formatearFechaCorta(reporteSeleccionado.vencimientoLicencia)}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {reporteSeleccionado.firmaUrl && (
                <div>
                  <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-2 text-center">Firma del Conductor</p>
                  <div className="border border-slate-200 dark:border-white/10 bg-white rounded-2xl p-2 flex justify-center">
                    <img src={reporteSeleccionado.firmaUrl} alt="Firma del conductor" className="h-24 object-contain" />
                  </div>
                </div>
              )}

              <button
                onClick={() => setReporteSeleccionado(null)}
                className="w-full bg-slate-900 hover:bg-slate-800 text-white dark:bg-white/10 dark:hover:bg-white/20 font-bold uppercase tracking-wider text-xs py-4 rounded-xl border border-slate-800 dark:border-white/10 transition-colors"
              >
                Cerrar Detalles
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}