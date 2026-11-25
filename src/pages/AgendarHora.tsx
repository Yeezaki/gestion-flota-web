import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { collection, addDoc, query, where, getDocs, serverTimestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import fondoTaller from '../assets/taller.jpg';
import { IconoLlaveTaller } from '../components/common/RoleIcons';

const HORAS_DISPONIBLES = ['09:00', '10:00', '11:00', '12:00', '14:00', '15:00', '16:00', '17:00'];

const ETIQUETA_PROYECTO = 'flota_app';

export default function AgendarHora() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [fecha, setFecha] = useState('');
  const [horaSeleccionada, setHoraSeleccionada] = useState('');
  const [horasOcupadas, setHorasOcupadas] = useState<string[]>([]);
  const [cargando, setCargando] = useState(false);
  const [guardando, setGuardando] = useState(false);

  const [reservaExitosa, setReservaExitosa] = useState(false);

  const [talleres, setTalleres] = useState<any[]>([]);
  const [tallerSeleccionado, setTallerSeleccionado] = useState('');

  const [fallaEspecifica, setFallaEspecifica] = useState<string | null>(null);
  const [categoriaTaller, setCategoriaTaller] = useState('mecanico');

  const hoy = new Date().toISOString().split('T')[0];

  useEffect(() => {
    const cargarTalleres = async () => {
      try {
        const q = query(collection(db, 'usuarios'), where('rol', '==', 'taller'));
        const snapshot = await getDocs(q);

        const lista = snapshot.docs
          .map(doc => ({ id: doc.id, ...doc.data() }))
          .filter((t: any) => t.proyecto === ETIQUETA_PROYECTO);

        setTalleres(lista);
        if (lista.length > 0) {
          setTallerSeleccionado(lista[0].id);
        }
      } catch (error) {
        console.error("Error cargando talleres:", error);
      }
    };
    cargarTalleres();
  }, []);

  useEffect(() => {
    const analizarUltimoReporte = async () => {
      if (!id) return;
      try {
        const q = query(collection(db, 'reportes'), where('vehiculoId', '==', id.toUpperCase()));
        const snapshot = await getDocs(q);

        if (!snapshot.empty) {
          const reportes = snapshot.docs.map(doc => doc.data());
          reportes.sort((a, b) => {
            const timeA = a.fecha?.toMillis ? a.fecha.toMillis() : 0;
            const timeB = b.fecha?.toMillis ? b.fecha.toMillis() : 0;
            return timeB - timeA;
          });

          const reporte = reportes[0];

          if (reporte.fallaCritica && reporte.respuestas) {
            const resp = reporte.respuestas;

            if (resp['luces_frontales'] === 'no' || resp['luces_traseras'] === 'no' || resp['luces_remolque'] === 'no' || resp['luces_altas_bajas'] === 'no' || resp['luces_freno_interm'] === 'no') {
              setCategoriaTaller('electrico automotriz');
              setFallaEspecifica('Falla eléctrica (Luces)');
            } else if (resp['frenos_servicio'] === 'no' || resp['frenos_camioneta'] === 'no' || resp['freno_estacionamiento'] === 'no') {
              setCategoriaTaller('especialista en frenos');
              setFallaEspecifica('Falla en sistema de frenos');
            } else if (resp['neumaticos_tracto'] === 'no' || resp['neumaticos_remolque'] === 'no' || resp['neumaticos_camioneta'] === 'no') {
              setCategoriaTaller('vulcanizacion');
              setFallaEspecifica('Falla en neumáticos');
            } else if (resp['suspension_chasis'] === 'no') {
              setCategoriaTaller('de suspension');
              setFallaEspecifica('Falla en suspensión/chasis');
            } else {
              setCategoriaTaller('mecanico');
              setFallaEspecifica('Falla mecánica general');
            }
          }
        }
      } catch (error) {
        console.error("Error analizando reporte", error);
      }
    };
    analizarUltimoReporte();
  }, [id]);

  useEffect(() => {
    if (!fecha || !tallerSeleccionado) return;
    const cargarHorasOcupadas = async () => {
      setCargando(true);
      try {
        const q = query(collection(db, 'citas_taller'), where('fecha', '==', fecha));
        const snapshot = await getDocs(q);
        const ocupadas = snapshot.docs
          .map(doc => doc.data())
          .filter(data => data.tallerId === tallerSeleccionado)
          .map(data => data.hora);
        setHorasOcupadas(ocupadas);
        setHoraSeleccionada('');
      } catch (error) {
        console.error(error);
      } finally {
        setCargando(false);
      }
    };
    cargarHorasOcupadas();
  }, [fecha, tallerSeleccionado]);

  const confirmarReserva = async () => {
    if (!fecha || !horaSeleccionada || !id || !tallerSeleccionado) return;

    const confirmar = window.confirm(`¿Confirmar solicitud de taller externo para el vehiculo ${id} el día ${fecha} a las ${horaSeleccionada}?`);
    if (!confirmar) return;

    const tallerDestino = talleres.find(t => t.id === tallerSeleccionado);
    const direccionTallerDestino = tallerDestino ? (tallerDestino.ciudadTaller ? `${tallerDestino.direccionTaller}, ${tallerDestino.ciudadTaller}` : tallerDestino.ubicacionTaller) : '';

    setGuardando(true);
    try {
      await addDoc(collection(db, 'citas_taller'), {
        vehiculoId: id,
        patente: id.toUpperCase(),
        fecha: fecha,
        hora: horaSeleccionada,
        estado: 'pendiente',
        motivo: fallaEspecifica || 'Mantenimiento preventivo',
        tipoTaller: tallerDestino?.nombreTaller || 'Externo Asociado',
        direccionCompletaTaller: direccionTallerDestino,
        tallerId: tallerSeleccionado,
        esquemaPago: '80% Taller / 20% Ecopanta',
        fechaRegistro: serverTimestamp()
      });
      setReservaExitosa(true);
    } catch (error) {
      console.error(error);
      alert('Hubo un error al enviar la solicitud.');
    } finally {
      setGuardando(false);
    }
  };

  const tallerActual = talleres.find(t => t.id === tallerSeleccionado);
  const direccionParaMapa = tallerActual ? (tallerActual.ciudadTaller ? `${tallerActual.direccionTaller}, ${tallerActual.ciudadTaller}` : tallerActual.ubicacionTaller || tallerActual.direccionTaller) : '';

  if (reservaExitosa) {
    return (
      <div
        className="min-h-screen flex items-center justify-center p-4 text-center relative bg-cover bg-center bg-fixed"
        style={{ backgroundImage: `url(${fondoTaller})` }}
      >
        <div className="fixed inset-0 bg-gradient-to-b from-slate-900/45 via-slate-900/55 to-slate-950/80 dark:from-slate-950/75 dark:via-slate-950/85 dark:to-slate-950/95" />

        <div className="glass-card p-9 rounded-3xl max-w-md relative z-10 animate-fade-in border-t-4 border-t-emerald-500 w-full">
          <div className="mx-auto w-16 h-16 bg-emerald-100 border border-emerald-300 text-emerald-700 dark:bg-emerald-500/15 dark:border-emerald-400/30 dark:text-emerald-400 rounded-2xl flex items-center justify-center mb-6">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h1 className="font-display text-3xl font-bold uppercase text-slate-900 dark:text-white mb-3">Hora Agendada con Éxito</h1>
          <p className="text-slate-600 dark:text-slate-300 text-sm leading-relaxed mb-8 font-medium">
            Tu solicitud de taller para el vehículo <span className="font-plate font-bold text-slate-900 dark:text-white">{id}</span> ha sido enviada a la administración. Muchas gracias por tu compromiso.
          </p>

          <button
            onClick={() => window.location.href = `/v/${id}`}
            className="text-xs font-bold uppercase tracking-widest text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition-colors"
          >
            Volver a escanear QR
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className="min-h-screen flex flex-col items-center p-4 md:p-6 relative bg-cover bg-center bg-fixed"
      style={{ backgroundImage: `url(${fondoTaller})` }}
    >
      <div className="fixed inset-0 bg-gradient-to-b from-slate-900/45 via-slate-900/55 to-slate-950/80 dark:from-slate-950/70 dark:via-slate-950/80 dark:to-slate-950/95" />

      <div className="glass-card rounded-3xl max-w-md w-full relative z-10 my-auto animate-fade-in overflow-hidden">
        <div className="h-1.5 w-full bg-gradient-to-r from-orange-500 via-amber-400 to-orange-600" />

        <div className="p-6 sm:p-8">
          <div className="text-center mb-6 border-b border-slate-200 dark:border-white/10 pb-6">
            <div className="w-12 h-12 rounded-2xl bg-orange-100 border border-orange-200 text-orange-700 dark:bg-orange-500/15 dark:border-orange-400/30 dark:text-orange-400 flex items-center justify-center mx-auto mb-3">
              <IconoLlaveTaller className="w-6 h-6" />
            </div>
            <h2 className="font-display text-3xl font-bold uppercase text-slate-900 dark:text-white">Solicitar Taller</h2>
            <div className="flex justify-center mt-2">
              <span className="plate-badge font-plate text-base font-extrabold text-orange-700 dark:text-orange-300 px-4 py-1 rounded-xl">
                {id}
              </span>
            </div>
          </div>

          <div className="mb-8">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 uppercase tracking-widest">
              1. Seleccionar Taller y Agendar
            </label>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              Selecciona el taller de la lista y la fecha para tu ingreso.
            </p>

            {fallaEspecifica && (
              <div className="mb-4 bg-orange-50 border-orange-300 dark:bg-orange-500/15 p-3.5 rounded-xl border dark:border-orange-400/30 animate-fade-in">
                <span className="text-[11px] font-bold uppercase tracking-wider text-orange-700 dark:text-orange-300">Problema Derivado: </span>
                <span className="text-sm font-bold text-slate-900 dark:text-white">{fallaEspecifica}</span>
              </div>
            )}

            {talleres.length > 0 ? (
              <select
                value={tallerSeleccionado}
                onChange={(e) => setTallerSeleccionado(e.target.value)}
                className="w-full p-3.5 bg-white border border-slate-300 text-slate-900 dark:bg-slate-950/80 dark:border-slate-700 dark:text-slate-100 rounded-2xl font-semibold text-sm focus:border-orange-500 focus:outline-none transition-all mb-4"
              >
                {talleres.map(t => (
                  <option key={t.id} value={t.id} className="bg-white dark:bg-slate-900">{t.nombreTaller}</option>
                ))}
              </select>
            ) : (
              <div className="p-4 bg-amber-50 text-amber-800 border-amber-300 dark:bg-amber-500/15 dark:text-amber-300 rounded-2xl mb-4 text-xs font-bold border dark:border-amber-400/30">
                No hay talleres asociados registrados en el sistema. Contacta a administración.
              </div>
            )}

            {tallerActual && (
              <div className="mb-5 bg-slate-50 border border-slate-200 dark:bg-slate-950/60 dark:border-white/10 p-4 rounded-2xl flex flex-col animate-fade-in">
                <div className="mb-3">
                  <h4 className="font-bold text-base text-slate-900 dark:text-white">{tallerActual.nombreTaller}</h4>
                  <span className="inline-block bg-orange-100 text-orange-800 border-orange-200 dark:bg-orange-500/15 dark:text-orange-300 border dark:border-orange-400/30 text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-md mt-1">
                    {tallerActual.especialidadTaller || 'Mecánica General'}
                  </span>
                </div>

                <div className="w-full h-44 rounded-xl overflow-hidden border border-slate-200 dark:border-white/10 mb-3 bg-slate-100 dark:bg-slate-900">
                  <iframe
                    width="100%"
                    height="100%"
                    frameBorder="0"
                    style={{ border: 0 }}
                    src={`https://maps.google.com/maps?q=${encodeURIComponent(direccionParaMapa)}&t=&z=15&ie=UTF8&iwloc=&output=embed`}
                    allowFullScreen
                    title="Ubicación del Taller"
                  />
                </div>

                <div className="flex items-center gap-2 text-xs font-medium text-slate-700 bg-white border-slate-200 dark:text-slate-300 dark:bg-slate-900/90 p-3 rounded-xl border dark:border-white/10">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-orange-600 dark:text-orange-400 shrink-0" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M5.05 4.05a7 7 0 119.9 9.9L10 18.9l-4.95-4.95a7 7 0 010-9.9zM10 11a2 2 0 100-4 2 2 0 000 4z" clipRule="evenodd" />
                  </svg>
                  <span className="leading-tight">{direccionParaMapa}</span>
                </div>
              </div>
            )}

            <input
              type="date"
              min={hoy}
              value={fecha}
              onChange={(e) => setFecha(e.target.value)}
              disabled={talleres.length === 0}
              className="w-full p-3.5 bg-white border border-slate-300 text-slate-900 dark:bg-slate-950/80 dark:border-slate-700 dark:text-slate-100 rounded-2xl font-semibold text-sm focus:border-orange-500 focus:outline-none transition-all mb-4"
            />

            {fecha && talleres.length > 0 && (
              <div className="animate-fade-in">
                {cargando ? (
                  <p className="text-center text-xs text-slate-500 dark:text-slate-400 py-4">Verificando disponibilidad en taller...</p>
                ) : (
                  <div className="grid grid-cols-2 gap-2.5 mb-6">
                    {HORAS_DISPONIBLES.map(h => {
                      const ocupada = horasOcupadas.includes(h);
                      const seleccionada = horaSeleccionada === h;
                      return (
                        <button
                          key={h}
                          disabled={ocupada}
                          onClick={() => setHoraSeleccionada(h)}
                          className={`py-3 rounded-xl font-bold text-xs transition-all border ${
                            ocupada
                              ? 'bg-slate-100 text-slate-400 border-slate-200 dark:bg-slate-900/50 dark:text-slate-600 dark:border-slate-800 cursor-not-allowed'
                              : seleccionada
                                ? 'bg-orange-500 text-white border-orange-500 shadow-lg shadow-orange-500/25'
                                : 'bg-white text-slate-700 border-slate-300 hover:border-orange-500 hover:text-orange-600 dark:bg-slate-900/80 dark:text-slate-200 dark:border-slate-700 dark:hover:border-orange-400/60 dark:hover:text-orange-300'
                          }`}
                        >
                          {h} {ocupada && '(Ocupado)'}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            <button
              onClick={confirmarReserva}
              disabled={!fecha || !horaSeleccionada || guardando || talleres.length === 0}
              className={`w-full font-bold text-xs sm:text-sm uppercase tracking-widest py-4 rounded-2xl transition-all shadow-lg ${
                !fecha || !horaSeleccionada || guardando || talleres.length === 0
                  ? 'bg-slate-200 text-slate-400 dark:bg-slate-800 dark:text-slate-500 cursor-not-allowed shadow-none'
                  : 'bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-400 hover:to-amber-400 text-white shadow-orange-500/25 active:scale-[0.98]'
              }`}
            >
              {guardando ? 'Enviando solicitud...' : 'Confirmar Solicitud'}
            </button>
          </div>

          <div className="pt-6 border-t border-slate-200 dark:border-white/10">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 uppercase tracking-widest">
              2. Urgencia en Ruta (Sin reserva)
            </label>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
              Usa esta opción solo si necesitas un taller por emergencia y no puedes esperar la coordinación.
            </p>
            <a
              href={`https://www.google.com/maps/search/taller+${categoriaTaller}+cerca+de+mi`}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full flex items-center justify-center gap-2 bg-emerald-50 hover:bg-emerald-100 border-emerald-300 text-emerald-700 dark:bg-emerald-500/10 dark:hover:bg-emerald-500/20 border dark:border-emerald-400/30 dark:text-emerald-300 font-bold py-3 px-4 rounded-xl transition-all text-xs"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
              Ver talleres cercanos en Maps
            </a>
          </div>

          <div className="mt-6 text-center border-t border-slate-200 dark:border-white/10 pt-5">
            <button
              onClick={() => navigate(`/v/${id}`)}
              className="text-xs font-bold uppercase tracking-widest text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white px-4 py-2 rounded-lg transition-colors"
            >
              Cancelar y volver al resumen
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}