import { useState, useEffect } from 'react';
import { collection, query, orderBy, getDocs, deleteDoc, doc, where, updateDoc, addDoc, serverTimestamp } from 'firebase/firestore';
import { db, auth } from '../../lib/firebase';

export default function TabAgenda() {
  const [citas, setCitas] = useState<any[]>([]);
  const [otSeleccionada, setOtSeleccionada] = useState<any | null>(null);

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

  const cargarCitas = async () => {
    try {
      const q = query(collection(db, 'citas_taller'), orderBy('fecha', 'desc'));
      const querySnapshot = await getDocs(q);
      setCitas(querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    } catch (error) {
      console.error(error);
    }
  };

  const actualizarEstadoCita = async (idCita: string, nuevoEstado: string, patente: string) => {
    try {
      await updateDoc(doc(db, 'citas_taller', idCita), { estado: nuevoEstado });
      await logAccion('ACTUALIZAR_CITA', `Se cambió a '${nuevoEstado}' la cita del vehículo: ${patente}`);
      cargarCitas();
    } catch (error) {
      console.error("Error actualizando cita:", error);
    }
  };

  const eliminarCita = async (idCita: string, patente: string) => {
    const confirmar = window.confirm("¿Seguro que deseas eliminar esta cita permanentemente?");
    if (!confirmar) return;
    try {
      await deleteDoc(doc(db, 'citas_taller', idCita));
      await logAccion('ELIMINAR_CITA', `Se eliminó la cita médica del vehículo: ${patente}`);
      cargarCitas();
    } catch (error) {
      console.error("Error borrando cita:", error);
    }
  };

  const verOrdenTrabajo = async (idCita: string) => {
    try {
      const q = query(collection(db, 'ordenes_trabajo'), where('idCita', '==', idCita));
      const snap = await getDocs(q);
      if (!snap.empty) {
        setOtSeleccionada(snap.docs[0].data());
      } else {
        alert("No se encontró ninguna Orden de Trabajo asociada a esta cita.");
      }
    } catch (error) {
      console.error(error);
      alert("Error al obtener la Orden de Trabajo.");
    }
  };

  useEffect(() => {
    cargarCitas();
  }, []);

  return (
    <>
      <div className="bg-white border-slate-200 dark:bg-slate-900/90 rounded-3xl shadow-sm dark:shadow-xl overflow-hidden border dark:border-white/10">
        <div className="p-5 sm:p-6 bg-slate-50 border-slate-200 dark:bg-slate-950/70 border-b dark:border-white/10">
          <h2 className="font-display text-2xl font-bold uppercase text-slate-900 dark:text-white">Citas Agendadas y OTs</h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">Administra las horas reservadas y revisa las Órdenes de Trabajo.</p>
        </div>

        <div className="hidden md:block overflow-x-auto w-full scroll-touch">
          <table className="w-full text-left border-collapse min-w-[900px]">
            <thead>
              <tr className="bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-950/90 dark:text-slate-400 text-[10px] uppercase tracking-widest border-b dark:border-white/10">
                <th className="p-4 font-bold">Fecha / Hora</th>
                <th className="p-4 font-bold">Vehículo</th>
                <th className="p-4 font-bold">Taller Destino</th>
                <th className="p-4 font-bold text-center">Estado</th>
                <th className="p-4 font-bold text-center">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-white/[0.06]">
              {citas.length === 0 ? (
                <tr><td colSpan={5} className="p-8 text-center text-slate-500">No hay citas agendadas.</td></tr>
              ) : (
                citas.map((cita) => (
                  <tr key={cita.id} className="hover:bg-slate-50 dark:hover:bg-white/[0.03] transition-colors">
                    <td className="p-4">
                      <span className="font-bold text-slate-900 dark:text-white block text-sm">{cita.fecha}</span>
                      <span className="text-xs font-mono text-slate-500 dark:text-slate-400">{cita.hora}</span>
                    </td>
                    <td className="p-4 font-plate font-extrabold text-orange-600 dark:text-orange-300 text-base">{cita.patente}</td>
                    <td className="p-4">
                      <div className="text-sm font-bold text-slate-800 dark:text-slate-200">{cita.nombreTallerDestino || cita.tallerNombre || cita.tipoTaller || 'Taller Externo'}</div>
                      {cita.direccionCompletaTaller && (
                        <a
                          href={`https://www.google.com/maps/search/taller+${encodeURIComponent(cita.direccionCompletaTaller)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[11px] text-emerald-600 dark:text-emerald-400 font-bold hover:underline flex items-center gap-1 mt-1"
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor">
                            <path fillRule="evenodd" d="M5.05 4.05a7 7 0 119.9 9.9L10 18.9l-4.95-4.95a7 7 0 010-9.9zM10 11a2 2 0 100-4 2 2 0 000 4z" clipRule="evenodd" />
                          </svg>
                          Ubicar en Mapa
                        </a>
                      )}
                    </td>
                    <td className="p-4 text-center">
                      <span className={`px-3 py-1 rounded-full text-[11px] font-bold border ${
                        cita.estado === 'pendiente'
                          ? 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-400/30'
                          : cita.estado === 'completada'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-400/30'
                          : 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-400/30'
                      }`}>
                        {cita.estado.toUpperCase()}
                      </span>
                    </td>
                    <td className="p-4 text-center">
                      <div className="flex justify-center gap-2">
                        {cita.estado === 'completada' && (
                          <button
                            onClick={() => verOrdenTrabajo(cita.id)}
                            className="text-xs font-bold px-3 py-2 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 rounded-xl dark:hover:bg-emerald-500/25 border dark:border-emerald-400/30"
                          >
                            Ver OT
                          </button>
                        )}
                        {cita.estado === 'pendiente' && (
                          <>
                            <button
                              onClick={() => actualizarEstadoCita(cita.id, 'completada', cita.patente)}
                              className="text-xs font-bold px-3 py-2 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 rounded-xl dark:hover:bg-emerald-500/25 border dark:border-emerald-400/30"
                            >
                              Completar
                            </button>
                            <button
                              onClick={() => actualizarEstadoCita(cita.id, 'cancelada', cita.patente)}
                              className="text-xs font-bold px-3 py-2 bg-slate-100 text-slate-700 hover:bg-slate-200 border-slate-300 dark:bg-white/[0.06] dark:text-slate-300 rounded-xl dark:hover:bg-white/[0.12] border dark:border-white/10"
                            >
                              Cancelar
                            </button>
                          </>
                        )}
                        <button
                          onClick={() => eliminarCita(cita.id, cita.patente)}
                          className="text-xs font-bold px-3 py-2 bg-rose-50 text-rose-700 hover:bg-rose-100 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 rounded-xl dark:hover:bg-rose-500/25 border dark:border-rose-400/30"
                        >
                          Eliminar
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-col md:hidden gap-4 p-4">
          {citas.length === 0 ? (
            <div className="p-8 text-center text-slate-500 bg-slate-50 border-slate-200 dark:bg-slate-950/60 rounded-2xl border dark:border-white/10">No hay citas agendadas.</div>
          ) : (
            citas.map((cita) => (
              <div key={cita.id} className="bg-slate-50 border-slate-200 dark:bg-slate-950/70 rounded-2xl border dark:border-white/10 p-4 space-y-3">
                <div className="flex items-start justify-between gap-4">
                  <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Fecha / Hora</span>
                  <span className="text-right text-slate-900 dark:text-white font-bold text-xs">{cita.fecha}<br /><span className="font-mono text-slate-500 dark:text-slate-400">{cita.hora}</span></span>
                </div>

                <div className="flex items-start justify-between gap-4">
                  <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Vehículo</span>
                  <span className="font-plate font-extrabold text-orange-600 dark:text-orange-300 text-base text-right">{cita.patente}</span>
                </div>

                <div className="flex items-start justify-between gap-4">
                  <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Taller Destino</span>
                  <span className="text-right text-xs font-bold text-slate-800 dark:text-slate-200">
                    {cita.nombreTallerDestino || cita.tallerNombre || cita.tipoTaller || 'Taller Externo'}
                    {cita.direccionCompletaTaller && (
                      <a
                        href={`https://www.google.com/maps/search/taller+${encodeURIComponent(cita.direccionCompletaTaller)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold hover:underline flex items-center justify-end gap-1 mt-1"
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor">
                          <path fillRule="evenodd" d="M5.05 4.05a7 7 0 119.9 9.9L10 18.9l-4.95-4.95a7 7 0 010-9.9zM10 11a2 2 0 100-4 2 2 0 000 4z" clipRule="evenodd" />
                        </svg>
                        Ubicar en Mapa
                      </a>
                    )}
                  </span>
                </div>

                <div className="flex items-start justify-between gap-4">
                  <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Estado</span>
                  <span className={`px-3 py-1 rounded-full text-[10px] font-bold border ${
                    cita.estado === 'pendiente'
                      ? 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-400/30'
                      : cita.estado === 'completada'
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-400/30'
                      : 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-400/30'
                  }`}>
                    {cita.estado.toUpperCase()}
                  </span>
                </div>

                <div className="flex items-start justify-between gap-4 pt-2 border-t border-slate-200 dark:border-white/10">
                  <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Acciones</span>
                  <div className="flex flex-wrap justify-end gap-2">
                    {cita.estado === 'completada' && (
                      <button
                        onClick={() => verOrdenTrabajo(cita.id)}
                        className="text-xs font-bold px-3 py-2 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 rounded-xl dark:hover:bg-emerald-500/25 border dark:border-emerald-400/30"
                      >
                        Ver OT
                      </button>
                    )}
                    {cita.estado === 'pendiente' && (
                      <>
                        <button
                          onClick={() => actualizarEstadoCita(cita.id, 'completada', cita.patente)}
                          className="text-xs font-bold px-3 py-2 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 rounded-xl dark:hover:bg-emerald-500/25 border dark:border-emerald-400/30"
                        >
                          Completar
                        </button>
                        <button
                          onClick={() => actualizarEstadoCita(cita.id, 'cancelada', cita.patente)}
                          className="text-xs font-bold px-3 py-2 bg-slate-100 text-slate-700 hover:bg-slate-200 border-slate-300 dark:bg-white/[0.06] dark:text-slate-300 rounded-xl dark:hover:bg-white/[0.12] border dark:border-white/10"
                        >
                          Cancelar
                        </button>
                      </>
                    )}
                    <button
                      onClick={() => eliminarCita(cita.id, cita.patente)}
                      className="text-xs font-bold px-3 py-2 bg-rose-50 text-rose-700 hover:bg-rose-100 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 rounded-xl dark:hover:bg-rose-500/25 border dark:border-rose-400/30"
                    >
                      Eliminar
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {otSeleccionada && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4">
          <div className="glass-card rounded-3xl overflow-hidden w-full max-w-2xl animate-fade-in max-h-[90vh] flex flex-col">
            <div className="h-1.5 w-full bg-gradient-to-r from-orange-500 via-amber-400 to-orange-600 shrink-0" />
            <div className="p-6 sm:p-8 overflow-y-auto space-y-6">
              <div className="flex justify-between items-center border-b border-slate-200 dark:border-white/10 pb-4">
                <div>
                  <h3 className="font-display text-2xl sm:text-3xl font-bold uppercase text-slate-900 dark:text-white leading-none">
                    Orden de Trabajo Guardada
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
                    Vehículo: <span className="font-plate font-extrabold text-orange-600 dark:text-orange-300 text-sm">{otSeleccionada.patente}</span>
                  </p>
                </div>
                <span className="bg-slate-100 text-slate-700 border-slate-300 dark:bg-white/[0.06] dark:text-slate-300 border dark:border-white/10 text-[10px] font-bold uppercase tracking-widest px-3 py-1 rounded-full">
                  Solo Lectura
                </span>
              </div>

              {otSeleccionada.tipoVehiculo === 'Camioneta' ? (
                <div className="space-y-4">
                  <div className="bg-slate-50 border-slate-200 dark:bg-slate-950/70 p-4 rounded-2xl border dark:border-white/10">
                    <p className="text-xs sm:text-sm font-bold text-slate-600 dark:text-slate-300">Tipo: <span className="font-normal text-slate-900 dark:text-white">{otSeleccionada.datos.tipoMantenimiento}</span></p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {['cambioAceiteGeneral', 'cambioAceiteMotor', 'cambioAceiteTransmision', 'cambioFiltro', 'suspension', 'frenos', 'embrague', 'cajaCambios'].map((item) => {
                      if (!otSeleccionada.datos[item]) return null;
                      return (
                        <div key={item} className="text-xs bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 font-bold p-2.5 rounded-xl border dark:border-emerald-400/30 flex items-center gap-2">
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 shrink-0" viewBox="0 0 20 20" fill="currentColor">
                            <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                          </svg>
                          {item.replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase())}
                        </div>
                      );
                    })}
                  </div>
                  <div className="bg-slate-50 border-slate-200 dark:bg-slate-950/70 p-4 rounded-2xl border dark:border-white/10">
                    <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-1">Descripción</p>
                    <p className="text-xs sm:text-sm text-slate-800 dark:text-slate-200 whitespace-pre-wrap">{otSeleccionada.datos.descripcionTrabajo || 'Sin descripción'}</p>
                  </div>
                  <div className="bg-slate-50 border-slate-200 dark:bg-slate-950/70 p-4 rounded-2xl border dark:border-white/10">
                    <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-1">Observaciones</p>
                    <p className="text-xs sm:text-sm text-slate-800 dark:text-slate-200 whitespace-pre-wrap">{otSeleccionada.datos.observaciones || 'Sin observaciones'}</p>
                  </div>
                </div>
              ) : (
                <div className="space-y-6">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 border-slate-200 dark:bg-slate-950/70 p-4 rounded-2xl border dark:border-white/10">
                    <p className="text-xs sm:text-sm font-bold text-slate-600 dark:text-slate-300">Taller/Técnico: <span className="font-normal text-slate-900 dark:text-white">{otSeleccionada.datos.empresaTecnico}</span></p>
                    <p className="text-xs sm:text-sm font-bold text-slate-600 dark:text-slate-300">Horas Parada: <span className="font-normal text-slate-900 dark:text-white">{otSeleccionada.datos.horasParada}</span></p>
                  </div>

                  {otSeleccionada.datos.tareas && otSeleccionada.datos.tareas.length > 0 && (
                    <div>
                      <h4 className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-2">Tareas Realizadas</h4>
                      <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-white/10">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead className="bg-slate-100 text-slate-600 dark:bg-slate-950/90 dark:text-slate-400 uppercase text-[10px]">
                            <tr>
                              <th className="p-2.5 border-b border-slate-200 dark:border-white/10">Descripción</th>
                              <th className="p-2.5 border-b border-slate-200 dark:border-white/10 text-center">Horas</th>
                              <th className="p-2.5 border-b border-slate-200 dark:border-white/10 text-center">Inicio</th>
                              <th className="p-2.5 border-b border-slate-200 dark:border-white/10 text-center">Fin</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200 dark:divide-white/[0.06] text-slate-800 dark:text-slate-200">
                            {otSeleccionada.datos.tareas.map((t: any, i: number) => (
                              <tr key={i}>
                                <td className="p-2.5">{t.descripcion}</td>
                                <td className="p-2.5 text-center font-mono">{t.horas}</td>
                                <td className="p-2.5 text-center font-mono">{t.fInicio}</td>
                                <td className="p-2.5 text-center font-mono">{t.fFin}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {otSeleccionada.datos.repuestos && otSeleccionada.datos.repuestos.length > 0 && (
                    <div>
                      <h4 className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-2">Repuestos</h4>
                      <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-white/10">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead className="bg-slate-100 text-slate-600 dark:bg-slate-950/90 dark:text-slate-400 uppercase text-[10px]">
                            <tr>
                              <th className="p-2.5 border-b border-slate-200 dark:border-white/10 text-center">Cant.</th>
                              <th className="p-2.5 border-b border-slate-200 dark:border-white/10 text-center">Unidad</th>
                              <th className="p-2.5 border-b border-slate-200 dark:border-white/10">Descripción</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200 dark:divide-white/[0.06] text-slate-800 dark:text-slate-200">
                            {otSeleccionada.datos.repuestos.map((r: any, i: number) => (
                              <tr key={i}>
                                <td className="p-2.5 text-center font-mono">{r.cant}</td>
                                <td className="p-2.5 text-center">{r.unidad}</td>
                                <td className="p-2.5">{r.descripcion}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  <div className="bg-slate-50 border-slate-200 dark:bg-slate-950/70 p-4 rounded-2xl border dark:border-white/10">
                    <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-1">Observaciones</p>
                    <p className="text-xs sm:text-sm text-slate-800 dark:text-slate-200 whitespace-pre-wrap">{otSeleccionada.datos.observaciones || 'Sin observaciones'}</p>
                  </div>
                </div>
              )}

              <button
                onClick={() => setOtSeleccionada(null)}
                className="w-full bg-slate-900 hover:bg-slate-800 text-white dark:bg-white/10 dark:hover:bg-white/20 font-bold uppercase tracking-wider text-xs py-4 rounded-xl border border-slate-800 dark:border-white/10 transition-colors"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}