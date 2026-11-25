import { IconoCasco } from '../common/RoleIcons';

type VistaFiscalizadorProps = {
  idPatente: string;
  vehiculo: any;
  ultimoReporte: any;
  cargandoReporte: boolean;
  forzarDescarga: (url: string, nombreArchivo: string) => void;
  calcularEstadoVencimiento: (fecha: string) => { texto: string; clase: string };
  onVolverMenu: () => void;
};

export default function VistaFiscalizador({
  idPatente,
  vehiculo,
  ultimoReporte,
  cargandoReporte,
  forzarDescarga,
  calcularEstadoVencimiento,
  onVolverMenu
}: VistaFiscalizadorProps) {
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

  const formatearFechaRegistro = (timestamp: any) => {
    if (!timestamp) return 'Sin registro';
    try {
      const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
      return date.toLocaleString('es-CL', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch {
      return 'Sin registro';
    }
  };

  const vehiculoBloqueado = Boolean(
    ultimoReporte?.fallaCritica ||
    ultimoReporte?.bloqueoPorTestCognitivo ||
    ultimoReporte?.motivoBloqueo
  );

  const estadoLicencia = ultimoReporte?.vencimientoLicencia
    ? calcularEstadoVencimiento(ultimoReporte.vencimientoLicencia)
    : null;

  const fechaLicenciaFormateada = ultimoReporte?.vencimientoLicencia
    ? ultimoReporte.vencimientoLicencia.split('-').reverse().join('-')
    : 'No registrada';

  return (
    <div className="glass-card rounded-3xl overflow-hidden max-w-lg w-full animate-fade-in relative z-10">
      <div className="h-1.5 w-full bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500" />

      <div className="p-5 sm:p-6 space-y-5">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-white/10 pb-3">
          <span className="inline-flex items-center gap-1.5 bg-amber-100 text-amber-800 border border-amber-300 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-400/30 text-[10px] font-bold uppercase tracking-widest px-3 py-1 rounded-full">
            <IconoCasco className="w-3.5 h-3.5" />
            Modo Fiscalización
          </span>
          <button
            type="button"
            onClick={onVolverMenu}
            className="text-xs font-bold uppercase tracking-wider text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition-colors"
          >
            ← Volver al menú
          </button>
        </div>

        {/* Datos del Conductor y Patente */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-slate-200 dark:border-white/10 pb-4 gap-3">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400">Último Conductor Registrado</span>
            <h2 className="font-display text-2xl sm:text-3xl font-bold uppercase text-slate-900 dark:text-white mt-0.5 leading-none">
              {cargandoReporte ? 'Cargando...' : ultimoReporte?.conductorNombre || 'Sin registros'}
            </h2>
            <p className="text-xs font-mono text-slate-600 dark:text-slate-400 mt-1">
              {ultimoReporte?.conductorRut || 'Sin RUT'}
            </p>
            {ultimoReporte?.fecha && (
              <p className="text-[11px] text-slate-500 mt-1">
                Inspección: {formatearFechaRegistro(ultimoReporte.fecha)}
              </p>
            )}
          </div>
          <div className="text-left sm:text-right">
            <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400 block mb-1">Patente</span>
            <div className="plate-badge font-plate text-base font-extrabold text-amber-700 dark:text-amber-300 px-3.5 py-1 rounded-xl inline-block uppercase">
              {idPatente}
            </div>
            {(ultimoReporte?.kilometraje || vehiculo?.kilometrajeActual) && (
              <p className="text-xs font-mono font-semibold text-slate-600 dark:text-slate-400 mt-1.5">
                {Number(ultimoReporte?.kilometraje || vehiculo?.kilometrajeActual).toLocaleString('es-CL')} km
              </p>
            )}
          </div>
        </div>

        {/* Estado Operativo */}
        {!cargandoReporte && ultimoReporte && (
          vehiculoBloqueado ? (
            <div className="bg-rose-50 border border-rose-300 dark:bg-rose-500/15 dark:border-rose-400/35 rounded-2xl p-3.5 text-center space-y-1">
              <div className="text-xs font-bold uppercase text-rose-700 dark:text-rose-300 tracking-widest">Unidad con Bloqueo Activo</div>
              <p className="text-xs text-rose-700/90 dark:text-rose-200/85 font-medium">
                El último checklist o evaluación psicomotora registró una observación crítica.
              </p>
            </div>
          ) : (
            <div className="bg-emerald-50 border border-emerald-300 dark:bg-emerald-500/15 dark:border-emerald-400/35 rounded-2xl p-3.5 text-center space-y-1">
              <div className="text-xs font-bold uppercase text-emerald-700 dark:text-emerald-300 tracking-widest">Unidad Habilitada</div>
              <p className="text-xs text-emerald-700/90 dark:text-emerald-200/85">Checklist diario y evaluación PVT aprobados.</p>
            </div>
          )
        )}

        {/* Licencia de Conducir del Conductor */}
        <div className="space-y-2">
          <h3 className="text-[11px] font-bold uppercase tracking-widest text-slate-600 dark:text-slate-400">
            Licencia Municipal del Conductor
          </h3>
          {cargandoReporte ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 italic text-center py-4">Consultando licencia...</p>
          ) : ultimoReporte ? (
            <div className="bg-slate-50 border border-slate-200 dark:bg-slate-950/65 dark:border-white/10 rounded-2xl p-4 space-y-3">
              {ultimoReporte.licenciaUrl ? (
                <div className="flex flex-col items-center">
                  <a
                    href={ultimoReporte.licenciaUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block w-full overflow-hidden rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900"
                  >
                    <img
                      src={ultimoReporte.licenciaUrl}
                      alt="Licencia Municipal del Conductor"
                      className="w-full max-h-56 object-contain mx-auto"
                    />
                  </a>
                  <span className="text-[10px] text-slate-500 dark:text-slate-400 mt-1.5">
                    Toca la imagen para ampliar en pantalla completa
                  </span>
                </div>
              ) : (
                <div className="text-center py-4 text-xs font-semibold text-slate-500 bg-white dark:bg-slate-900/70 rounded-xl border border-dashed border-slate-300 dark:border-slate-700">
                  No se adjuntó fotografía de licencia en el último registro
                </div>
              )}

              <div className="flex items-center justify-between pt-2.5 border-t border-slate-200 dark:border-white/10">
                <div>
                  <span className="block text-[10px] font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400">
                    Fecha de Vencimiento
                  </span>
                  <span className="text-sm font-bold text-slate-900 dark:text-white">
                    {fechaLicenciaFormateada}
                  </span>
                </div>
                {estadoLicencia && (
                  <span className={`text-xs font-bold px-3 py-1 rounded-full border ${estadoLicencia.clase}`}>
                    {estadoLicencia.texto}
                  </span>
                )}
              </div>
            </div>
          ) : (
            <div className="bg-slate-50 border border-slate-200 dark:bg-slate-950/65 dark:border-white/10 rounded-2xl p-4 text-center text-xs text-slate-500 dark:text-slate-400 font-medium">
              Aún no existen registros de conductores para esta patente.
            </div>
          )}
        </div>

        {/* Documentación del Vehículo */}
        <div className="space-y-2">
          <h3 className="text-[11px] font-bold uppercase tracking-widest text-slate-600 dark:text-slate-400">
            Documentación del Vehículo
          </h3>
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
            <p className="text-xs text-slate-500 dark:text-slate-400 italic text-center">Cargando documentos del vehículo...</p>
          )}
        </div>
      </div>
    </div>
  );
}