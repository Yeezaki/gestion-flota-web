import { useState, useEffect } from 'react';
import { collection, addDoc, query, orderBy, onSnapshot, serverTimestamp } from 'firebase/firestore';
import { signOut } from 'firebase/auth';
import { useNavigate } from 'react-router-dom';
import { db, auth } from '../lib/firebase';
import { ModuloTorreControl } from '../components/torreControl/ModuloTorreControl';
import { ResponsiveLayout } from '../components/common/ResponsiveLayout';
import { ResponsiveTable } from '../components/common/ResponsiveTable';
import type { ReporteVelocidadGPS } from '../constants';

export default function DashboardTorreControl() {
  const navigate = useNavigate();
  const [reportes, setReportes] = useState<ReporteVelocidadGPS[]>([]);
  const [modoCarga, setModoCarga] = useState(false);

  useEffect(() => {
    const unsub = onSnapshot(
      query(collection(db, 'reportes_gps_velocidad'), orderBy('fechaRecorrido', 'desc')),
      (s) => {
        setReportes(s.docs.map((d) => ({ id: d.id, ...d.data() } as ReporteVelocidadGPS)));
      }
    );
    return () => unsub();
  }, []);

  const totalExcesos = reportes.reduce((acc, r) => acc + (r.excesosVelocidadDetectados || 0), 0);
  const totalKm = Math.round(reportes.reduce((acc, r) => acc + (r.kilometrajeTotalKm || 0), 0));
  const velPromedioGlobal =
    reportes.length > 0
      ? Math.round((reportes.reduce((acc, r) => acc + r.velocidadMediaKmh, 0) / reportes.length) * 10) / 10
      : 0;

  const salir = async () => {
    await signOut(auth);
    navigate('/login');
  };

  return (
    <ResponsiveLayout
      badge="Centro Telemático y Tráfico de Ruta"
      titulo="Torre de Control"
      subtitulo="Monitoreo de velocidades GPS, análisis de trayectos y excesos de velocidad"
      acciones={
        <>
          <button
            type="button"
            onClick={() => setModoCarga(!modoCarga)}
            className="flex-1 sm:flex-none px-4 py-2.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 rounded-xl shadow-lg shadow-emerald-600/20 transition-all text-center"
          >
            {modoCarga ? 'Ver Monitoreo' : '+ Cargar Archivo GPS'}
          </button>
          <button
            type="button"
            onClick={salir}
            className="flex-1 sm:flex-none px-4 py-2.5 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 border-slate-300 dark:text-slate-200 dark:bg-white/[0.06] dark:hover:bg-white/[0.12] border dark:border-white/10 rounded-xl transition-all text-center"
          >
            Cerrar Sesión
          </button>
        </>
      }
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="bg-white border-slate-200 dark:bg-slate-900/90 p-5 rounded-2xl border dark:border-white/10 border-t-2 border-t-emerald-500 shadow-xs">
          <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Velocidad Promedio Flota</span>
          <div className="font-display text-3xl sm:text-4xl font-bold text-slate-900 dark:text-white mt-1">{velPromedioGlobal} km/h</div>
          <p className="text-[11px] text-slate-500 mt-1">Calculado sobre {reportes.length} recorridos registrados</p>
        </div>

        <div className="bg-white border-slate-200 dark:bg-slate-900/90 p-5 rounded-2xl border dark:border-white/10 border-t-2 border-t-rose-500 shadow-xs">
          <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Total Eventos de Exceso</span>
          <div className={`font-display text-3xl sm:text-4xl font-bold mt-1 ${totalExcesos > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
            {totalExcesos}
          </div>
          <p className="text-[11px] text-slate-500 mt-1">Superaciones de límite reglamentario</p>
        </div>

        <div className="bg-white border-slate-200 dark:bg-slate-900/90 p-5 rounded-2xl border dark:border-white/10 border-t-2 border-t-teal-500 shadow-xs sm:col-span-2 lg:col-span-1">
          <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Distancia Monitoreada</span>
          <div className="font-display text-3xl sm:text-4xl font-bold text-emerald-700 dark:text-emerald-400 mt-1">{totalKm} km</div>
          <p className="text-[11px] text-slate-500 mt-1">Trayectos analizados mediante GPS</p>
        </div>
      </div>

      {modoCarga ? (
        <div className="bg-white border-slate-200 dark:bg-slate-900/90 rounded-3xl border dark:border-white/10 p-5 sm:p-6 shadow-sm dark:shadow-xl">
          <ModuloTorreControl
            usuarioUid={auth.currentUser?.uid || 'torre-uid'}
            usuarioNombre={auth.currentUser?.email || 'Operador de Torre'}
            onGuardarReporte={async (rep) => {
              await addDoc(collection(db, 'reportes_gps_velocidad'), {
                ...rep,
                creadoEn: serverTimestamp()
              });
              setModoCarga(false);
            }}
          />
        </div>
      ) : (
        <div className="bg-white border-slate-200 dark:bg-slate-900/90 rounded-3xl border dark:border-white/10 p-5 sm:p-6 shadow-sm dark:shadow-xl space-y-4">
          <h3 className="text-xs font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400">
            Historial de Recorridos y Velocidades
          </h3>

          <ResponsiveTable minWidth="min-w-[700px]">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100 text-slate-600 dark:bg-slate-950/90 dark:text-slate-400 uppercase text-[10px] tracking-widest">
                <tr>
                  <th className="p-3.5">Patente</th>
                  <th className="p-3.5">Conductor</th>
                  <th className="p-3.5">Ruta</th>
                  <th className="p-3.5">Vel. Media</th>
                  <th className="p-3.5">Vel. Máxima</th>
                  <th className="p-3.5">Distancia</th>
                  <th className="p-3.5">Excesos</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-white/[0.06]">
                {reportes.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-6 text-center text-slate-500">
                      No hay registros telemáticos GPS almacenados.
                    </td>
                  </tr>
                ) : (
                  reportes.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50 dark:hover:bg-white/[0.03] transition-colors">
                      <td className="p-3.5 font-plate font-bold text-slate-900 dark:text-white">{r.vehiculoPatente}</td>
                      <td className="p-3.5 text-slate-800 dark:text-slate-200">{r.conductorNombre || 'Sin asignar'}</td>
                      <td className="p-3.5 text-slate-500 dark:text-slate-400">{r.origen} → {r.destino}</td>
                      <td className="p-3.5 font-mono text-slate-700 dark:text-slate-300">{r.velocidadMediaKmh} km/h</td>
                      <td className="p-3.5 font-mono font-bold text-slate-900 dark:text-white">{r.velocidadMaximaKmh} km/h</td>
                      <td className="p-3.5 font-mono text-slate-700 dark:text-slate-300">{r.kilometrajeTotalKm} km</td>
                      <td className="p-3.5">
                        <span
                          className={`px-2.5 py-0.5 rounded text-[10px] font-bold border ${
                            r.excesosVelocidadDetectados > 0
                              ? 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-400/30'
                              : 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-400/30'
                          }`}
                        >
                          {r.excesosVelocidadDetectados} excesos
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </ResponsiveTable>
        </div>
      )}
    </ResponsiveLayout>
  );
}