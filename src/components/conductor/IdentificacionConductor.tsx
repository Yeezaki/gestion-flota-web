import { useState } from 'react';
import { IconoVolante } from '../common/RoleIcons';

type UbicacionGPS = {
  latitud: number;
  longitud: number;
  precisionMetros: number;
  enlaceMapa: string;
};

type IdentificacionConductorProps = {
  patente: string;
  nombreConductor: string;
  setNombreConductor: (val: string) => void;
  rutConductor: string;
  setRutConductor: (val: string) => void;
  fotoLicenciaPreview: string | null;
  setFotoLicenciaPreview: (val: string | null) => void;
  setFotoLicencia: (val: File | null) => void;
  vencimientoLicencia: string;
  setVencimientoLicencia: (val: string) => void;
  ubicacionGPS: UbicacionGPS | null;
  setUbicacionGPS: (val: UbicacionGPS | null) => void;
  vehiculo?: any;
  forzarDescarga?: (url: string, nombre: string) => void;
  calcularEstadoVencimiento?: (fecha: string) => { texto: string; clase: string };
  onContinuar: () => void;
  onVolverMenu?: () => void;
};

const formatearRutChileno = (valor: string) => {
  const limpio = valor.replace(/[^0-9kK]/g, '').toUpperCase();
  if (limpio.length === 0) return '';
  if (limpio.length === 1) return limpio;

  const cuerpo = limpio.slice(0, -1);
  const dv = limpio.slice(-1);

  let cuerpoFormateado = '';
  let contador = 0;
  for (let i = cuerpo.length - 1; i >= 0; i--) {
    cuerpoFormateado = cuerpo[i] + cuerpoFormateado;
    contador++;
    if (contador === 3 && i !== 0) {
      cuerpoFormateado = '.' + cuerpoFormateado;
      contador = 0;
    }
  }

  return `${cuerpoFormateado}-${dv}`;
};

