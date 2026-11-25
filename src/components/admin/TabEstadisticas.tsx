import { useState, useEffect, useMemo } from 'react';
import { collection, query, orderBy, getDocs } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useTheme } from '../../context/ThemeContext';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';

export default function TabEstadisticas() {
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';

  const [reportes, setReportes] = useState<any[]>([]);
  const [vehiculoEstadistica, setVehiculoEstadistica] = useState<string>('');
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    const cargarDatos = async () => {
      try {
        const q = query(collection(db, 'reportes'), orderBy('fecha', 'asc'));
        const querySnapshot = await getDocs(q);
        const reportesData = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

        const limiteDias = new Date();
        limiteDias.setDate(limiteDias.getDate() - 15);

        const reportesValidos = reportesData.filter((rep: any) => {
          if (rep.fecha && typeof rep.fecha.toDate === 'function') {
            return rep.fecha.toDate().getTime() >= limiteDias.getTime();
          }
          return true;
        });

        setReportes(reportesValidos.reverse());
      } catch (error) {
        console.error(error);
      } finally {
        setCargando(false);
      }
    };
    cargarDatos();
  }, []);

  const estadisticas = useMemo(() => {
    if (!vehiculoEstadistica) return { datos: [], kpis: null };

    const reportesVehiculo = [...reportes]
      .filter(r => r.vehiculoId === vehiculoEstadistica && r.kilometraje !== "No ingresado")
      .sort((a, b) => {
        const fechaA = a.fecha?.toMillis() || 0;
        const fechaB = b.fecha?.toMillis() || 0;
        return fechaA - fechaB;
      });

    if (reportesVehiculo.length < 2) return { datos: [], kpis: null };

    const registroPorDia: Record<string, { maxKm: number, timestamp: number }> = {};

    reportesVehiculo.forEach(rep => {
      const fechaObj = rep.fecha?.toDate();
      if (!fechaObj) return;

      const fechaStr = `${fechaObj.getDate()}/${fechaObj.getMonth() + 1}`;
      const kms = Number(rep.kilometraje);

      if (!isNaN(kms)) {
        if (!registroPorDia[fechaStr] || kms > registroPorDia[fechaStr].maxKm) {
          registroPorDia[fechaStr] = { maxKm: kms, timestamp: fechaObj.getTime() };
        }
      }
    });

    const diasOrdenados = Object.keys(registroPorDia)
      .map(fecha => ({
        fecha,
        maxKm: registroPorDia[fecha].maxKm,
        timestamp: registroPorDia[fecha].timestamp
      }))
      .sort((a, b) => a.timestamp - b.timestamp);

    const datos = [];
    let totalKms = 0;
    let maxDia = { fecha: '-', kms: 0 };

    for (let i = 1; i < diasOrdenados.length; i++) {
      let diferencia = diasOrdenados[i].maxKm - diasOrdenados[i - 1].maxKm;
      if (diferencia < 0) diferencia = 0;

      datos.push({
        fecha: diasOrdenados[i].fecha,
        kmsRecorridos: diferencia,
        kilometrajeTotal: diasOrdenados[i].maxKm
      });
    }

    const ultimos15 = datos.slice(-15);

    ultimos15.forEach(d => {
      totalKms += d.kmsRecorridos;
      if (d.kmsRecorridos > maxDia.kms) {
        maxDia = { fecha: d.fecha, kms: d.kmsRecorridos };
      }
    });

    const promedio = ultimos15.length > 0 ? Math.round(totalKms / ultimos15.length) : 0;

    return {
      datos: ultimos15,
      kpis: {
        total: totalKms,
        promedio: promedio,
        maximo: maxDia
      }
    };
  }, [reportes, vehiculoEstadistica]);

  const vehiculosConReportes = Array.from(new Set(reportes.filter(r => r.vehiculoId).map(r => r.vehiculoId)));

  useEffect(() => {
    if (vehiculosConReportes.length > 0 && !vehiculoEstadistica) {
      setVehiculoEstadistica(vehiculosConReportes[0]);
    }
  }, [vehiculosConReportes, vehiculoEstadistica]);

  if (cargando) {
    return (
      <div className="p-8 text-center text-slate-500 dark:text-slate-400 bg-white border-slate-200 dark:bg-slate-900/90 rounded-3xl border dark:border-white/10">
        Cargando datos estadísticos...
      </div>
    );
  }

  return (
    <div className="bg-white border-slate-200 dark:bg-slate-900/90 rounded-3xl shadow-sm dark:shadow-xl p-5 sm:p-6 border dark:border-white/10">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-8 gap-4 border-b border-slate-200 dark:border-white/10 pb-6">
        <div>
          <h2 className="font-display text-2xl font-bold uppercase text-slate-900 dark:text-white">Variación de Kilometraje</h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">Últimos 15 días de registro</p>
        </div>
        <div className="w-full sm:w-auto">
          <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-widest mb-2">
            Seleccionar Vehículo
          </label>
          <select
            value={vehiculoEstadistica}
            onChange={(e) => setVehiculoEstadistica(e.target.value)}
            className="w-full sm:w-64 p-3 bg-slate-50 border-slate-300 text-slate-900 focus:border-emerald-500 dark:bg-slate-950/80 border dark:border-slate-700 rounded-xl dark:focus:border-emerald-400 focus:outline-none font-plate font-bold dark:text-white"
          >
            {vehiculosConReportes.length === 0 ? (
              <option value="" className="bg-white dark:bg-slate-900">Sin registros</option>
            ) : (
              vehiculosConReportes.map(v => (
                <option key={v} value={v} className="bg-white dark:bg-slate-900">{v}</option>
              ))
            )}
          </select>
        </div>
      </div>

      {estadisticas.datos.length === 0 ? (
        <div className="flex items-center justify-center h-64 bg-slate-50 border-slate-300 dark:bg-slate-950/60 rounded-2xl border border-dashed dark:border-slate-700 p-4 text-center">
          <p className="text-slate-500 dark:text-slate-400 text-xs sm:text-sm font-medium">
            Necesitas reportes en al menos 2 días distintos para generar la gráfica.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
          <div className="lg:col-span-3 h-80 bg-slate-50 border-slate-200 dark:bg-slate-950/50 p-4 rounded-2xl border dark:border-white/[0.06]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={estadisticas.datos} margin={{ top: 10, right: 20, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={isDark ? 'rgba(255,255,255,0.07)' : '#e2e8f0'} vertical={false} />
                <XAxis dataKey="fecha" tick={{ fill: isDark ? '#94a3b8' : '#64748b', fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: isDark ? '#94a3b8' : '#64748b', fontSize: 12 }} axisLine={false} tickLine={false} tickFormatter={(val) => `${val} km`} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: isDark ? '#0f172a' : '#ffffff',
                    borderRadius: '16px',
                    border: isDark ? '1px solid rgba(255,255,255,0.12)' : '1px solid #e2e8f0',
                    boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.2)',
                    color: isDark ? '#f8fafc' : '#0f172a'
                  }}
                  formatter={(value: any) => [`${value} km recorridos`, 'Variación']}
                  labelStyle={{ fontWeight: 'bold', color: '#10b981', marginBottom: '4px' }}
                />
                <Legend iconType="circle" wrapperStyle={{ paddingTop: '16px', color: isDark ? '#cbd5e1' : '#334155' }} />
                <Line
                  type="monotone"
                  dataKey="kmsRecorridos"
                  name="Kms Recorridos por Día"
                  stroke="#10b981"
                  strokeWidth={3.5}
                  dot={{ r: 5, fill: '#10b981', strokeWidth: 2, stroke: isDark ? '#0f172a' : '#ffffff' }}
                  activeDot={{ r: 7, fill: '#34d399' }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>

          <div className="lg:col-span-1 flex flex-col gap-4">
            <div className="bg-slate-50 border-slate-200 dark:bg-slate-950/70 p-5 rounded-2xl border dark:border-white/10 border-l-4 border-l-slate-400">
              <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-1">Total Período</p>
              <p className="font-display text-4xl font-bold text-slate-900 dark:text-white">
                {estadisticas.kpis?.total.toLocaleString()} <span className="text-base font-sans font-medium text-slate-500 dark:text-slate-400">km</span>
              </p>
            </div>
            <div className="bg-emerald-50 border-emerald-200 dark:bg-emerald-500/10 p-5 rounded-2xl border dark:border-emerald-400/25 border-l-4 border-l-emerald-500">
              <p className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 uppercase tracking-widest mb-1">Promedio Diario</p>
              <p className="font-display text-4xl font-bold text-emerald-700 dark:text-emerald-300">
                {estadisticas.kpis?.promedio.toLocaleString()} <span className="text-base font-sans font-medium text-emerald-600/80 dark:text-emerald-200/70">km</span>
              </p>
            </div>
            <div className="bg-orange-50 border-orange-200 dark:bg-orange-500/10 p-5 rounded-2xl border dark:border-orange-400/25 border-l-4 border-l-orange-500">
              <p className="text-[11px] font-bold text-orange-700 dark:text-orange-300 uppercase tracking-widest mb-1">Pico Máximo</p>
              <p className="font-display text-4xl font-bold text-orange-700 dark:text-orange-300">
                {estadisticas.kpis?.maximo.kms.toLocaleString()} <span className="text-base font-sans font-medium text-orange-600/80 dark:text-orange-200/70">km</span>
              </p>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-2">Registrado el {estadisticas.kpis?.maximo.fecha}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}