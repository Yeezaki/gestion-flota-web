import { useState, useEffect } from 'react';
import { IconoVolante } from '../common/RoleIcons';

type FormChecklistProps = {
  idPatente: string;
  nombreConductor: string;
  vehiculo: any;
  cargandoVehiculo: boolean;
  kilometraje: string;
  setKilometraje: (val: string) => void;
  kilometrajeAnterior: number;
  fotoPreview: string | null;
  onCapturarFotoTablero: (e: React.ChangeEvent<HTMLInputElement>) => void;
  preguntasDinamicas: Array<{ id: string; texto: string }>;
  respuestasChecklist: Record<string, string>;
  onCambioRespuesta: (id: string, valor: string) => void;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  tieneFirma: boolean;
  setTieneFirma: (val: boolean) => void;
  subiendo: boolean;
  onSubmit: (e: React.FormEvent<HTMLFormElement>) => void;
  forzarDescarga: (url: string, nombreArchivo: string) => void;
  calcularEstadoVencimiento: (fecha: string) => { texto: string; clase: string };
};

export default function FormChecklist({
  idPatente,
  nombreConductor,
  vehiculo,
  cargandoVehiculo,
  kilometraje,
  setKilometraje,
  kilometrajeAnterior,
  fotoPreview,
  onCapturarFotoTablero,
  preguntasDinamicas,
  respuestasChecklist,
  onCambioRespuesta,
  canvasRef,
  setTieneFirma,
  subiendo,
  onSubmit,
  forzarDescarga,
  calcularEstadoVencimiento
}: FormChecklistProps) {
  const [firmando, setFirmando] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.scale(dpr, dpr);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = '#0f172a';
      }
    }
  }, [canvasRef]);

  const obtenerCoordenadas = (
    e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>,
    canvas: HTMLCanvasElement
  ) => {
    const rect = canvas.getBoundingClientRect();
    if ('touches' in e && e.touches.length > 0) {
      return {
        x: e.touches[0].clientX - rect.left,
        y: e.touches[0].clientY - rect.top
      };
    }
    const mouseEvent = e as React.MouseEvent<HTMLCanvasElement>;
    return {
      x: mouseEvent.clientX - rect.left,
      y: mouseEvent.clientY - rect.top
    };
  };

  const iniciarFirma = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if ('touches' in e) e.preventDefault();
    setFirmando(true);
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { x, y } = obtenerCoordenadas(e, canvas);
    ctx.beginPath();
    ctx.moveTo(x, y);
  };

  const dibujarFirma = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if ('touches' in e) e.preventDefault();
    if (!firmando) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { x, y } = obtenerCoordenadas(e, canvas);
    ctx.lineTo(x, y);
    ctx.stroke();
    setTieneFirma(true);
  };

  const detenerFirma = () => setFirmando(false);

  const limpiarFirma = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setTieneFirma(false);
  };

  const renderDocInfo = (titulo: string, fecha: string, url: string, nombreArchivo: string) => {
    const estado = calcularEstadoVencimiento(fecha);
    const fechaFormateada = fecha ? fecha.split('-').reverse().join('-') : 'Sin fecha';

    return (
      <div className={`p-3 rounded-2xl border flex flex-col justify-between items-center ${estado.clase}`}>
        <div className="flex flex-col items-center w-full mb-2">
          <span className="text-[10px] uppercase font-bold tracking-wider opacity-85 mb-1">{titulo}</span>
          <span className="text-xs font-extrabold text-slate-900 dark:text-white">{fechaFormateada}</span>
          <span className="text-[10px] font-bold leading-tight mt-1 text-center">{estado.texto}</span>
        </div>
        {url && (
          <button
            type="button"
            onClick={() => forzarDescarga(url, nombreArchivo)}
            className="mt-auto w-full flex items-center justify-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white dark:bg-slate-950/90 dark:hover:bg-slate-900 dark:border dark:border-white/15 text-[11px] font-bold py-2 px-2 rounded-xl transition-all active:scale-95"
          >
            Descargar
          </button>
        )}
      </div>
    );
  };

  const renderPautaInfo = (url: string, nombreArchivo: string) => (
    <div className="p-3 rounded-2xl border border-emerald-300 bg-emerald-50 dark:border-emerald-400/30 dark:bg-emerald-500/10 flex flex-col justify-between items-center">
      <div className="flex flex-col items-center w-full mb-2">
        <span className="text-[10px] uppercase font-bold tracking-wider text-emerald-700 dark:text-emerald-300 mb-1">Pauta de Mantención</span>
        <span className="text-xs font-extrabold text-slate-900 dark:text-white">Manual / Preventivo</span>
        <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 leading-tight mt-1 text-center">
          {url ? 'Vigente y Disponible' : 'No disponible'}
        </span>
      </div>
      {url && (
        <button
          type="button"
          onClick={() => forzarDescarga(url, nombreArchivo)}
          className="mt-auto w-full flex items-center justify-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white dark:bg-emerald-500 dark:hover:bg-emerald-400 dark:text-slate-950 text-[11px] font-bold py-2 px-2 rounded-xl transition-all active:scale-95"
        >
          Descargar Pauta
        </button>
      )}
    </div>
  );

  return (
    <div className="w-full max-w-md mx-auto glass-card rounded-3xl overflow-hidden my-auto relative z-10 animate-fade-in">
      <div className="h-1.5 w-full bg-gradient-to-r from-emerald-500 via-green-400 to-teal-500" />

      <div className="bg-slate-50/90 dark:bg-slate-950/75 p-6 text-center border-b border-slate-200 dark:border-white/10">
        <div className="w-11 h-11 rounded-2xl bg-emerald-100 border border-emerald-200 text-emerald-700 dark:bg-emerald-500/15 dark:border-emerald-400/30 dark:text-emerald-400 flex items-center justify-center mx-auto mb-2.5">
          <IconoVolante className="w-6 h-6" />
        </div>
        <h1 className="font-display text-3xl font-bold uppercase text-slate-900 dark:text-white leading-none">Checklist Diario</h1>
        <div className="flex justify-center mt-2.5">
          <span className="plate-badge font-plate text-sm font-extrabold text-emerald-700 dark:text-emerald-300 px-3.5 py-1 rounded-xl">
            {idPatente}
          </span>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
          <span className="text-xs font-semibold text-slate-700 bg-white border border-slate-200 dark:text-slate-200 dark:bg-white/[0.06] dark:border-white/10 px-3 py-1 rounded-full">
            {nombreConductor}
          </span>
          {!cargandoVehiculo && vehiculo?.tipo && (
            <span className="text-emerald-700 bg-emerald-50 border border-emerald-200 dark:text-emerald-300 dark:bg-emerald-500/15 dark:border-emerald-400/30 text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full">
              {vehiculo.tipo}
            </span>
          )}
        </div>
      </div>

      <form onSubmit={onSubmit} className="p-5 sm:p-6 space-y-6">
        <div className="bg-slate-50 border border-slate-200 dark:bg-slate-950/60 dark:border-white/10 p-4 rounded-2xl">
          <h2 className="font-bold text-slate-700 dark:text-slate-300 text-[11px] uppercase tracking-widest mb-3">
            Estado de Documentación Vehicular
          </h2>
          {vehiculo ? (
            <div className="grid grid-cols-2 gap-2.5 text-center">
              {renderDocInfo('Rev. Técnica', vehiculo.vencimientoRevision, vehiculo.urlRevision, `Revision_${idPatente}.pdf`)}
              {renderDocInfo('Permiso Circ.', vehiculo.vencimientoCirculacion, vehiculo.urlCirculacion, `Circulacion_${idPatente}.pdf`)}
              {renderDocInfo('Certificado', vehiculo.vencimientoCertificado, vehiculo.urlCertificado, `Certificado_${idPatente}.pdf`)}
              {renderDocInfo('SOAP', vehiculo.vencimientoSoap, vehiculo.urlSoap, `SOAP_${idPatente}.pdf`)}
              <div className="col-span-2 mt-0.5">
                {renderPautaInfo(vehiculo.urlPauta, `PautaMantencion_${idPatente}.pdf`)}
              </div>
            </div>
          ) : (
            <p className="text-xs text-slate-500 dark:text-slate-400 italic text-center">Cargando documentos...</p>
          )}
        </div>

        <div className="space-y-4 bg-slate-50 border border-slate-200 dark:bg-slate-950/60 dark:border-white/10 p-4 rounded-2xl">
          <h2 className="font-display text-lg font-bold uppercase text-slate-900 dark:text-white border-b border-slate-200 dark:border-white/10 pb-2">
            Registro de Kilometraje
          </h2>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Escribir Kilometraje
              {kilometrajeAnterior > 0 && (
                <span className="text-emerald-600 dark:text-emerald-400 font-mono font-bold ml-2">
                  (Anterior: {kilometrajeAnterior.toLocaleString('es-CL')} km)
                </span>
              )}
            </label>
            <input
              type="number"
              inputMode="numeric"
              value={kilometraje}
              onChange={(e) => setKilometraje(e.target.value)}
              min={kilometrajeAnterior > 0 ? kilometrajeAnterior : 0}
              className="w-full p-3.5 bg-white border border-slate-300 text-slate-900 focus:border-emerald-500 dark:bg-slate-900 dark:border-slate-700 dark:text-white dark:focus:border-emerald-400 rounded-xl focus:outline-none font-mono font-bold"
            />
          </div>
          <div className="text-center text-slate-400 dark:text-slate-500 text-xs font-bold uppercase tracking-widest">O</div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Foto del Tablero
            </label>

            <input
              id="input-camara-tablero"
              type="file"
              accept="image/*"
              capture="environment"
              onChange={onCapturarFotoTablero}
              className="sr-only"
            />

            <input
              id="input-galeria-tablero"
              type="file"
              accept="image/*"
              onChange={onCapturarFotoTablero}
              className="sr-only"
            />

            <div className="border-2 border-dashed border-slate-300 bg-white dark:border-slate-700 dark:bg-slate-900/70 rounded-xl p-4 text-center transition-all">
              {fotoPreview ? (
                <div className="flex flex-col items-center space-y-3">
                  <img
                    src={fotoPreview}
                    className="mx-auto h-28 rounded-lg shadow-md object-cover border border-slate-200 dark:border-white/10"
                    alt="Vista previa tablero"
                  />
                  <div className="flex gap-2 w-full">
                    <label
                      htmlFor="input-camara-tablero"
                      className="flex-1 cursor-pointer py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:scale-[0.98] text-white text-xs font-bold text-center transition-all"
                    >
                      Repetir con Cámara
                    </label>
                    <label
                      htmlFor="input-galeria-tablero"
                      className="flex-1 cursor-pointer py-2.5 px-3 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200 text-xs font-bold text-center transition-all"
                    >
                      Elegir de Galería
                    </label>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <label
                    htmlFor="input-camara-tablero"
                    className="flex-1 cursor-pointer py-3 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:scale-[0.98] text-white text-xs font-bold flex items-center justify-center gap-2 shadow-sm transition-all"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                    </svg>
                    Tomar Foto
                  </label>

                  <label
                    htmlFor="input-galeria-tablero"
                    className="flex-1 cursor-pointer py-3 px-3 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 active:scale-[0.98] text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200 text-xs font-bold flex items-center justify-center gap-2 transition-all"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                    Galería
                  </label>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="pt-2 border-t border-slate-200 dark:border-white/10">
          <h2 className="font-display text-xl font-bold uppercase text-slate-900 dark:text-white mb-4">Inspección Visual</h2>
          {preguntasDinamicas.map((p) => (
            <div key={p.id} className="space-y-2.5 mb-4 bg-slate-50 border border-slate-200/80 dark:bg-slate-950/45 dark:border-white/[0.06] p-3.5 rounded-2xl">
              <p className="text-slate-800 dark:text-slate-100 font-medium text-sm leading-snug">{p.texto}</p>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => onCambioRespuesta(p.id, 'si')}
                  className={`flex-1 py-2.5 rounded-xl border font-bold text-xs uppercase tracking-wider transition-all ${
                    respuestasChecklist[p.id] === 'si'
                      ? 'border-emerald-600 bg-emerald-600 text-white dark:border-emerald-400 dark:bg-emerald-500 dark:text-slate-950 shadow-md shadow-emerald-500/20'
                      : 'border-slate-300 bg-white text-slate-600 hover:border-slate-400 dark:border-slate-700 dark:bg-slate-900/80 dark:text-slate-400 dark:hover:border-slate-500 dark:hover:text-slate-200'
                  }`}
                >
                  SI
                </button>
                <button
                  type="button"
                  onClick={() => onCambioRespuesta(p.id, 'no')}
                  className={`flex-1 py-2.5 rounded-xl border font-bold text-xs uppercase tracking-wider transition-all ${
                    respuestasChecklist[p.id] === 'no'
                      ? 'border-rose-600 bg-rose-600 text-white dark:border-rose-400 dark:bg-rose-500 dark:text-white shadow-md shadow-rose-500/20'
                      : 'border-slate-300 bg-white text-slate-600 hover:border-slate-400 dark:border-slate-700 dark:bg-slate-900/80 dark:text-slate-400 dark:hover:border-slate-500 dark:hover:text-slate-200'
                  }`}
                >
                  NO
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="pt-4 border-t border-slate-200 dark:border-white/10">
          <div className="flex justify-between items-center mb-2">
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">Firma del Conductor *</label>
            <button type="button" onClick={limpiarFirma} className="text-xs text-rose-600 dark:text-rose-400 font-bold hover:underline">
              Limpiar firma
            </button>
          </div>
          <div className="border-2 border-slate-300 dark:border-slate-600 rounded-2xl bg-white overflow-hidden shadow-inner touch-draw">
            <canvas
              ref={canvasRef}
              onMouseDown={iniciarFirma}
              onMouseMove={dibujarFirma}
              onMouseUp={detenerFirma}
              onMouseLeave={detenerFirma}
              onTouchStart={iniciarFirma}
              onTouchMove={dibujarFirma}
              onTouchEnd={detenerFirma}
              className="w-full h-[150px] block cursor-crosshair bg-white"
            />
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5 text-center">
            Firme dentro del recuadro usando su dedo o el mouse.
          </p>
        </div>

        <button
          type="submit"
          disabled={subiendo}
          className={`w-full font-bold text-xs sm:text-sm uppercase tracking-widest py-4 rounded-2xl shadow-lg transition-all mt-4 active:scale-[0.98] ${
            subiendo
              ? 'bg-slate-300 text-slate-500 dark:bg-slate-800 dark:text-slate-500 cursor-not-allowed shadow-none'
              : 'bg-gradient-to-r from-emerald-600 to-green-600 hover:from-emerald-500 hover:to-green-500 text-white shadow-emerald-600/25'
          }`}
        >
          {subiendo ? 'Enviando reporte...' : 'Finalizar Reporte'}
        </button>
      </form>
    </div>
  );
}