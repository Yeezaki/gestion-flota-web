import { useState, useEffect } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { collection, query, orderBy, getDocs, deleteDoc, doc, addDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';
import { LOGO_BASE64 } from '../../constants';

type TabQRsProps = {
  busqueda: string;
  filtroTipoVehiculo: string;
};

export default function TabQRs({ busqueda, filtroTipoVehiculo }: TabQRsProps) {
  const [qrsGuardados, setQrsGuardados] = useState<any[]>([]);
  const [vehiculos, setVehiculos] = useState<any[]>([]);
  const [limitesQR, setLimitesQR] = useState<Record<string, number>>({});
  const [generandoPdf, setGenerandoPdf] = useState<string | null>(null);

  const cargarDatos = async () => {
    try {
      const qQR = query(collection(db, 'qrs_guardados'), orderBy('fechaRegistro', 'desc'));
      const snapQR = await getDocs(qQR);
      setQrsGuardados(snapQR.docs.map(doc => {
        const data = doc.data();
        if (data.tipo === 'Semi remolque') data.tipo = 'Semirremolque';
        return { id: doc.id, ...data };
      }));

      const snapVehiculos = await getDocs(collection(db, 'vehiculos'));
      setVehiculos(snapVehiculos.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    } catch (error) {
      console.error(error);
    }
  };

  useEffect(() => {
    cargarDatos();
  }, []);

  const depurarQRsHuerfanos = async () => {
    const vehiculosPatentes = new Set(vehiculos.map(v => v.patente));
    const qrsHuerfanos = qrsGuardados.filter(qr => !vehiculosPatentes.has(qr.patente));

    if (qrsHuerfanos.length === 0) {
      alert("No hay QRs huérfanos para depurar.");
      return;
    }

    try {
      for (const qr of qrsHuerfanos) {
        await deleteDoc(doc(db, 'qrs_guardados', qr.id));
      }
      setQrsGuardados(prev => prev.filter(qr => vehiculosPatentes.has(qr.patente)));
      alert(`Se depuraron ${qrsHuerfanos.length} QR(s) huérfano(s).`);
    } catch (error) {
      console.error(error);
      alert("Hubo un error al depurar QRs huérfanos.");
    }
  };

  const reconstruirQRsDesdeFlota = async () => {
    const existentes = new Set(qrsGuardados.map(qr => String(qr.patente || '').trim().toUpperCase()));
    const nuevos: any[] = [];

    try {
      for (const vehiculo of vehiculos) {
        const patente = String(vehiculo.patente || '').trim().toUpperCase();
        if (!patente || existentes.has(patente)) continue;

        const payload = {
          patente,
          tipo: vehiculo.tipo || 'Camioneta',
          marca: vehiculo.marca || '',
          modelo: vehiculo.modelo || '',
          anio: vehiculo.anio || '',
          url: 'https://gestion-flota-web.vercel.app/v/' + patente,
          creadoPor: 'admin',
          creadoPorNombre: 'Administrador General',
          fechaRegistro: serverTimestamp()
        };

        const docRef = await addDoc(collection(db, 'qrs_guardados'), payload);
        existentes.add(patente);
        nuevos.push({ id: docRef.id, ...payload });
      }

      if (nuevos.length > 0) {
        setQrsGuardados(prev => [...nuevos, ...prev]);
      }
      alert(`Se recuperaron ${nuevos.length} QR(s) de la flota.`);
    } catch (error) {
      console.error(error);
      alert('Hubo un error al reconstruir los QRs desde la flota.');
    }
  };

  const descargarPDF = async (patente: string) => {
    setGenerandoPdf(patente);
    const elemento = document.getElementById(`tarjeta-pdf-${patente}`);
    if (elemento) {
      try {
        await toPng(elemento, { cacheBust: true });
        const imgData = await toPng(elemento, {
          quality: 1,
          pixelRatio: 3,
          backgroundColor: '#ffffff',
          cacheBust: true
        });

        const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: [100, 150] });
        pdf.addImage(imgData, 'PNG', 0, 0, 100, 150);

        const nombreArchivo = `QR_${patente}.pdf`;
        const esCelular = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
        const pdfBlob = pdf.output('blob');
        const file = new File([pdfBlob], nombreArchivo, { type: 'application/pdf' });

        if (esCelular && typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
          try {
            await navigator.share({ files: [file] });
          } catch {
            pdf.save(nombreArchivo);
          }
        } else {
          pdf.save(nombreArchivo);
        }
      } catch (error) {
        console.error(error);
      }
    }
    setGenerandoPdf(null);
  };

  const qrsFiltrados = qrsGuardados.filter(q => {
    const coincidePatente = q.patente?.toLowerCase().includes(busqueda.toLowerCase());
    const tipoNorm = q.tipo === 'Semi remolque' ? 'Semirremolque' : q.tipo;
    const coincideTipo = filtroTipoVehiculo === 'todos' || tipoNorm === filtroTipoVehiculo;
    return coincidePatente && coincideTipo;
  });

  const qrsAgrupadosPorUsuario = qrsFiltrados.reduce((acc: any, qr: any) => {
    const grupo = qr.creadoPorNombre || 'Administrador General';
    if (!acc[grupo]) {
      acc[grupo] = { detalles: qr.creadoPorDetalles || 'Generado desde el Panel Admin', qrs: [] };
    }
    acc[grupo].qrs.push(qr);
    return acc;
  }, {});

  return (
    <div className="space-y-6 w-full max-w-full">
      <div className="flex flex-wrap items-center justify-end gap-2.5">
        <button
          onClick={depurarQRsHuerfanos}
          className="text-xs bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100 dark:bg-rose-500/15 dark:text-rose-300 font-bold px-3.5 py-2.5 rounded-xl border dark:border-rose-400/30 dark:hover:bg-rose-500/25 transition-colors"
        >
          Depurar QRs Huérfanos
        </button>
        <button
          onClick={reconstruirQRsDesdeFlota}
          className="text-xs bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100 dark:bg-emerald-500/15 dark:text-emerald-300 font-bold px-4 py-2.5 rounded-xl border dark:border-emerald-400/30 dark:hover:bg-emerald-500/25 transition-colors"
        >
          Reconstruir QRs de Flota
        </button>
      </div>

      {Object.keys(qrsAgrupadosPorUsuario).length === 0 ? (
        <div className="bg-white border-slate-200 dark:bg-slate-900/90 p-8 sm:p-12 rounded-3xl text-center border dark:border-white/10 shadow-xs">
          <p className="text-slate-500 dark:text-slate-400 text-sm sm:text-base">No se encontraron códigos QR guardados.</p>
        </div>
      ) : (
        Object.entries(qrsAgrupadosPorUsuario).map(([grupo, dataGrupo]: any) => {
          const limiteActual = limitesQR[grupo] || 6;
          return (
            <div key={grupo} className="bg-white border-slate-200 dark:bg-slate-900/90 p-5 sm:p-6 rounded-3xl shadow-sm dark:shadow-xl border dark:border-white/10 space-y-5">
              <div className="border-b border-slate-200 dark:border-white/10 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-2xl font-bold uppercase text-slate-900 dark:text-white">{grupo}</h2>
                  <p className="text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-400 mt-0.5">{dataGrupo.detalles}</p>
                </div>
                <div className="inline-block bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 border dark:border-emerald-400/30 text-[11px] font-bold uppercase tracking-wider px-3 py-1 rounded-full w-fit">
                  Total Creados: {dataGrupo.qrs.length}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">
                {dataGrupo.qrs.slice(0, limiteActual).map((qr: any) => {
                  const urlCorregida = qr.url?.replace(/http:\/\/(localhost|127\.0\.0\.1)(:\d+)?/g, 'https://gestion-flota-web.vercel.app') || '';
                  return (
                    <div key={qr.id} className="flex flex-col justify-between bg-slate-50 border-slate-200 hover:border-emerald-400 dark:bg-slate-950/75 p-4 rounded-2xl border dark:border-white/10 dark:hover:border-emerald-400/40 transition-all">
                      <div className="flex flex-col items-center">
                        <h3 className="font-plate text-xl font-extrabold text-slate-900 dark:text-white tracking-widest">{qr.patente}</h3>
                        <p className="text-[10px] text-emerald-700 dark:text-emerald-400 font-bold uppercase tracking-wider mb-3 mt-0.5">{qr.tipo || 'Control de Flota'}</p>
                        <div className="bg-white p-3 rounded-2xl border border-slate-200 dark:border-white/20 mb-4 shadow-sm flex items-center justify-center">
                          <QRCodeSVG value={urlCorregida} size={110} level="H" includeMargin={false} />
                        </div>
                      </div>

                      <div style={{ position: 'fixed', left: '-9999px', top: 0, pointerEvents: 'none' }}>
                        <div id={`tarjeta-pdf-${qr.patente}`} className="bg-white p-8 flex flex-col items-center justify-center" style={{ width: '400px', height: '600px', backgroundColor: 'white' }}>
                          <img src={LOGO_BASE64} alt="Logo Empresa" style={{ height: '90px', objectFit: 'contain', marginBottom: '30px' }} />
                          <h2 className="text-5xl font-black text-slate-800 mb-2 tracking-widest">{qr.patente}</h2>
                          <p className="text-lg text-slate-500 font-bold uppercase tracking-widest mb-10">{qr.tipo || 'Control de Flota'}</p>
                          <div className="bg-white p-4 rounded-3xl border-8 border-slate-800 mb-8 shadow-xl">
                            <QRCodeSVG value={urlCorregida} size={220} level="H" includeMargin={false} />
                          </div>
                          <p className="text-slate-500 font-bold text-center">Escanee este código para iniciar el checklist.</p>
                        </div>
                      </div>

                      <div className="flex gap-2 w-full pt-1">
                        <button
                          onClick={() => descargarPDF(qr.patente)}
                          disabled={generandoPdf === qr.patente}
                          className="flex-1 bg-gradient-to-r from-emerald-600 to-green-600 hover:from-emerald-500 hover:to-green-500 text-white font-bold py-2.5 rounded-xl transition-all text-xs text-center shadow-sm"
                        >
                          {generandoPdf === qr.patente ? 'Generando...' : 'Descargar'}
                        </button>
                        <a
                          href={urlCorregida}
                          target="_blank"
                          rel="noreferrer"
                          className="flex-1 text-center bg-white text-slate-700 hover:bg-slate-100 border-slate-300 dark:bg-white/[0.06] dark:text-slate-200 dark:hover:bg-white/[0.12] border dark:border-white/10 font-bold py-2.5 rounded-xl transition-colors text-xs flex items-center justify-center"
                        >
                          Probar
                        </a>
                      </div>
                    </div>
                  );
                })}
              </div>

              {dataGrupo.qrs.length > limiteActual && (
                <div className="pt-2 text-center">
                  <button
                    onClick={() => setLimitesQR(prev => ({ ...prev, [grupo]: limiteActual + 6 }))}
                    className="px-6 py-2.5 bg-slate-100 border-slate-300 text-slate-700 hover:bg-slate-200 dark:bg-white/[0.06] border dark:border-white/15 dark:text-slate-200 font-bold text-xs rounded-xl dark:hover:bg-white/[0.12] transition-colors"
                  >
                    Mostrar más ({dataGrupo.qrs.length - limiteActual} restantes)
                  </button>
                </div>
              )}
            </div>
          );
        })
      )}
    </div>
  );
}