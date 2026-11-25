import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { collection, query, deleteDoc, doc, where, addDoc, serverTimestamp, onSnapshot, getDocs } from 'firebase/firestore';
import { signOut } from 'firebase/auth';
import { db, auth } from '../lib/firebase';
import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';
import { LOGO_BASE64 } from '../constants';

export default function DashboardGenerador() {
  const navigate = useNavigate();
  const [patente, setPatente] = useState('');
  const [tipoVehiculo, setTipoVehiculo] = useState('Camioneta');
  const [procesando, setProcesando] = useState(false);

  const [misQRs, setMisQRs] = useState<any[]>([]);
  const [vehiculos, setVehiculos] = useState<any[]>([]);
  const [perfil, setPerfil] = useState<any>(null);

  const urlVehiculo = `https://gestion-flota-web.vercel.app/v/${patente.toUpperCase()}`;

  useEffect(() => {
    const user = auth.currentUser;
    if (!user) return;

    const unsubscribePerfil = onSnapshot(doc(db, 'usuarios', user.uid), (docSnap) => {
      if (docSnap.exists()) {
        setPerfil({ id: user.uid, ...docSnap.data() });
      }
    });

    const q = query(collection(db, 'qrs_guardados'), where('creadoPor', '==', user.uid));
    const unsubscribeQRs = onSnapshot(q, (snap) => {
      const qrs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      qrs.sort((a: any, b: any) => {
        const timeA = a.fechaRegistro?.toMillis ? a.fechaRegistro.toMillis() : 0;
        const timeB = b.fechaRegistro?.toMillis ? b.fechaRegistro.toMillis() : 0;
        return timeB - timeA;
      });
      setMisQRs(qrs);
    });

    const qVehiculos = query(collection(db, 'vehiculos'), where('ownerId', '==', user.uid));
    const unsubscribeVehiculos = onSnapshot(qVehiculos, (snap) => {
      const lista = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      lista.sort((a: any, b: any) => (a.patente || '').localeCompare(b.patente || ''));
      setVehiculos(lista);
    });

    return () => {
      unsubscribePerfil();
      unsubscribeQRs();
      unsubscribeVehiculos();
    };
  }, []);

  const manejarCerrarSesion = async () => {
    await signOut(auth);
    navigate('/login');
  };

  const limitePermitido = perfil?.limiteQR || 1;
  const limiteAlcanzado = misQRs.length >= limitePermitido;

  const guardarYDescargar = async () => {
    if (!patente) {
      alert("Por favor ingresa una patente o identificador.");
      return;
    }

    if (limiteAlcanzado) {
      alert(`Has alcanzado tu límite de ${limitePermitido} QRs de tu plan actual. Borra un código antiguo o contacta a administración.`);
      return;
    }

    setProcesando(true);

    try {
      const user = auth.currentUser;
      if (!user) throw new Error("No hay sesión activa");

      const patenteMayuscula = patente.toUpperCase();

      const qQR = query(collection(db, 'qrs_guardados'), where('patente', '==', patenteMayuscula));
      const qrSnapshot = await getDocs(qQR);

      if (!qrSnapshot.empty) {
        alert("Esta patente ya tiene un QR generado en el sistema.");
        setProcesando(false);
        return;
      }

      await addDoc(collection(db, 'qrs_guardados'), {
        patente: patenteMayuscula,
        tipo: tipoVehiculo,
        url: urlVehiculo,
        creadoPor: user.uid,
        creadoPorNombre: perfil?.razonSocial || perfil?.email || 'Empresa',
        creadoPorDetalles: `Tel: ${perfil?.telefono || 'N/A'} - Dir: ${perfil?.direccion || 'N/A'}`,
        fechaRegistro: serverTimestamp()
      });

      const qVehiculo = query(collection(db, 'vehiculos'), where('patente', '==', patenteMayuscula));
      const vehiculoSnapshot = await getDocs(qVehiculo);

      if (vehiculoSnapshot.empty) {
        await addDoc(collection(db, 'vehiculos'), {
          patente: patenteMayuscula,
          tipo: tipoVehiculo,
          marca: '',
          modelo: '',
          anio: '',
          ownerId: user.uid,
          empresa: perfil?.razonSocial || '',
          identificador: patenteMayuscula,
          vencimientoRevision: '',
          vencimientoCirculacion: '',
          vencimientoCertificado: '',
          fechaRegistro: serverTimestamp()
        });
      }

      const elemento = document.getElementById('tarjeta-pdf-generador');
      if (elemento) {
        await toPng(elemento, { cacheBust: true });
        const imgData = await toPng(elemento, { quality: 1, pixelRatio: 3, backgroundColor: '#ffffff', cacheBust: true });
        const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: [100, 150] });
        pdf.addImage(imgData, 'PNG', 0, 0, 100, 150);

        const nombreArchivo = `QR_${patenteMayuscula}.pdf`;
        const esCelular = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
        const pdfBlob = pdf.output('blob');
        const file = new File([pdfBlob], nombreArchivo, { type: 'application/pdf' });

        if (esCelular && typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
          try { await navigator.share({ files: [file] }); } catch { pdf.save(nombreArchivo); }
        } else {
          pdf.save(nombreArchivo);
        }
      }

      setPatente('');
    } catch (error) {
      console.error(error);
      alert("Error al generar el PDF.");
    } finally {
      setProcesando(false);
    }
  };

  const eliminarQR = async (id: string) => {
    const confirmar = window.confirm("¿Seguro que deseas eliminar este QR? Esto liberará 1 espacio en tu plan inmediatamente.");
    if (confirmar) {
      try {
        await deleteDoc(doc(db, 'qrs_guardados', id));
      } catch (error) {
        console.error(error);
      }
    }
  };

  const descargarPDFExistente = async (patenteGuardada: string, tipoGuardado: string) => {
    setPatente(patenteGuardada);
    setTipoVehiculo(tipoGuardado);
    setTimeout(async () => {
      const elemento = document.getElementById('tarjeta-pdf-generador');
      if (elemento) {
        try {
          await toPng(elemento, { cacheBust: true });
          const imgData = await toPng(elemento, { quality: 1, pixelRatio: 3, backgroundColor: '#ffffff', cacheBust: true });
          const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: [100, 150] });
          pdf.addImage(imgData, 'PNG', 0, 0, 100, 150);
          pdf.save(`QR_${patenteGuardada}.pdf`);
        } catch (error) {
          console.error(error);
        }
      }
      setPatente('');
    }, 500);
  };

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 dark:bg-slate-950 dark:text-slate-100 p-4 md:p-8 z-10 relative overflow-hidden transition-colors">

      {/* Plantilla blanca fuera de pantalla para exportacion limpia de PDF */}
      <div style={{ position: 'fixed', left: '-9999px', top: 0, pointerEvents: 'none' }}>
        <div id="tarjeta-pdf-generador" className="bg-white p-8 flex flex-col items-center justify-center" style={{ width: '400px', height: '600px', backgroundColor: '#ffffff' }}>
          <img src={LOGO_BASE64} alt="Logo Empresa" style={{ height: '90px', objectFit: 'contain', marginBottom: '30px' }} />
          <h2 className="text-5xl font-black text-slate-800 mb-2 tracking-widest">{patente.toUpperCase()}</h2>
          <p className="text-lg text-slate-500 font-bold uppercase mb-10">{tipoVehiculo}</p>
          <div className="bg-white p-4 rounded-3xl border-8 border-slate-800 mb-8 shadow-xl">
            <QRCodeSVG value={`https://gestion-flota-web.vercel.app/v/${patente.toUpperCase()}`} size={220} level="H" />
          </div>
          <p className="text-slate-500 font-bold text-center">Escanee para iniciar el checklist.</p>
        </div>
      </div>

      <div className="max-w-6xl mx-auto space-y-6">
        <header className="bg-white border-slate-200 dark:bg-slate-900/90 border dark:border-white/10 rounded-3xl p-5 sm:p-6 shadow-sm dark:shadow-2xl relative overflow-hidden">
          <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-emerald-500 via-green-400 to-teal-500" />
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
            <div>
              <span className="inline-block text-[10px] font-bold uppercase tracking-widest text-emerald-700 bg-emerald-50 border-emerald-200 dark:text-emerald-300 dark:bg-emerald-500/15 border dark:border-emerald-400/30 px-3 py-1 rounded-full">
                Portal Empresa Cliente
              </span>
              <h1 className="font-display text-3xl sm:text-4xl font-bold uppercase text-slate-900 dark:text-white mt-2 leading-none">
                Gestión de Flota Asignada
              </h1>
              <p className="text-slate-500 dark:text-slate-400 text-xs sm:text-sm font-medium mt-1">
                {perfil?.razonSocial || perfil?.email}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
              <div className="bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-200 px-4 py-2.5 rounded-xl font-bold border dark:border-emerald-400/30 text-xs sm:text-sm">
                QRs en uso: <span className="font-mono text-slate-900 dark:text-white">{misQRs.length} / {limitePermitido}</span>
              </div>
              <button
                onClick={manejarCerrarSesion}
                className="bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-700 dark:bg-white/[0.06] dark:hover:bg-white/[0.12] border dark:border-white/10 dark:text-slate-200 font-bold py-2.5 px-6 rounded-xl transition-all text-xs sm:text-sm"
              >
                Salir
              </button>
            </div>
          </div>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-1">
            <div className="bg-white border-slate-200 dark:bg-slate-900/90 p-6 sm:p-8 rounded-3xl shadow-sm dark:shadow-xl border dark:border-white/10 h-fit">
              <h2 className="font-display text-2xl font-bold uppercase text-slate-900 dark:text-white mb-6">Nuevo Código QR</h2>

              <div className="mb-6">
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-widest mb-2 ml-1">
                  Patente / ID
                </label>
                <input
                  type="text"
                  disabled={limiteAlcanzado}
                  value={patente}
                  onChange={(e) => setPatente(e.target.value.toUpperCase())}
                  className="w-full p-4 bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400 focus:border-emerald-500 dark:bg-slate-950/80 border dark:border-slate-700 rounded-2xl font-plate font-extrabold text-lg text-center dark:text-white dark:placeholder-slate-500 dark:focus:border-emerald-400 focus:outline-none transition-all disabled:opacity-50"
                  placeholder="EJ: ABCD12"
                />
              </div>

              <div className="mb-6">
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-widest mb-3 text-left ml-1">
                  Tipo de Vehículo
                </label>
                <div className="flex flex-col gap-2">
                  {['Tracto camión', 'Semirremolque', 'Camioneta'].map((tipo) => (
                    <button
                      key={tipo}
                      type="button"
                      disabled={limiteAlcanzado}
                      onClick={() => setTipoVehiculo(tipo)}
                      className={`w-full py-3 rounded-xl text-xs font-bold transition-all border disabled:opacity-50 ${
                        tipoVehiculo === tipo
                          ? 'bg-emerald-600 text-white border-emerald-600 dark:bg-emerald-500 dark:text-slate-950 dark:border-emerald-400 shadow-lg shadow-emerald-600/20'
                          : 'bg-slate-50 text-slate-700 border-slate-300 hover:border-emerald-500 dark:bg-slate-950/70 dark:text-slate-300 dark:border-slate-700 dark:hover:border-emerald-400/50'
                      }`}
                    >
                      {tipo}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={guardarYDescargar}
                disabled={procesando || limiteAlcanzado}
                className={`w-full font-bold uppercase tracking-wider text-xs sm:text-sm py-4 rounded-xl transition-all shadow-lg ${
                  limiteAlcanzado
                    ? 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 border dark:border-rose-400/30 cursor-not-allowed shadow-none'
                    : procesando
                    ? 'bg-slate-200 text-slate-500 dark:bg-slate-800 dark:text-slate-500 cursor-not-allowed shadow-none'
                    : 'bg-gradient-to-r from-emerald-600 to-green-600 hover:from-emerald-500 hover:to-green-500 text-white shadow-emerald-600/25 active:scale-[0.98]'
                }`}
              >
                {limiteAlcanzado ? 'Límite de Plan Alcanzado' : procesando ? 'Generando...' : 'Crear y Descargar'}
              </button>
            </div>
          </div>

          <div className="lg:col-span-2 space-y-6">
            <div className="bg-white border-slate-200 dark:bg-slate-900/90 rounded-3xl shadow-sm dark:shadow-xl overflow-hidden border dark:border-white/10">
              <div className="p-5 sm:p-6 bg-slate-50 border-slate-200 dark:bg-slate-950/70 border-b dark:border-white/10">
                <h2 className="font-display text-2xl font-bold uppercase text-slate-900 dark:text-white">Mis Códigos QR Activos</h2>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                  Si borras un código, recuperarás espacio en tu plan automáticamente.
                </p>
              </div>

              <div className="p-5 sm:p-6">
                {misQRs.length === 0 ? (
                  <div className="text-center py-12 border border-dashed border-slate-300 bg-slate-50 dark:border-slate-700 dark:bg-slate-950/50 rounded-2xl">
                    <p className="text-slate-500 dark:text-slate-400 text-xs sm:text-sm font-medium">Aún no has generado ningún código QR.</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {misQRs.map((qr) => (
                      <div
                        key={qr.id}
                        className="bg-slate-50 border-slate-200 hover:border-emerald-400 dark:bg-slate-950/75 p-5 rounded-2xl border dark:border-white/10 flex items-center justify-between dark:hover:border-emerald-400/40 transition-colors"
                      >
                        <div>
                          <h3 className="font-plate text-2xl font-extrabold text-slate-900 dark:text-white tracking-wider">{qr.patente}</h3>
                          <p className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 uppercase tracking-widest mt-1">{qr.tipo}</p>
                        </div>
                        <div className="flex flex-col gap-2">
                          <button
                            onClick={() => descargarPDFExistente(qr.patente, qr.tipo)}
                            className="text-[11px] font-bold bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 px-3.5 py-1.5 rounded-lg dark:hover:bg-emerald-500/25 transition-colors border dark:border-emerald-400/30"
                          >
                            Descargar PDF
                          </button>
                          <button
                            onClick={() => eliminarQR(qr.id)}
                            className="text-[11px] font-bold bg-rose-50 text-rose-700 hover:bg-rose-100 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 px-3.5 py-1.5 rounded-lg dark:hover:bg-rose-500/25 transition-colors border dark:border-rose-400/30"
                          >
                            Eliminar
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="bg-white border-slate-200 dark:bg-slate-900/90 rounded-3xl shadow-sm dark:shadow-xl overflow-hidden border dark:border-white/10">
              <div className="p-5 sm:p-6 bg-slate-50 border-slate-200 dark:bg-slate-950/70 border-b dark:border-white/10">
                <h2 className="font-display text-2xl font-bold uppercase text-slate-900 dark:text-white">
                  Mi Flota Exclusiva ({vehiculos.length})
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                  Vehículos registrados y monitoreados bajo tu cuenta.
                </p>
              </div>

              <div className="p-5 sm:p-6">
                {vehiculos.length === 0 ? (
                  <div className="text-center py-6 border border-dashed border-slate-300 bg-slate-50 dark:border-slate-700 dark:bg-slate-950/50 rounded-2xl">
                    <p className="text-slate-500 dark:text-slate-400 text-xs sm:text-sm font-medium">No hay vehículos asociados a esta cuenta.</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {vehiculos.map((vehiculo) => (
                      <div key={vehiculo.id} className="bg-slate-50 border-slate-200 dark:bg-slate-950/75 p-4 rounded-2xl border dark:border-white/10">
                        <div className="flex items-center justify-between">
                          <span className="font-plate text-xl font-extrabold text-slate-900 dark:text-white tracking-wider">
                            {vehiculo.patente || vehiculo.identificador}
                          </span>
                          <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border-emerald-200 dark:text-emerald-300 uppercase tracking-wider dark:bg-emerald-500/15 px-2.5 py-0.5 rounded-full border dark:border-emerald-400/30">
                            {vehiculo.tipo || 'Camioneta'}
                          </span>
                        </div>
                        <div className="mt-3 space-y-1 text-xs text-slate-500 dark:text-slate-400">
                          <div>
                            <span className="font-bold text-slate-700 dark:text-slate-300">Marca/Modelo:</span> {vehiculo.marca || '--'} {vehiculo.modelo || ''}
                          </div>
                          <div>
                            <span className="font-bold text-slate-700 dark:text-slate-300">Último Odómetro:</span>{' '}
                            <span className="font-mono text-slate-900 dark:text-white">
                              {vehiculo.kilometrajeActual ? `${vehiculo.kilometrajeActual} km` : 'Sin registro'}
                            </span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}