export default function IdentificacionConductor({
  patente,
  nombreConductor,
  setNombreConductor,
  rutConductor,
  setRutConductor,
  fotoLicenciaPreview,
  setFotoLicenciaPreview,
  setFotoLicencia,
  vencimientoLicencia,
  setVencimientoLicencia,
  ubicacionGPS,
  setUbicacionGPS,
  vehiculo,
  calcularEstadoVencimiento,
  onContinuar,
  onVolverMenu
}: IdentificacionConductorProps) {
  const [error, setError] = useState<string | null>(null);
  const [obteniendoGPS, setObteniendoGPS] = useState(false);
  const [mostrarDocsVehiculo, setMostrarDocsVehiculo] = useState(true);

  const manejarCambioRut = (e: React.ChangeEvent<HTMLInputElement>) => {
    const formateado = formatearRutChileno(e.target.value);
    setRutConductor(formateado);
    if (error) setError(null);
  };

  const capturarLicencia = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setFotoLicencia(file);
      if (error) setError(null);

      const reader = new FileReader();
      reader.onload = (event) => {
        const result = event.target?.result as string;
        if (!result) return;

        const img = new Image();
        img.onload = () => {
          const MAX_DIM = 1024;
          let w = img.width;
          let h = img.height;

          if (w > MAX_DIM || h > MAX_DIM) {
            if (w > h) {
              h = Math.round((h * MAX_DIM) / w);
              w = MAX_DIM;
            } else {
              w = Math.round((w * MAX_DIM) / h);
              h = MAX_DIM;
            }
          }

          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0, w, h);
            setFotoLicenciaPreview(canvas.toDataURL('image/jpeg', 0.7));
          } else {
            setFotoLicenciaPreview(result);
          }
        };
        img.onerror = () => setFotoLicenciaPreview(result);
        img.src = result;
      };
      reader.readAsDataURL(file);
    }
  };

  const capturarUbicacion = () => {
    if (!navigator.geolocation) {
      setError('Tu dispositivo o navegador no soporta geolocalización GPS.');
      return;
    }

    setObteniendoGPS(true);
    setError(null);

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        const precision = Math.round(pos.coords.accuracy);

        setUbicacionGPS({
          latitud: lat,
          longitud: lng,
          precisionMetros: precision,
          enlaceMapa: `https://www.google.com/maps?q=${lat},${lng}`
        });
        setObteniendoGPS(false);
      },
      (err) => {
        setObteniendoGPS(false);
        if (err.code === err.PERMISSION_DENIED) {
          setError('Permiso de GPS denegado. Concede permiso de ubicación en tu navegador para continuar.');
        } else {
          setError('No fue posible obtener señal GPS. Intenta nuevamente.');
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 12000,
        maximumAge: 0
      }
    );
  };

  const validarFormulario = (e: React.FormEvent) => {
    e.preventDefault();

    if (!nombreConductor.trim()) {
      setError('Falta ingresar el Nombre Completo del conductor.');
      return;
    }

    const rutLimpio = rutConductor.replace(/[^0-9kK]/g, '');
    if (rutLimpio.length < 8) {
      setError('El RUT ingresado no es válido (ej: 12.345.678-9).');
      return;
    }

    if (!fotoLicenciaPreview) {
      setError('Falta subir la foto de la Licencia Municipal de Conducir.');
      return;
    }

    if (!vencimientoLicencia) {
      setError('Falta ingresar la fecha de vencimiento de la Licencia Municipal.');
      return;
    }

    if (!ubicacionGPS) {
      setError('Es obligatorio capturar tu ubicación GPS actual antes de continuar.');
      return;
    }

    setError(null);
    onContinuar();
  };

  const descargarArchivo = async (url: string, nombreVisible: string) => {
    if (!url) {
      alert("El enlace del documento no está disponible.");
      return;
    }

    const esDispositivoMovil = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

    if (esDispositivoMovil) {
      window.open(url, '_blank', 'noopener,noreferrer');
      return;
    }

    const nombreLimpio = `${nombreVisible.replace(/\s+/g, '_')}_${patente.toUpperCase()}.pdf`;

    try {
      const respuesta = await fetch(url);
      if (!respuesta.ok) throw new Error("Fallo en la red");

      const blob = await respuesta.blob();
      const urlBlob = window.URL.createObjectURL(blob);
      const enlace = document.createElement('a');
      enlace.style.display = 'none';
      enlace.href = urlBlob;
      enlace.download = nombreLimpio;
      document.body.appendChild(enlace);
      enlace.click();

      setTimeout(() => {
        document.body.removeChild(enlace);
        window.URL.revokeObjectURL(urlBlob);
      }, 200);
    } catch {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  };

  const docsVehiculo = [
    { nombre: 'Permiso de Circulación', url: vehiculo?.urlCirculacion, fecha: vehiculo?.vencimientoCirculacion },
    { nombre: 'Revisión Técnica', url: vehiculo?.urlRevision, fecha: vehiculo?.vencimientoRevision },
    { nombre: 'Seguro Obligatorio (SOAP)', url: vehiculo?.urlSoap, fecha: vehiculo?.vencimientoSoap },
    { nombre: 'Certificado de Mantención Vigente', url: vehiculo?.urlCertificado, fecha: vehiculo?.vencimientoCertificado },
    { nombre: 'Certificado de Torque Vigente', url: vehiculo?.urlCertificadoTorque || vehiculo?.urlTorque, fecha: vehiculo?.vencimientoTorque },
    { nombre: 'Programa / Pauta de Mantención', url: vehiculo?.urlPauta, fecha: vehiculo?.vencimientoPauta || null }
  ];

  return (
    <div className="glass-card rounded-3xl max-w-md w-full overflow-hidden animate-fade-in relative z-10">
      <div className="h-1.5 w-full bg-gradient-to-r from-emerald-500 via-green-400 to-teal-500" />

      <div className="p-6 md:p-8">
        {onVolverMenu && (
          <div className="flex justify-end mb-2">
            <button
              type="button"
              onClick={onVolverMenu}
              className="text-xs font-bold uppercase tracking-wider text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition-colors"
            >
              ← Volver al menú
            </button>
          </div>
        )}

        <div className="text-center mb-6 space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-emerald-100 border border-emerald-200 text-emerald-700 dark:bg-emerald-500/15 dark:border-emerald-400/30 dark:text-emerald-400 flex items-center justify-center mx-auto mb-2">
            <IconoVolante className="w-6 h-6" />
          </div>
          <span className="inline-block bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-400/30 text-[10px] font-bold uppercase tracking-widest px-3 py-1 rounded-full">
            Control de Flota
          </span>
          <h1 className="font-display text-3xl font-bold uppercase text-slate-900 dark:text-white leading-none">
            Identificación
          </h1>
          <div className="flex justify-center pt-1">
            <div className="plate-badge px-3.5 py-1 rounded-xl flex items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400">Patente</span>
              <span className="font-plate text-xs font-extrabold text-slate-900 dark:text-white">{patente.toUpperCase()}</span>
            </div>
          </div>
        </div>

        <div className="mb-5 bg-slate-50 border border-slate-200/90 dark:bg-slate-950/65 dark:border-white/10 rounded-2xl p-4">
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-2">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-emerald-600 dark:text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider">
                Documentos del Vehículo
              </span>
            </div>
            <button
              type="button"
              onClick={() => setMostrarDocsVehiculo(!mostrarDocsVehiculo)}
              className="text-xs font-bold text-emerald-600 hover:text-emerald-700 dark:text-emerald-400 dark:hover:text-emerald-300"
            >
              {mostrarDocsVehiculo ? 'Ocultar' : 'Ver'}
            </button>
          </div>

          {mostrarDocsVehiculo && (
            <div className="space-y-2 mt-3 pt-3 border-t border-slate-200 dark:border-white/10">
              {docsVehiculo.map((docItem, idx) => {
                const tieneArchivo = Boolean(docItem.url);
                const estado = calcularEstadoVencimiento && docItem.fecha ? calcularEstadoVencimiento(docItem.fecha) : null;

                return (
                  <div key={idx} className="flex justify-between items-center bg-white border border-slate-200/80 dark:bg-slate-900/90 dark:border-white/[0.07] p-2.5 rounded-xl gap-2 shadow-xs">
                    <div className="flex flex-col min-w-0">
                      <span className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">{docItem.nombre}</span>
                      {estado ? (
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full mt-1 border w-fit ${estado.clase}`}>
                          {estado.texto}
                        </span>
                      ) : docItem.fecha ? (
                        <span className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">Vence: {docItem.fecha}</span>
                      ) : tieneArchivo ? (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full mt-1 border w-fit bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-400/30">
                          Disponible
                        </span>
                      ) : (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full mt-1 border w-fit bg-slate-100 text-slate-500 border-slate-300 dark:bg-white/[0.04] dark:text-slate-500 dark:border-white/10">
                          No disponible
                        </span>
                      )}
                    </div>

                    {tieneArchivo ? (
                      <button
                        type="button"
                        onClick={() => descargarArchivo(docItem.url, docItem.nombre)}
                        className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white dark:bg-emerald-500/20 dark:hover:bg-emerald-500/30 dark:text-emerald-300 border border-emerald-600 dark:border-emerald-400/30 font-bold rounded-lg text-xs transition-colors flex items-center gap-1 shrink-0"
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                        </svg>
                        Descargar
                      </button>
                    ) : (
                      <span className="text-[10px] font-bold text-slate-500 bg-slate-100 border border-slate-200 dark:bg-white/[0.04] dark:border-white/[0.06] px-2.5 py-1 rounded-lg shrink-0">
                        No adjunto
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {error && (
          <div className="mb-4 p-3.5 bg-rose-50 border border-rose-300 text-rose-700 dark:bg-rose-500/15 dark:border-rose-500/35 dark:text-rose-200 text-xs font-semibold rounded-2xl text-center leading-relaxed">
            {error}
          </div>
        )}

        <form onSubmit={validarFormulario} className="space-y-4">
          <div>
            <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-widest mb-1.5 ml-1">
              Nombre Completo
            </label>
            <input
              type="text"
              value={nombreConductor}
              onChange={(e) => { setNombreConductor(e.target.value); if (error) setError(null); }}
              placeholder="Ej: Juan Pérez"
              className="w-full p-3.5 bg-white border border-slate-300 text-slate-900 placeholder-slate-400 focus:border-emerald-500 dark:bg-slate-950/75 dark:border-slate-700/80 dark:text-slate-100 dark:placeholder-slate-500 dark:focus:border-emerald-400 dark:focus:bg-slate-950 rounded-2xl font-semibold text-sm focus:outline-none transition-all"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-widest mb-1.5 ml-1">
              RUT
            </label>
            <input
              type="text"
              value={rutConductor}
              onChange={manejarCambioRut}
              placeholder="Ej: 12.345.678-9"
              maxLength={12}
              className="w-full p-3.5 bg-white border border-slate-300 text-slate-900 placeholder-slate-400 focus:border-emerald-500 dark:bg-slate-950/75 dark:border-slate-700/80 dark:text-slate-100 dark:placeholder-slate-500 dark:focus:border-emerald-400 dark:focus:bg-slate-950 rounded-2xl font-bold text-sm focus:outline-none transition-all font-mono"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-widest mb-1.5 ml-1">
              Licencia Municipal Vigente *
            </label>
            <label className="block w-full cursor-pointer">
              <input type="file" accept="image/*" capture="environment" onChange={capturarLicencia} className="hidden" />
              <div className="border-2 border-dashed border-slate-300 hover:border-emerald-500 bg-slate-50 hover:bg-emerald-50/40 dark:border-slate-700 dark:hover:border-emerald-400/60 dark:bg-slate-950/60 dark:hover:bg-slate-950/90 rounded-2xl p-4 text-center transition-all">
                {fotoLicenciaPreview ? (
                  <div className="flex flex-col items-center">
                    <img src={fotoLicenciaPreview} className="mx-auto h-20 rounded-lg shadow-md mb-1.5 object-cover border border-slate-200 dark:border-white/10" alt="Licencia Municipal" />
                    <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">Presiona para cambiar foto</span>
                  </div>
                ) : (
                  <span className="text-sm font-bold flex items-center justify-center gap-2 text-emerald-600 dark:text-emerald-400">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                    </svg>
                    Foto Licencia Municipal
                  </span>
                )}
              </div>
            </label>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-widest mb-1.5 ml-1">
              Fecha Vencimiento / Control Licencia *
            </label>
            <input
              type="date"
              value={vencimientoLicencia}
              onChange={(e) => { setVencimientoLicencia(e.target.value); if (error) setError(null); }}
              className="w-full p-3.5 bg-white border border-slate-300 text-slate-900 focus:border-emerald-500 dark:bg-slate-950/75 dark:border-slate-700/80 dark:text-slate-100 dark:focus:border-emerald-400 dark:focus:bg-slate-950 rounded-2xl font-semibold text-sm focus:outline-none transition-all"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-widest mb-1.5 ml-1">
              Ubicación de Salida
            </label>
            <button
              type="button"
              onClick={capturarUbicacion}
              disabled={obteniendoGPS}
              className={`w-full p-3.5 rounded-2xl font-bold text-xs flex items-center justify-center gap-2 transition-all border ${
                ubicacionGPS
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-400/35'
                  : 'bg-white text-slate-700 border-slate-300 hover:border-emerald-500 hover:text-emerald-700 dark:bg-slate-950/75 dark:text-slate-200 dark:border-slate-700 dark:hover:border-emerald-400/50 dark:hover:text-emerald-300'
              }`}
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-emerald-600 dark:text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
              {obteniendoGPS ? (
                <span>Obteniendo señal GPS...</span>
              ) : ubicacionGPS ? (
                <span>Ubicación Guardada (±{ubicacionGPS.precisionMetros}m)</span>
              ) : (
                <span>Capturar Ubicación Actual</span>
              )}
            </button>
          </div>

          <button
            type="submit"
            className="w-full bg-gradient-to-r from-emerald-600 to-green-600 hover:from-emerald-500 hover:to-green-500 text-white font-bold uppercase tracking-widest text-xs sm:text-sm py-4 rounded-2xl shadow-lg shadow-emerald-600/25 transition-all mt-4 active:scale-[0.98]"
          >
            Continuar
          </button>
        </form>
      </div>
    </div>
  );
}