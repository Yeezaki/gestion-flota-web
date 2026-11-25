import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { collection, query, orderBy, getDocs, deleteDoc, doc, where, updateDoc, addDoc, serverTimestamp } from 'firebase/firestore';
import { ref, deleteObject, uploadBytes, getDownloadURL } from 'firebase/storage';
import { db, auth, storage } from '../../lib/firebase';

type FormEditState = {
  patente: string;
  tipo: string;
  marca: string;
  modelo: string;
  anio: string;
  ownerId: string;
  kilometrajeActual: string;
  kilometrajeTaller: string;
  vencimientoRevision: string;
  vencimientoCirculacion: string;
  vencimientoCertificado: string;
  vencimientoSoap: string;
  urlRevision: string;
  urlCirculacion: string;
  urlCertificado: string;
  urlSoap: string;
  urlPauta: string;
  vencimientoTorque: string;
  urlCertificadoTorque: string;
  urlMapaRiesgos: string;
  urlMiper: string;
  urlPlanTransito: string;
  urlPlanEmergencia: string;
  urlProcedimientoConduccion: string;
  urlAlcoholDrogas: string;
};

type TabFlotaProps = {
  busqueda: string;
  filtroTipoVehiculo: string;
  readOnly?: boolean;
};

export default function TabFlota({ busqueda, filtroTipoVehiculo, readOnly = false }: TabFlotaProps) {
  const [vehiculos, setVehiculos] = useState<any[]>([]);
  const [usuariosRegistrados, setUsuariosRegistrados] = useState<any[]>([]);
  const [limiteVehiculos, setLimiteVehiculos] = useState(10);

  const [vehiculoEditando, setVehiculoEditando] = useState<any | null>(null);
  const [pestanaModal, setPestanaModal] = useState<'vehiculo' | 'faena'>('vehiculo');
  const [guardandoEdicion, setGuardandoEdicion] = useState(false);

  const [formEdit, setFormEdit] = useState<FormEditState>({
    patente: '', tipo: '', marca: '', modelo: '', anio: '', ownerId: '',
    kilometrajeActual: '', kilometrajeTaller: '',
    vencimientoRevision: '', vencimientoCirculacion: '', vencimientoCertificado: '', vencimientoSoap: '',
    urlRevision: '', urlCirculacion: '', urlCertificado: '', urlSoap: '', urlPauta: '',
    vencimientoTorque: '', urlCertificadoTorque: '', urlMapaRiesgos: '', urlMiper: '',
    urlPlanTransito: '', urlPlanEmergencia: '', urlProcedimientoConduccion: '', urlAlcoholDrogas: ''
  });

  const [pdfRevisionEdit, setPdfRevisionEdit] = useState<File | null>(null);
  const [pdfCirculacionEdit, setPdfCirculacionEdit] = useState<File | null>(null);
  const [pdfCertificadoEdit, setPdfCertificadoEdit] = useState<File | null>(null);
  const [pdfSoapEdit, setPdfSoapEdit] = useState<File | null>(null);
  const [pdfPautaEdit, setPdfPautaEdit] = useState<File | null>(null);

  const [pdfTorqueEdit, setPdfTorqueEdit] = useState<File | null>(null);
  const [pdfMapaRiesgosEdit, setPdfMapaRiesgosEdit] = useState<File | null>(null);
  const [pdfMiperEdit, setPdfMiperEdit] = useState<File | null>(null);
  const [pdfPlanTransitoEdit, setPdfPlanTransitoEdit] = useState<File | null>(null);
  const [pdfPlanEmergenciaEdit, setPdfPlanEmergenciaEdit] = useState<File | null>(null);
  const [pdfProcedimientoEdit, setPdfProcedimientoEdit] = useState<File | null>(null);
  const [pdfAlcoholDrogasEdit, setPdfAlcoholDrogasEdit] = useState<File | null>(null);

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

  const cargarDatos = async () => {
    try {
      const qVehiculos = query(collection(db, 'vehiculos'), orderBy('patente', 'asc'));
      const snapVehiculos = await getDocs(qVehiculos);
      setVehiculos(snapVehiculos.docs.map(doc => ({ id: doc.id, ...doc.data() })));

      const qUsuarios = query(collection(db, 'usuarios'), where('proyecto', '==', 'flota_app'));
      const snapUsuarios = await getDocs(qUsuarios);
      setUsuariosRegistrados(snapUsuarios.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    } catch (error) {
      console.error(error);
    }
  };

  useEffect(() => {
    cargarDatos();
  }, []);

  useEffect(() => {
    setLimiteVehiculos(10);
  }, [busqueda, filtroTipoVehiculo]);

  const eliminarVehiculo = async (id: string, patente: string) => {
    if (readOnly) return;
    const confirmar = window.confirm("¿Estás seguro de que deseas eliminar este vehículo del sistema?");
    if (!confirmar) return;

    try {
      await deleteDoc(doc(db, 'vehiculos', id));

      const qrsSnap = await getDocs(query(collection(db, 'qrs_guardados'), where('patente', '==', patente)));
      for (const qrDoc of qrsSnap.docs) {
        await deleteDoc(doc(db, 'qrs_guardados', qrDoc.id));
      }

      await logAccion('ELIMINAR_VEHICULO', `Se borró el vehículo de la base de datos: ${patente}`);
      setVehiculos(prev => prev.filter(v => v.id !== id));
      alert("Vehículo y QR eliminados correctamente.");
    } catch (error) {
      console.error(error);
    }
  };

  const editarVehiculoEnFormulario = (vehiculo: any) => {
    if (readOnly) return;
    setVehiculoEditando(vehiculo);
    setPestanaModal('vehiculo');

    setPdfRevisionEdit(null);
    setPdfCirculacionEdit(null);
    setPdfCertificadoEdit(null);
    setPdfSoapEdit(null);
    setPdfPautaEdit(null);

    setPdfTorqueEdit(null);
    setPdfMapaRiesgosEdit(null);
    setPdfMiperEdit(null);
    setPdfPlanTransitoEdit(null);
    setPdfPlanEmergenciaEdit(null);
    setPdfProcedimientoEdit(null);
    setPdfAlcoholDrogasEdit(null);

    setFormEdit({
      patente: vehiculo.patente,
      tipo: vehiculo.tipo || 'Camioneta',
      marca: vehiculo.marca || '',
      modelo: vehiculo.modelo || '',
      anio: vehiculo.anio || '',
      ownerId: vehiculo.ownerId || '',
      kilometrajeActual: vehiculo.kilometrajeActual || '',
      kilometrajeTaller: vehiculo.kilometrajeTaller || '',
      vencimientoRevision: vehiculo.vencimientoRevision || '',
      vencimientoCirculacion: vehiculo.vencimientoCirculacion || '',
      vencimientoCertificado: vehiculo.vencimientoCertificado || '',
      vencimientoSoap: vehiculo.vencimientoSoap || '',
      urlRevision: vehiculo.urlRevision || '',
      urlCirculacion: vehiculo.urlCirculacion || '',
      urlCertificado: vehiculo.urlCertificado || '',
      urlSoap: vehiculo.urlSoap || '',
      urlPauta: vehiculo.urlPauta || '',
      vencimientoTorque: vehiculo.vencimientoTorque || '',
      urlCertificadoTorque: vehiculo.urlCertificadoTorque || '',
      urlMapaRiesgos: vehiculo.urlMapaRiesgos || '',
      urlMiper: vehiculo.urlMiper || '',
      urlPlanTransito: vehiculo.urlPlanTransito || '',
      urlPlanEmergencia: vehiculo.urlPlanEmergencia || '',
      urlProcedimientoConduccion: vehiculo.urlProcedimientoConduccion || '',
      urlAlcoholDrogas: vehiculo.urlAlcoholDrogas || ''
    });
  };

  const eliminarDocumentoVehiculo = async (urlKey: keyof FormEditState, storageName: string, label: string) => {
    if (readOnly || !vehiculoEditando) return;

    const urlActual = formEdit[urlKey];
    if (!urlActual) {
      alert('No existe un documento asociado para eliminar.');
      return;
    }

    try {
      const storagePath = `documentos/${formEdit.patente.trim().toUpperCase()}/${storageName}.pdf`;
      const storageRef = ref(storage, storagePath);
      await deleteObject(storageRef).catch(() => undefined);

      const payload: Record<string, string> = { [urlKey]: '' };
      await updateDoc(doc(db, 'vehiculos', vehiculoEditando.id), payload);

      const nuevoFormEdit = { ...formEdit, [urlKey]: '' };
      setFormEdit(nuevoFormEdit);
      setVehiculoEditando({ ...vehiculoEditando, [urlKey]: '' });
      setVehiculos(prev => prev.map(v => v.id === vehiculoEditando.id ? { ...v, [urlKey]: '' } : v));

      alert(`${label} eliminado correctamente.`);
    } catch (error) {
      console.error(error);
      alert('Hubo un error al eliminar el documento.');
    }
  };

  const guardarEdicionVehiculo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly || !vehiculoEditando) return;

    setGuardandoEdicion(true);
    try {
      const patenteMayuscula = formEdit.patente.trim().toUpperCase();
      const updatePayload: any = { ...formEdit, patente: patenteMayuscula };

      const archivos = [
        { file: pdfRevisionEdit, tipo: 'revision', urlKey: 'urlRevision' },
        { file: pdfCirculacionEdit, tipo: 'circulacion', urlKey: 'urlCirculacion' },
        { file: pdfCertificadoEdit, tipo: 'certificado', urlKey: 'urlCertificado' },
        { file: pdfSoapEdit, tipo: 'soap', urlKey: 'urlSoap' },
        { file: pdfPautaEdit, tipo: 'pauta', urlKey: 'urlPauta' },
        { file: pdfTorqueEdit, tipo: 'torque', urlKey: 'urlCertificadoTorque' },
        { file: pdfMapaRiesgosEdit, tipo: 'mapa_riesgos', urlKey: 'urlMapaRiesgos' },
        { file: pdfMiperEdit, tipo: 'miper', urlKey: 'urlMiper' },
        { file: pdfPlanTransitoEdit, tipo: 'plan_transito', urlKey: 'urlPlanTransito' },
        { file: pdfPlanEmergenciaEdit, tipo: 'plan_emergencia', urlKey: 'urlPlanEmergencia' },
        { file: pdfProcedimientoEdit, tipo: 'procedimiento_conduccion', urlKey: 'urlProcedimientoConduccion' },
        { file: pdfAlcoholDrogasEdit, tipo: 'alcohol_drogas', urlKey: 'urlAlcoholDrogas' }
      ];

      for (const item of archivos) {
        if (!item.file) continue;
        const route = ref(storage, `documentos/${patenteMayuscula}/${item.tipo}.pdf`);
        await uploadBytes(route, item.file);
        const nuevaUrl = await getDownloadURL(route);
        updatePayload[item.urlKey] = nuevaUrl;
      }

      await updateDoc(doc(db, 'vehiculos', vehiculoEditando.id), updatePayload);
      setVehiculos(prev => prev.map(v => v.id === vehiculoEditando.id ? { ...v, ...updatePayload } : v));
      setVehiculoEditando(null);

      alert("Vehículo y documentos actualizados correctamente.");
    } catch (error) {
      console.error(error);
      alert("Error al actualizar");
    } finally {
      setGuardandoEdicion(false);
    }
  };

  const forzarDescarga = async (url: string, nombreArchivo: string) => {
    const esIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.userAgent.includes("Mac") && "ontouchend" in document);
    if (esIOS) {
      window.open(url, '_blank');
      return;
    }
    try {
      const response = await fetch(url);
      const blob = await response.blob();
      const urlBlob = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.style.display = 'none';
      a.href = urlBlob;
      a.download = nombreArchivo;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        document.body.removeChild(a);
        window.URL.revokeObjectURL(urlBlob);
      }, 100);
    } catch (error) {
      console.error("Error al descargar, abriendo en nueva pestaña:", error);
      window.open(url, '_blank');
    }
  };

  const calcularEstadoVencimiento = (fechaString: string) => {
    if (!fechaString) {
      return {
        texto: 'No registrado',
        clase: 'text-slate-600 bg-slate-100 border-slate-300 dark:text-slate-400 dark:bg-white/[0.04] dark:border-white/10'
      };
    }
    const [year, month, day] = fechaString.split('-').map(Number);
    const fechaVencimiento = new Date(year, month - 1, day);
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);

    const diferenciaTiempo = fechaVencimiento.getTime() - hoy.getTime();
    const diasRestantes = Math.round(diferenciaTiempo / (1000 * 3600 * 24));

    if (diasRestantes < 0) {
      return {
        texto: `Venció hace ${Math.abs(diasRestantes)}d`,
        clase: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 font-bold dark:border-rose-400/30'
      };
    }
    if (diasRestantes === 0) {
      return {
        texto: 'Vence hoy',
        clase: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 font-bold dark:border-rose-400/30'
      };
    }
    if (diasRestantes <= 15) {
      return {
        texto: `Vence en ${diasRestantes}d`,
        clase: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 font-bold dark:border-amber-400/30'
      };
    }
    return {
      texto: `Al día (${diasRestantes}d)`,
      clase: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 font-bold dark:border-emerald-400/30'
    };
  };

  const vehiculosFiltrados = vehiculos.filter(v => {
    const coincidePatente = v.patente?.toLowerCase().includes(busqueda.toLowerCase());
    const tipoNorm = v.tipo === 'Semi remolque' ? 'Semirremolque' : v.tipo;
    const coincideTipo = filtroTipoVehiculo === 'todos' || tipoNorm === filtroTipoVehiculo;
    return coincidePatente && coincideTipo;
  });

  const vehiculosPaginados = vehiculosFiltrados.slice(0, limiteVehiculos);

  return (
    <>
      <div className="w-full">
        <div className="bg-white border-slate-200 dark:bg-slate-900/90 rounded-3xl shadow-sm dark:shadow-xl overflow-hidden border dark:border-white/10 w-full min-w-0">
          <div className="p-5 sm:p-6 bg-slate-50 border-slate-200 dark:bg-slate-950/70 border-b dark:border-white/10 flex justify-between items-center gap-3">
            <h2 className="font-display text-2xl font-bold uppercase text-slate-900 dark:text-white">Estado de Documentos</h2>
            {!readOnly && (
              <Link
                to="/generador"
                className="text-xs bg-gradient-to-r from-emerald-600 to-green-600 hover:from-emerald-500 hover:to-green-500 text-white font-bold px-4 py-2.5 rounded-xl transition-all shadow-lg shadow-emerald-600/20"
              >
                + Nuevo Vehículo
              </Link>
            )}
          </div>

          <div className="hidden md:block overflow-x-auto w-full scroll-touch">
            <table className="w-full text-left border-collapse min-w-[1250px] whitespace-nowrap">
              <thead>
                <tr className="bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-950/90 dark:text-slate-400 text-[10px] uppercase tracking-widest border-b dark:border-white/10">
                  <th className="p-4 font-bold">Vehículo</th>
                  <th className="p-4 font-bold">Rev. Técnica</th>
                  <th className="p-4 font-bold">Permiso Circ.</th>
                  <th className="p-4 font-bold">Certificado Mantención</th>
                  <th className="p-4 font-bold">SOAP</th>
                  <th className="p-4 font-bold">Pauta Mantención</th>
                  {!readOnly && <th className="p-4 font-bold text-center">Acciones</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-white/[0.06]">
                {vehiculosPaginados.length === 0 ? (
                  <tr>
                    <td colSpan={readOnly ? 6 : 7} className="p-8 text-center text-slate-500">
                      No se encontraron vehículos.
                    </td>
                  </tr>
                ) : vehiculosPaginados.map((vehiculo) => {
                  const revInfo = calcularEstadoVencimiento(vehiculo.vencimientoRevision);
                  const circInfo = calcularEstadoVencimiento(vehiculo.vencimientoCirculacion);
                  const certInfo = calcularEstadoVencimiento(vehiculo.vencimientoCertificado);
                  const soapInfo = calcularEstadoVencimiento(vehiculo.vencimientoSoap);
                  const ownerValue = vehiculo.ownerId || '';
                  const ownerUser = usuariosRegistrados.find((user: any) => user.email === ownerValue || user.id === ownerValue);
                  const ownerIsAdmin = ownerUser?.rol === 'admin' || ownerValue === auth.currentUser?.email;
                  const ownerIsGenerador = ownerUser?.rol === 'generador_qr';
                  return (
                    <tr key={vehiculo.id} className="hover:bg-slate-50 dark:hover:bg-white/[0.03] transition-colors">
                      <td className="p-4">
                        <span className="font-plate font-extrabold text-slate-900 dark:text-white text-base block">{vehiculo.patente}</span>
                        <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider block mt-0.5">{vehiculo.tipo || 'Camioneta'}</span>
                        <div className="text-[11px] mt-2 space-y-1 text-slate-500 dark:text-slate-400">
                          <div>Marca: <span className="font-bold text-slate-800 dark:text-slate-200">{vehiculo.marca || '--'}</span></div>
                          <div>Modelo: <span className="font-bold text-slate-800 dark:text-slate-200">{vehiculo.modelo || '--'}</span></div>
                          <div>Año: <span className="font-bold text-slate-800 dark:text-slate-200">{vehiculo.anio || '--'}</span></div>
                          <div className="pt-1">
                            {!ownerValue ? (
                              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 border-slate-200 dark:bg-white/[0.04] dark:text-slate-400 border dark:border-white/10">
                                <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />Sin Asignar
                              </span>
                            ) : ownerIsAdmin ? (
                              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-500/15 dark:text-violet-300 border dark:border-violet-400/30">
                                <span className="w-1.5 h-1.5 rounded-full bg-violet-500 dark:bg-violet-400" />Admin: {ownerUser?.email || ownerValue}
                              </span>
                            ) : ownerIsGenerador ? (
                              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 border dark:border-emerald-400/30">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400" />Flota: {ownerUser?.razonSocial || ownerUser?.email || ownerValue}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700 border-slate-200 dark:bg-white/[0.04] dark:text-slate-300 border dark:border-white/10">
                                <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />{ownerValue}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="flex gap-2 text-[10px] bg-slate-100 border-slate-200 dark:bg-slate-950/80 px-2.5 py-1 rounded-lg inline-flex border dark:border-white/10 mt-2 font-mono">
                          <span className="text-slate-500 dark:text-slate-400">KM: <span className="font-bold text-slate-900 dark:text-white">{vehiculo.kilometrajeActual || '--'}</span></span>
                          <span className="text-slate-300 dark:text-slate-600">|</span>
                          <span className="text-orange-700 dark:text-orange-300">Taller: <span className="font-bold">{vehiculo.kilometrajeTaller || '--'}</span></span>
                        </div>
                      </td>

                      <td className="p-4">
                        <div className="flex flex-col items-start gap-2">
                          <span className={`px-3 py-1 rounded-full text-xs border ${revInfo.clase}`}>{revInfo.texto}</span>
                          {vehiculo.urlRevision && (
                            <button
                              onClick={() => forzarDescarga(vehiculo.urlRevision, `Revision_${vehiculo.patente}.pdf`)}
                              className="text-[11px] w-full font-bold bg-slate-100 text-slate-700 border-slate-200 hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-300 dark:bg-white/[0.06] dark:text-slate-200 border dark:border-white/10 px-2.5 py-1.5 rounded-lg dark:hover:bg-emerald-500/20 dark:hover:text-emerald-300 dark:hover:border-emerald-400/30 transition-all"
                            >
                              Descargar
                            </button>
                          )}
                        </div>
                      </td>

                      <td className="p-4">
                        <div className="flex flex-col items-start gap-2">
                          <span className={`px-3 py-1 rounded-full text-xs border ${circInfo.clase}`}>{circInfo.texto}</span>
                          {vehiculo.urlCirculacion && (
                            <button
                              onClick={() => forzarDescarga(vehiculo.urlCirculacion, `Circulacion_${vehiculo.patente}.pdf`)}
                              className="text-[11px] w-full font-bold bg-slate-100 text-slate-700 border-slate-200 hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-300 dark:bg-white/[0.06] dark:text-slate-200 border dark:border-white/10 px-2.5 py-1.5 rounded-lg dark:hover:bg-emerald-500/20 dark:hover:text-emerald-300 dark:hover:border-emerald-400/30 transition-all"
                            >
                              Descargar
                            </button>
                          )}
                        </div>
                      </td>

                      <td className="p-4">
                        <div className="flex flex-col items-start gap-2">
                          <span className={`px-3 py-1 rounded-full text-xs border ${certInfo.clase}`}>{certInfo.texto}</span>
                          {vehiculo.urlCertificado && (
                            <button
                              onClick={() => forzarDescarga(vehiculo.urlCertificado, `CertificadoMantencion_${vehiculo.patente}.pdf`)}
                              className="text-[11px] w-full font-bold bg-slate-100 text-slate-700 border-slate-200 hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-300 dark:bg-white/[0.06] dark:text-slate-200 border dark:border-white/10 px-2.5 py-1.5 rounded-lg dark:hover:bg-emerald-500/20 dark:hover:text-emerald-300 dark:hover:border-emerald-400/30 transition-all"
                            >
                              Descargar
                            </button>
                          )}
                        </div>
                      </td>

                      <td className="p-4">
                        <div className="flex flex-col items-start gap-2">
                          <span className={`px-3 py-1 rounded-full text-xs border ${soapInfo.clase}`}>{soapInfo.texto}</span>
                          {vehiculo.urlSoap && (
                            <button
                              onClick={() => forzarDescarga(vehiculo.urlSoap, `SOAP_${vehiculo.patente}.pdf`)}
                              className="text-[11px] w-full font-bold bg-slate-100 text-slate-700 border-slate-200 hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-300 dark:bg-white/[0.06] dark:text-slate-200 border dark:border-white/10 px-2.5 py-1.5 rounded-lg dark:hover:bg-emerald-500/20 dark:hover:text-emerald-300 dark:hover:border-emerald-400/30 transition-all"
                            >
                              Descargar
                            </button>
                          )}
                        </div>
                      </td>

                      <td className="p-4">
                        <div className="flex flex-col items-start gap-2">
                          {vehiculo.urlPauta ? (
                            <>
                              <span className="px-3 py-1 rounded-full text-xs border bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 font-bold dark:border-emerald-400/30">Disponible</span>
                              <button
                                onClick={() => forzarDescarga(vehiculo.urlPauta, `PautaMantencion_${vehiculo.patente}.pdf`)}
                                className="text-[11px] w-full font-bold bg-slate-100 text-slate-700 border-slate-200 hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-300 dark:bg-white/[0.06] dark:text-slate-200 border dark:border-white/10 px-2.5 py-1.5 rounded-lg dark:hover:bg-emerald-500/20 dark:hover:text-emerald-300 dark:hover:border-emerald-400/30 transition-all"
                              >
                                Descargar
                              </button>
                            </>
                          ) : (
                            <span className="px-3 py-1 rounded-full text-xs border bg-slate-100 text-slate-500 border-slate-200 dark:bg-white/[0.04] dark:text-slate-500 dark:border-white/10">Sin Pauta</span>
                          )}
                        </div>
                      </td>

                      {!readOnly && (
                        <td className="p-4">
                          <div className="flex gap-2 justify-center">
                            <button
                              onClick={() => editarVehiculoEnFormulario(vehiculo)}
                              className="text-xs font-bold px-3 py-2 bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100 dark:bg-emerald-500/15 dark:text-emerald-300 border dark:border-emerald-400/30 rounded-xl dark:hover:bg-emerald-500/25 transition-colors"
                            >
                              Editar
                            </button>
                            <button
                              onClick={() => eliminarVehiculo(vehiculo.id, vehiculo.patente)}
                              className="text-xs font-bold px-3 py-2 bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100 dark:bg-rose-500/15 dark:text-rose-300 border dark:border-rose-400/30 rounded-xl dark:hover:bg-rose-500/25 transition-colors"
                            >
                              Eliminar
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex flex-col md:hidden gap-4 p-4">
            {vehiculosPaginados.length === 0 ? (
              <div className="bg-slate-50 border-slate-200 dark:bg-slate-950/60 rounded-2xl border dark:border-white/10 p-8 text-slate-500 text-center text-sm font-medium">No se encontraron vehículos.</div>
            ) : vehiculosPaginados.map((vehiculo) => {
              const revInfo = calcularEstadoVencimiento(vehiculo.vencimientoRevision);
              const circInfo = calcularEstadoVencimiento(vehiculo.vencimientoCirculacion);
              const certInfo = calcularEstadoVencimiento(vehiculo.vencimientoCertificado);
              const soapInfo = calcularEstadoVencimiento(vehiculo.vencimientoSoap);
              const ownerValue = vehiculo.ownerId || '';
              const ownerUser = usuariosRegistrados.find((user: any) => user.email === ownerValue || user.id === ownerValue);
              const ownerIsAdmin = ownerUser?.rol === 'admin' || ownerValue === auth.currentUser?.email;
              const ownerIsGenerador = ownerUser?.rol === 'generador_qr';

              return (
                <div key={vehiculo.id} className="bg-slate-50 border-slate-200 dark:bg-slate-950/70 rounded-2xl border dark:border-white/10 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-200 dark:border-white/10 pb-3 mb-3">
                    <div>
                      <span className="font-plate font-extrabold text-slate-900 dark:text-white text-xl block">{vehiculo.patente}</span>
                      <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider block">{vehiculo.tipo || 'Camioneta'}</span>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-2 flex flex-wrap gap-2">
                        <span>Marca: <span className="font-bold text-slate-800 dark:text-slate-200">{vehiculo.marca || '--'}</span></span>
                        <span className="text-slate-300 dark:text-slate-600">|</span>
                        <span>Modelo: <span className="font-bold text-slate-800 dark:text-slate-200">{vehiculo.modelo || '--'}</span></span>
                        <span className="text-slate-300 dark:text-slate-600">|</span>
                        <span>Año: <span className="font-bold text-slate-800 dark:text-slate-200">{vehiculo.anio || '--'}</span></span>
                      </div>
                    </div>
                    <div className="mt-1">
                      {!ownerValue ? (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold bg-white text-slate-600 border-slate-200 dark:bg-white/[0.04] dark:text-slate-400 border dark:border-white/10">
                          <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />Sin Asignar
                        </span>
                      ) : ownerIsAdmin ? (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-500/15 dark:text-violet-300 border dark:border-violet-400/30">
                          <span className="w-1.5 h-1.5 rounded-full bg-violet-500 dark:bg-violet-400" />Admin: {ownerUser?.email || ownerValue}
                        </span>
                      ) : ownerIsGenerador ? (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 border dark:border-emerald-400/30">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400" />Flota: {ownerUser?.razonSocial || ownerUser?.email || ownerValue}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold bg-white text-slate-700 border-slate-200 dark:bg-white/[0.04] dark:text-slate-300 border dark:border-white/10">
                          <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />{ownerValue}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 mt-3">
                    <div className="border border-slate-200 bg-white dark:border-white/[0.08] dark:bg-slate-900/90 rounded-xl p-3 flex flex-col justify-between">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-2">Rev. Técnica</span>
                      <span className={`px-2 py-1 rounded-md text-[10px] border w-fit ${revInfo.clase}`}>{revInfo.texto}</span>
                      {vehiculo.urlRevision && (
                        <button onClick={() => forzarDescarga(vehiculo.urlRevision, `Revision_${vehiculo.patente}.pdf`)} className="mt-3 text-[10px] w-full font-bold bg-slate-100 text-slate-700 border-slate-200 hover:bg-emerald-50 hover:text-emerald-700 dark:bg-white/[0.06] dark:text-slate-200 border dark:border-white/10 px-2 py-2 rounded-lg dark:hover:bg-emerald-500/20 dark:hover:text-emerald-300 transition-all">
                          Descargar
                        </button>
                      )}
                    </div>
                    <div className="border border-slate-200 bg-white dark:border-white/[0.08] dark:bg-slate-900/90 rounded-xl p-3 flex flex-col justify-between">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-2">Permiso Circ.</span>
                      <span className={`px-2 py-1 rounded-md text-[10px] border w-fit ${circInfo.clase}`}>{circInfo.texto}</span>
                      {vehiculo.urlCirculacion && (
                        <button onClick={() => forzarDescarga(vehiculo.urlCirculacion, `Circulacion_${vehiculo.patente}.pdf`)} className="mt-3 text-[10px] w-full font-bold bg-slate-100 text-slate-700 border-slate-200 hover:bg-emerald-50 hover:text-emerald-700 dark:bg-white/[0.06] dark:text-slate-200 border dark:border-white/10 px-2 py-2 rounded-lg dark:hover:bg-emerald-500/20 dark:hover:text-emerald-300 transition-all">
                          Descargar
                        </button>
                      )}
                    </div>
                    <div className="border border-slate-200 bg-white dark:border-white/[0.08] dark:bg-slate-900/90 rounded-xl p-3 flex flex-col justify-between">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-2">Certificado Mantención</span>
                      <span className={`px-2 py-1 rounded-md text-[10px] border w-fit ${certInfo.clase}`}>{certInfo.texto}</span>
                      {vehiculo.urlCertificado && (
                        <button onClick={() => forzarDescarga(vehiculo.urlCertificado, `CertificadoMantencion_${vehiculo.patente}.pdf`)} className="mt-3 text-[10px] w-full font-bold bg-slate-100 text-slate-700 border-slate-200 hover:bg-emerald-50 hover:text-emerald-700 dark:bg-white/[0.06] dark:text-slate-200 border dark:border-white/10 px-2 py-2 rounded-lg dark:hover:bg-emerald-500/20 dark:hover:text-emerald-300 transition-all">
                          Descargar
                        </button>
                      )}
                    </div>
                    <div className="border border-slate-200 bg-white dark:border-white/[0.08] dark:bg-slate-900/90 rounded-xl p-3 flex flex-col justify-between">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-2">SOAP</span>
                      <span className={`px-2 py-1 rounded-md text-[10px] border w-fit ${soapInfo.clase}`}>{soapInfo.texto}</span>
                      {vehiculo.urlSoap && (
                        <button onClick={() => forzarDescarga(vehiculo.urlSoap, `SOAP_${vehiculo.patente}.pdf`)} className="mt-3 text-[10px] w-full font-bold bg-slate-100 text-slate-700 border-slate-200 hover:bg-emerald-50 hover:text-emerald-700 dark:bg-white/[0.06] dark:text-slate-200 border dark:border-white/10 px-2 py-2 rounded-lg dark:hover:bg-emerald-500/20 dark:hover:text-emerald-300 transition-all">
                          Descargar
                        </button>
                      )}
                    </div>
                    <div className="border border-slate-200 bg-white dark:border-white/[0.08] dark:bg-slate-900/90 rounded-xl p-3 flex flex-col justify-between col-span-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-2">Pauta de Mantención</span>
                      {vehiculo.urlPauta ? (
                        <div className="flex items-center justify-between gap-2">
                          <span className="px-2 py-1 rounded-md text-[10px] border bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 font-bold dark:border-emerald-400/30">Disponible</span>
                          <button onClick={() => forzarDescarga(vehiculo.urlPauta, `PautaMantencion_${vehiculo.patente}.pdf`)} className="text-[10px] font-bold bg-slate-100 text-slate-700 border-slate-200 hover:bg-emerald-50 hover:text-emerald-700 dark:bg-white/[0.06] dark:text-slate-200 border dark:border-white/10 px-3 py-1.5 rounded-lg dark:hover:bg-emerald-500/20 dark:hover:text-emerald-300 transition-all">
                            Descargar
                          </button>
                        </div>
                      ) : (
                        <span className="px-2 py-1 rounded-md text-[10px] border bg-slate-100 text-slate-500 border-slate-200 dark:bg-white/[0.04] dark:text-slate-500 dark:border-white/10 w-fit">Sin Pauta</span>
                      )}
                    </div>
                  </div>

                  {!readOnly && (
                    <div className="flex gap-3 mt-5 w-full">
                      <button onClick={() => editarVehiculoEnFormulario(vehiculo)} className="flex-1 py-3 px-4 bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100 dark:bg-emerald-500/15 dark:text-emerald-300 border dark:border-emerald-400/30 rounded-xl text-xs font-bold dark:hover:bg-emerald-500/25 transition-colors">Editar</button>
                      <button onClick={() => eliminarVehiculo(vehiculo.id, vehiculo.patente)} className="flex-1 py-3 px-4 bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100 dark:bg-rose-500/15 dark:text-rose-300 border dark:border-rose-400/30 rounded-xl text-xs font-bold dark:hover:bg-rose-500/25 transition-colors">Eliminar</button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {vehiculosFiltrados.length > limiteVehiculos && (
            <div className="p-4 bg-slate-50 border-slate-200 dark:bg-slate-950/70 border-t dark:border-white/10 text-center">
              <button onClick={() => setLimiteVehiculos(prev => prev + 10)} className="px-6 py-2 bg-white border-slate-300 text-slate-700 hover:bg-slate-100 dark:bg-white/[0.06] border dark:border-white/15 dark:text-slate-200 font-bold text-xs rounded-xl dark:hover:bg-white/[0.12] transition-colors">Mostrar más vehículos</button>
            </div>
          )}
        </div>
      </div>

      {vehiculoEditando && !readOnly && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-slate-950/75 backdrop-blur-md p-4">
          <div className="glass-card rounded-3xl overflow-hidden w-full max-w-3xl max-h-[90vh] flex flex-col animate-fade-in">
            <div className="h-1.5 w-full bg-gradient-to-r from-emerald-500 via-green-400 to-teal-500 shrink-0" />
            <div className="p-6 md:p-8 overflow-y-auto">
              <div className="flex justify-between items-center border-b border-slate-200 dark:border-white/10 pb-4 mb-5">
                <div>
                  <h3 className="font-display text-2xl sm:text-3xl font-bold uppercase text-slate-900 dark:text-white leading-none">Editar Vehículo</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mt-1.5">Patente: <span className="font-plate font-bold text-emerald-700 dark:text-emerald-300">{formEdit.patente}</span></p>
                </div>
                <button onClick={() => setVehiculoEditando(null)} className="text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 border-slate-300 dark:text-slate-400 dark:hover:text-white font-bold text-base transition-colors dark:bg-white/[0.06] dark:hover:bg-white/[0.12] border dark:border-white/10 w-9 h-9 rounded-full flex items-center justify-center">✕</button>
              </div>

              <form onSubmit={guardarEdicionVehiculo} className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-widest mb-1.5 ml-1">Tipo</label>
                    <select value={formEdit.tipo} onChange={(e) => setFormEdit({ ...formEdit, tipo: e.target.value })} className="w-full p-3 bg-white border-slate-300 text-slate-900 focus:border-emerald-500 dark:bg-slate-950/80 border dark:border-slate-700 rounded-xl font-bold dark:text-slate-100 dark:focus:border-emerald-400 focus:outline-none text-sm">
                      <option className="bg-white dark:bg-slate-900">Camioneta</option>
                      <option className="bg-white dark:bg-slate-900">Tracto camión</option>
                      <option className="bg-white dark:bg-slate-900">Semirremolque</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-widest mb-1.5 ml-1">Patente</label>
                    <input type="text" value={formEdit.patente} onChange={(e) => setFormEdit({ ...formEdit, patente: e.target.value })} className="w-full p-3 bg-white border-slate-300 text-slate-900 focus:border-emerald-500 dark:bg-slate-950/80 border dark:border-slate-700 rounded-xl font-plate font-bold dark:text-white dark:focus:border-emerald-400 focus:outline-none text-sm uppercase" />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-widest mb-1.5 ml-1">Marca</label>
                    <input type="text" value={formEdit.marca} onChange={(e) => setFormEdit({ ...formEdit, marca: e.target.value })} className="w-full p-3 bg-white border-slate-300 text-slate-900 focus:border-emerald-500 dark:bg-slate-950/80 border dark:border-slate-700 rounded-xl dark:text-slate-100 dark:focus:border-emerald-400 focus:outline-none text-sm font-medium" />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-widest mb-1.5 ml-1">Modelo</label>
                    <input type="text" value={formEdit.modelo} onChange={(e) => setFormEdit({ ...formEdit, modelo: e.target.value })} className="w-full p-3 bg-white border-slate-300 text-slate-900 focus:border-emerald-500 dark:bg-slate-950/80 border dark:border-slate-700 rounded-xl dark:text-slate-100 dark:focus:border-emerald-400 focus:outline-none text-sm font-medium" />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-widest mb-1.5 ml-1">Año</label>
                    <input type="text" value={formEdit.anio} onChange={(e) => setFormEdit({ ...formEdit, anio: e.target.value })} className="w-full p-3 bg-white border-slate-300 text-slate-900 focus:border-emerald-500 dark:bg-slate-950/80 border dark:border-slate-700 rounded-xl dark:text-slate-100 dark:focus:border-emerald-400 focus:outline-none text-sm font-medium" />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-widest mb-1.5 ml-1">Responsable (OwnerId / Empresa)</label>
                    <input type="text" value={formEdit.ownerId} onChange={(e) => setFormEdit({ ...formEdit, ownerId: e.target.value })} className="w-full p-3 bg-white border-slate-300 text-slate-900 focus:border-emerald-500 dark:bg-slate-950/80 border dark:border-slate-700 rounded-xl dark:text-slate-100 dark:focus:border-emerald-400 focus:outline-none text-sm font-medium" />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-widest mb-1.5 ml-1">Km Actual</label>
                    <input type="text" value={formEdit.kilometrajeActual} onChange={(e) => setFormEdit({ ...formEdit, kilometrajeActual: e.target.value })} className="w-full p-3 bg-white border-slate-300 text-slate-900 focus:border-emerald-500 dark:bg-slate-950/80 border dark:border-slate-700 rounded-xl font-mono dark:text-slate-100 dark:focus:border-emerald-400 focus:outline-none text-sm font-medium" />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-widest mb-1.5 ml-1">Próx. Mantenimiento Taller (KM)</label>
                    <input type="text" value={formEdit.kilometrajeTaller} onChange={(e) => setFormEdit({ ...formEdit, kilometrajeTaller: e.target.value })} className="w-full p-3 bg-white border-slate-300 text-slate-900 focus:border-emerald-500 dark:bg-slate-950/80 border dark:border-slate-700 rounded-xl font-mono dark:text-slate-100 dark:focus:border-emerald-400 focus:outline-none text-sm font-medium" />
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-200 dark:border-white/10">
                  <div className="flex flex-wrap gap-2 mb-4 bg-slate-100 border-slate-200 dark:bg-slate-950 p-1.5 rounded-2xl border dark:border-white/10 w-fit">
                    <button
                      type="button"
                      onClick={() => setPestanaModal('vehiculo')}
                      className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                        pestanaModal === 'vehiculo'
                          ? 'bg-emerald-600 text-white dark:bg-emerald-500 dark:text-slate-950 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                      }`}
                    >
                      1. Documentos del Vehículo (5)
                    </button>
                    <button
                      type="button"
                      onClick={() => setPestanaModal('faena')}
                      className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                        pestanaModal === 'faena'
                          ? 'bg-emerald-600 text-white dark:bg-emerald-500 dark:text-slate-950 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                      }`}
                    >
                      2. Seguridad Operacional y Faena (7)
                    </button>
                  </div>

                  {pestanaModal === 'vehiculo' && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="bg-slate-50 border-slate-200 dark:bg-slate-950/70 border dark:border-white/10 rounded-2xl p-4">
                        <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2">Revisión Técnica</label>
                        <input type="date" value={formEdit.vencimientoRevision} onChange={(e) => setFormEdit({ ...formEdit, vencimientoRevision: e.target.value })} className="w-full p-2.5 bg-white border-slate-300 text-slate-900 focus:border-emerald-500 dark:bg-slate-900 border dark:border-slate-700 rounded-xl mb-3 text-xs font-medium dark:text-slate-100 dark:focus:border-emerald-400 focus:outline-none" />
                        {formEdit.urlRevision ? (
                          <div className="flex items-center justify-between bg-white border-slate-200 dark:bg-slate-900 border dark:border-white/10 p-2 rounded-xl mb-2">
                            <a href={formEdit.urlRevision} target="_blank" rel="noreferrer" className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline">Ver Actual</a>
                            <button type="button" onClick={() => eliminarDocumentoVehiculo('urlRevision', 'revision', 'Rev. Técnica')} className="text-[10px] font-bold text-rose-600 dark:text-rose-400 hover:underline">Eliminar</button>
                          </div>
                        ) : (
                          <div className="text-[10px] text-slate-500 mb-2 italic">Sin archivo adjunto</div>
                        )}
                        <input type="file" accept="application/pdf" onChange={(e) => setPdfRevisionEdit(e.target.files?.[0] ?? null)} className="w-full text-xs text-slate-500 dark:text-slate-400 file:mr-2 file:py-1.5 file:px-3 file:rounded-xl file:border file:border-slate-300 dark:file:border-white/10 file:text-[11px] file:font-bold file:bg-white dark:file:bg-slate-900 file:text-slate-700 dark:file:text-slate-200 hover:file:bg-slate-100 dark:hover:file:bg-slate-800" />
                      </div>

                      <div className="bg-slate-50 border-slate-200 dark:bg-slate-950/70 border dark:border-white/10 rounded-2xl p-4">
                        <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2">Permiso de Circulación</label>
                        <input type="date" value={formEdit.vencimientoCirculacion} onChange={(e) => setFormEdit({ ...formEdit, vencimientoCirculacion: e.target.value })} className="w-full p-2.5 bg-white border-slate-300 text-slate-900 focus:border-emerald-500 dark:bg-slate-900 border dark:border-slate-700 rounded-xl mb-3 text-xs font-medium dark:text-slate-100 dark:focus:border-emerald-400 focus:outline-none" />
                        {formEdit.urlCirculacion ? (
                          <div className="flex items-center justify-between bg-white border-slate-200 dark:bg-slate-900 border dark:border-white/10 p-2 rounded-xl mb-2">
                            <a href={formEdit.urlCirculacion} target="_blank" rel="noreferrer" className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline">Ver Actual</a>
                            <button type="button" onClick={() => eliminarDocumentoVehiculo('urlCirculacion', 'circulacion', 'Permiso Circulación')} className="text-[10px] font-bold text-rose-600 dark:text-rose-400 hover:underline">Eliminar</button>
                          </div>
                        ) : (
                          <div className="text-[10px] text-slate-500 mb-2 italic">Sin archivo adjunto</div>
                        )}
                        <input type="file" accept="application/pdf" onChange={(e) => setPdfCirculacionEdit(e.target.files?.[0] ?? null)} className="w-full text-xs text-slate-500 dark:text-slate-400 file:mr-2 file:py-1.5 file:px-3 file:rounded-xl file:border file:border-slate-300 dark:file:border-white/10 file:text-[11px] file:font-bold file:bg-white dark:file:bg-slate-900 file:text-slate-700 dark:file:text-slate-200 hover:file:bg-slate-100 dark:hover:file:bg-slate-800" />
                      </div>

                      <div className="bg-slate-50 border-slate-200 dark:bg-slate-950/70 border dark:border-white/10 rounded-2xl p-4">
                        <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2">Certificado de Mantención</label>
                        <input type="date" value={formEdit.vencimientoCertificado} onChange={(e) => setFormEdit({ ...formEdit, vencimientoCertificado: e.target.value })} className="w-full p-2.5 bg-white border-slate-300 text-slate-900 focus:border-emerald-500 dark:bg-slate-900 border dark:border-slate-700 rounded-xl mb-3 text-xs font-medium dark:text-slate-100 dark:focus:border-emerald-400 focus:outline-none" />
                        {formEdit.urlCertificado ? (
                          <div className="flex items-center justify-between bg-white border-slate-200 dark:bg-slate-900 border dark:border-white/10 p-2 rounded-xl mb-2">
                            <a href={formEdit.urlCertificado} target="_blank" rel="noreferrer" className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline">Ver Actual</a>
                            <button type="button" onClick={() => eliminarDocumentoVehiculo('urlCertificado', 'certificado', 'Certificado Mantención')} className="text-[10px] font-bold text-rose-600 dark:text-rose-400 hover:underline">Eliminar</button>
                          </div>
                        ) : (
                          <div className="text-[10px] text-slate-500 mb-2 italic">Sin archivo adjunto</div>
                        )}
                        <input type="file" accept="application/pdf" onChange={(e) => setPdfCertificadoEdit(e.target.files?.[0] ?? null)} className="w-full text-xs text-slate-500 dark:text-slate-400 file:mr-2 file:py-1.5 file:px-3 file:rounded-xl file:border file:border-slate-300 dark:file:border-white/10 file:text-[11px] file:font-bold file:bg-white dark:file:bg-slate-900 file:text-slate-700 dark:file:text-slate-200 hover:file:bg-slate-100 dark:hover:file:bg-slate-800" />
                      </div>

                      <div className="bg-slate-50 border-slate-200 dark:bg-slate-950/70 border dark:border-white/10 rounded-2xl p-4">
                        <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2">SOAP</label>
                        <input type="date" value={formEdit.vencimientoSoap} onChange={(e) => setFormEdit({ ...formEdit, vencimientoSoap: e.target.value })} className="w-full p-2.5 bg-white border-slate-300 text-slate-900 focus:border-emerald-500 dark:bg-slate-900 border dark:border-slate-700 rounded-xl mb-3 text-xs font-medium dark:text-slate-100 dark:focus:border-emerald-400 focus:outline-none" />
                        {formEdit.urlSoap ? (
                          <div className="flex items-center justify-between bg-white border-slate-200 dark:bg-slate-900 border dark:border-white/10 p-2 rounded-xl mb-2">
                            <a href={formEdit.urlSoap} target="_blank" rel="noreferrer" className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline">Ver Actual</a>
                            <button type="button" onClick={() => eliminarDocumentoVehiculo('urlSoap', 'soap', 'SOAP')} className="text-[10px] font-bold text-rose-600 dark:text-rose-400 hover:underline">Eliminar</button>
                          </div>
                        ) : (
                          <div className="text-[10px] text-slate-500 mb-2 italic">Sin archivo adjunto</div>
                        )}
                        <input type="file" accept="application/pdf" onChange={(e) => setPdfSoapEdit(e.target.files?.[0] ?? null)} className="w-full text-xs text-slate-500 dark:text-slate-400 file:mr-2 file:py-1.5 file:px-3 file:rounded-xl file:border file:border-slate-300 dark:file:border-white/10 file:text-[11px] file:font-bold file:bg-white dark:file:bg-slate-900 file:text-slate-700 dark:file:text-slate-200 hover:file:bg-slate-100 dark:hover:file:bg-slate-800" />
                      </div>

                      <div className="bg-slate-50 border-slate-200 dark:bg-slate-950/70 border dark:border-white/10 rounded-2xl p-4 md:col-span-2">
                        <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2">Pauta de Mantención (PDF)</label>
                        {formEdit.urlPauta ? (
                          <div className="flex items-center justify-between bg-white border-slate-200 dark:bg-slate-900 border dark:border-white/10 p-2 rounded-xl mb-2">
                            <a href={formEdit.urlPauta} target="_blank" rel="noreferrer" className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline">Ver Pauta Actual</a>
                            <button type="button" onClick={() => eliminarDocumentoVehiculo('urlPauta', 'pauta', 'Pauta Mantención')} className="text-[10px] font-bold text-rose-600 dark:text-rose-400 hover:underline">Eliminar</button>
                          </div>
                        ) : (
                          <div className="text-[10px] text-slate-500 mb-2 italic">Sin archivo adjunto</div>
                        )}
                        <input type="file" accept="application/pdf" onChange={(e) => setPdfPautaEdit(e.target.files?.[0] ?? null)} className="w-full text-xs text-slate-500 dark:text-slate-400 file:mr-2 file:py-1.5 file:px-3 file:rounded-xl file:border file:border-slate-300 dark:file:border-white/10 file:text-[11px] file:font-bold file:bg-white dark:file:bg-slate-900 file:text-slate-700 dark:file:text-slate-200 hover:file:bg-slate-100 dark:hover:file:bg-slate-800" />
                      </div>
                    </div>
                  )}

                  {pestanaModal === 'faena' && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="bg-slate-50 border-slate-200 dark:bg-slate-950/70 border dark:border-white/10 rounded-2xl p-4">
                        <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2">Certificado de Torque Vigente</label>
                        <input type="date" value={formEdit.vencimientoTorque} onChange={(e) => setFormEdit({ ...formEdit, vencimientoTorque: e.target.value })} className="w-full p-2.5 bg-white border-slate-300 text-slate-900 focus:border-emerald-500 dark:bg-slate-900 border dark:border-slate-700 rounded-xl mb-3 text-xs font-medium dark:text-slate-100 dark:focus:border-emerald-400 focus:outline-none" />
                        {formEdit.urlCertificadoTorque ? (
                          <div className="flex items-center justify-between bg-white border-slate-200 dark:bg-slate-900 border dark:border-white/10 p-2 rounded-xl mb-2">
                            <a href={formEdit.urlCertificadoTorque} target="_blank" rel="noreferrer" className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline">Ver Actual</a>
                            <button type="button" onClick={() => eliminarDocumentoVehiculo('urlCertificadoTorque', 'torque', 'Certificado Torque')} className="text-[10px] font-bold text-rose-600 dark:text-rose-400 hover:underline">Eliminar</button>
                          </div>
                        ) : (
                          <div className="text-[10px] text-slate-500 mb-2 italic">Sin archivo adjunto</div>
                        )}
                        <input type="file" accept="application/pdf" onChange={(e) => setPdfTorqueEdit(e.target.files?.[0] ?? null)} className="w-full text-xs text-slate-500 dark:text-slate-400 file:mr-2 file:py-1.5 file:px-3 file:rounded-xl file:border file:border-slate-300 dark:file:border-white/10 file:text-[11px] file:font-bold file:bg-white dark:file:bg-slate-900 file:text-slate-700 dark:file:text-slate-200 hover:file:bg-slate-100 dark:hover:file:bg-slate-800" />
                      </div>

                      <div className="bg-slate-50 border-slate-200 dark:bg-slate-950/70 border dark:border-white/10 rounded-2xl p-4">
                        <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2">Mapa de Riesgos de Conducción</label>
                        {formEdit.urlMapaRiesgos ? (
                          <div className="flex items-center justify-between bg-white border-slate-200 dark:bg-slate-900 border dark:border-white/10 p-2 rounded-xl mb-2 mt-8">
                            <a href={formEdit.urlMapaRiesgos} target="_blank" rel="noreferrer" className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline">Ver Actual</a>
                            <button type="button" onClick={() => eliminarDocumentoVehiculo('urlMapaRiesgos', 'mapa_riesgos', 'Mapa de Riesgos')} className="text-[10px] font-bold text-rose-600 dark:text-rose-400 hover:underline">Eliminar</button>
                          </div>
                        ) : (
                          <div className="text-[10px] text-slate-500 mb-2 mt-8 italic">Sin archivo adjunto</div>
                        )}
                        <input type="file" accept="application/pdf" onChange={(e) => setPdfMapaRiesgosEdit(e.target.files?.[0] ?? null)} className="w-full text-xs text-slate-500 dark:text-slate-400 file:mr-2 file:py-1.5 file:px-3 file:rounded-xl file:border file:border-slate-300 dark:file:border-white/10 file:text-[11px] file:font-bold file:bg-white dark:file:bg-slate-900 file:text-slate-700 dark:file:text-slate-200 hover:file:bg-slate-100 dark:hover:file:bg-slate-800" />
                      </div>

                      <div className="bg-slate-50 border-slate-200 dark:bg-slate-950/70 border dark:border-white/10 rounded-2xl p-4">
                        <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2">MIPER de Conducción</label>
                        {formEdit.urlMiper ? (
                          <div className="flex items-center justify-between bg-white border-slate-200 dark:bg-slate-900 border dark:border-white/10 p-2 rounded-xl mb-2 mt-8">
                            <a href={formEdit.urlMiper} target="_blank" rel="noreferrer" className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline">Ver Actual</a>
                            <button type="button" onClick={() => eliminarDocumentoVehiculo('urlMiper', 'miper', 'MIPER')} className="text-[10px] font-bold text-rose-600 dark:text-rose-400 hover:underline">Eliminar</button>
                          </div>
                        ) : (
                          <div className="text-[10px] text-slate-500 mb-2 mt-8 italic">Sin archivo adjunto</div>
                        )}
                        <input type="file" accept="application/pdf" onChange={(e) => setPdfMiperEdit(e.target.files?.[0] ?? null)} className="w-full text-xs text-slate-500 dark:text-slate-400 file:mr-2 file:py-1.5 file:px-3 file:rounded-xl file:border file:border-slate-300 dark:file:border-white/10 file:text-[11px] file:font-bold file:bg-white dark:file:bg-slate-900 file:text-slate-700 dark:file:text-slate-200 hover:file:bg-slate-100 dark:hover:file:bg-slate-800" />
                      </div>

                      <div className="bg-slate-50 border-slate-200 dark:bg-slate-950/70 border dark:border-white/10 rounded-2xl p-4">
                        <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2">Plan de Tránsito</label>
                        {formEdit.urlPlanTransito ? (
                          <div className="flex items-center justify-between bg-white border-slate-200 dark:bg-slate-900 border dark:border-white/10 p-2 rounded-xl mb-2 mt-8">
                            <a href={formEdit.urlPlanTransito} target="_blank" rel="noreferrer" className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline">Ver Actual</a>
                            <button type="button" onClick={() => eliminarDocumentoVehiculo('urlPlanTransito', 'plan_transito', 'Plan de Tránsito')} className="text-[10px] font-bold text-rose-600 dark:text-rose-400 hover:underline">Eliminar</button>
                          </div>
                        ) : (
                          <div className="text-[10px] text-slate-500 mb-2 mt-8 italic">Sin archivo adjunto</div>
                        )}
                        <input type="file" accept="application/pdf" onChange={(e) => setPdfPlanTransitoEdit(e.target.files?.[0] ?? null)} className="w-full text-xs text-slate-500 dark:text-slate-400 file:mr-2 file:py-1.5 file:px-3 file:rounded-xl file:border file:border-slate-300 dark:file:border-white/10 file:text-[11px] file:font-bold file:bg-white dark:file:bg-slate-900 file:text-slate-700 dark:file:text-slate-200 hover:file:bg-slate-100 dark:hover:file:bg-slate-800" />
                      </div>

                      <div className="bg-slate-50 border-slate-200 dark:bg-slate-950/70 border dark:border-white/10 rounded-2xl p-4">
                        <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2">Plan de Emergencia</label>
                        {formEdit.urlPlanEmergencia ? (
                          <div className="flex items-center justify-between bg-white border-slate-200 dark:bg-slate-900 border dark:border-white/10 p-2 rounded-xl mb-2 mt-8">
                            <a href={formEdit.urlPlanEmergencia} target="_blank" rel="noreferrer" className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline">Ver Actual</a>
                            <button type="button" onClick={() => eliminarDocumentoVehiculo('urlPlanEmergencia', 'plan_emergencia', 'Plan de Emergencia')} className="text-[10px] font-bold text-rose-600 dark:text-rose-400 hover:underline">Eliminar</button>
                          </div>
                        ) : (
                          <div className="text-[10px] text-slate-500 mb-2 mt-8 italic">Sin archivo adjunto</div>
                        )}
                        <input type="file" accept="application/pdf" onChange={(e) => setPdfPlanEmergenciaEdit(e.target.files?.[0] ?? null)} className="w-full text-xs text-slate-500 dark:text-slate-400 file:mr-2 file:py-1.5 file:px-3 file:rounded-xl file:border file:border-slate-300 dark:file:border-white/10 file:text-[11px] file:font-bold file:bg-white dark:file:bg-slate-900 file:text-slate-700 dark:file:text-slate-200 hover:file:bg-slate-100 dark:hover:file:bg-slate-800" />
                      </div>

                      <div className="bg-slate-50 border-slate-200 dark:bg-slate-950/70 border dark:border-white/10 rounded-2xl p-4">
                        <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2">Procedimiento de Conducción</label>
                        {formEdit.urlProcedimientoConduccion ? (
                          <div className="flex items-center justify-between bg-white border-slate-200 dark:bg-slate-900 border dark:border-white/10 p-2 rounded-xl mb-2 mt-8">
                            <a href={formEdit.urlProcedimientoConduccion} target="_blank" rel="noreferrer" className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline">Ver Actual</a>
                            <button type="button" onClick={() => eliminarDocumentoVehiculo('urlProcedimientoConduccion', 'procedimiento_conduccion', 'Procedimiento Conducción')} className="text-[10px] font-bold text-rose-600 dark:text-rose-400 hover:underline">Eliminar</button>
                          </div>
                        ) : (
                          <div className="text-[10px] text-slate-500 mb-2 mt-8 italic">Sin archivo adjunto</div>
                        )}
                        <input type="file" accept="application/pdf" onChange={(e) => setPdfProcedimientoEdit(e.target.files?.[0] ?? null)} className="w-full text-xs text-slate-500 dark:text-slate-400 file:mr-2 file:py-1.5 file:px-3 file:rounded-xl file:border file:border-slate-300 dark:file:border-white/10 file:text-[11px] file:font-bold file:bg-white dark:file:bg-slate-900 file:text-slate-700 dark:file:text-slate-200 hover:file:bg-slate-100 dark:hover:file:bg-slate-800" />
                      </div>

                      <div className="bg-slate-50 border-slate-200 dark:bg-slate-950/70 border dark:border-white/10 rounded-2xl p-4 md:col-span-2">
                        <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2">Gestión y Control de Alcohol y Drogas</label>
                        {formEdit.urlAlcoholDrogas ? (
                          <div className="flex items-center justify-between bg-white border-slate-200 dark:bg-slate-900 border dark:border-white/10 p-2 rounded-xl mb-2">
                            <a href={formEdit.urlAlcoholDrogas} target="_blank" rel="noreferrer" className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline">Ver Actual</a>
                            <button type="button" onClick={() => eliminarDocumentoVehiculo('urlAlcoholDrogas', 'alcohol_drogas', 'Control Alcohol y Drogas')} className="text-[10px] font-bold text-rose-600 dark:text-rose-400 hover:underline">Eliminar</button>
                          </div>
                        ) : (
                          <div className="text-[10px] text-slate-500 mb-2 italic">Sin archivo adjunto</div>
                        )}
                        <input type="file" accept="application/pdf" onChange={(e) => setPdfAlcoholDrogasEdit(e.target.files?.[0] ?? null)} className="w-full text-xs text-slate-500 dark:text-slate-400 file:mr-2 file:py-1.5 file:px-3 file:rounded-xl file:border file:border-slate-300 dark:file:border-white/10 file:text-[11px] file:font-bold file:bg-white dark:file:bg-slate-900 file:text-slate-700 dark:file:text-slate-200 hover:file:bg-slate-100 dark:hover:file:bg-slate-800" />
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex gap-3 justify-end pt-6 border-t border-slate-200 dark:border-white/10">
                  <button type="button" onClick={() => setVehiculoEditando(null)} className="bg-slate-100 text-slate-700 border-slate-300 hover:bg-slate-200 dark:bg-white/[0.06] dark:text-slate-300 border dark:border-white/10 font-bold px-6 py-3 rounded-xl dark:hover:bg-white/[0.12] transition-colors text-xs uppercase tracking-wider">Cancelar</button>
                  <button type="submit" disabled={guardandoEdicion} className="bg-gradient-to-r from-emerald-600 to-green-600 hover:from-emerald-500 hover:to-green-500 text-white font-bold px-6 py-3 rounded-xl transition-all disabled:opacity-50 shadow-lg shadow-emerald-600/20 text-xs uppercase tracking-wider">
                    {guardandoEdicion ? 'Guardando...' : 'Guardar Cambios'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </>
  );
}