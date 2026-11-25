import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { collection, addDoc, serverTimestamp, onSnapshot, query, orderBy, doc, getDoc } from 'firebase/firestore';
import { signOut } from 'firebase/auth';
import { db, auth } from '../lib/firebase';

import TabReportes from '../components/admin/TabReportes';
import TabFlota from '../components/admin/TabFlota';
import TabQRs from '../components/admin/TabQRs';
import TabAgenda from '../components/admin/TabAgenda';
import TabEstadisticas from '../components/admin/TabEstadisticas';
import TabUsuarios from '../components/admin/TabUsuarios';
import TabAuditoria from '../components/admin/TabAuditoria';

import { FormAlcoholDrogas } from '../components/prevencion/FormAlcoholDrogas';
import { FormEvidenciaProcedimiento } from '../components/prevencion/FormEvidenciaProcedimiento';
import { TablaBloqueosPVT } from '../components/prevencion/TablaBloqueosPVT';
import { PlanillaControlesDrogas } from '../components/prevencion/PlanillaControlesDrogas';
import { ModuloTorreControl } from '../components/torreControl/ModuloTorreControl';
import DashboardTaller from './DashboardTaller';
import GeneradorQR from './GeneradorQR';
import { IconoEscudoAdmin } from '../components/common/RoleIcons';

import type {
  FirmaDocumento,
  RegistroAlcoholDrogas,
  EvidenciaEvalProcedimiento,
  EvaluacionEmergenciaRegistro,
  ReporteVelocidadGPS
} from '../constants';
import { SAFETY_DOCUMENTS } from '../constants';

interface UsuarioPlataforma {
  id: string;
  email?: string;
  nombre?: string;
  razonSocial?: string;
  rol?: string;
  activo?: boolean;
  ultimoAcceso?: any;
}

export default function DashboardAdmin() {
  const navigate = useNavigate();

  const [pestanaActiva, setPestanaActiva] = useState<
    'reportes' | 'vehiculos' | 'qrs' | 'agenda' | 'estadisticas' | 'usuarios' | 'auditoria' | 'vistas_roles'
  >('reportes');

  const [vistaRolSeleccionada, setVistaRolSeleccionada] = useState<
    'resumen' | 'prevencion' | 'torre' | 'taller' | 'generador'
  >('resumen');

  const [busqueda, setBusqueda] = useState('');
  const [filtroTipoVehiculo, setFiltroTipoVehiculo] = useState('todos');

  const [reportesDiarios, setReportesDiarios] = useState<any[]>([]);
  const [vehiculos, setVehiculos] = useState<any[]>([]);
  const [citasTaller, setCitasTaller] = useState<any[]>([]);
  const [firmasDocumentos, setFirmasDocumentos] = useState<FirmaDocumento[]>([]);
  const [registrosAlcohol, setRegistrosAlcohol] = useState<RegistroAlcoholDrogas[]>([]);
  const [evidenciasProcedimiento, setEvidenciasProcedimiento] = useState<EvidenciaEvalProcedimiento[]>([]);
  const [evaluacionesEmergencia, setEvaluacionesEmergencia] = useState<EvaluacionEmergenciaRegistro[]>([]);
  const [reportesGPS, setReportesGPS] = useState<ReporteVelocidadGPS[]>([]);
  const [usuariosSistema, setUsuariosSistema] = useState<UsuarioPlataforma[]>([]);

  const [filtroRolUsuarios, setFiltroRolUsuarios] = useState<string>('todos');
  const [busquedaUsuario, setBusquedaUsuario] = useState<string>('');

  const [subPestanaPrevencion, setSubPestanaPrevencion] = useState<
    'planilla' | 'bloqueos_pvt' | 'documentos' | 'alcohol' | 'procedimientos' | 'emergencias' | 'nuevo_alcohol' | 'nuevo_procedimiento'
  >('planilla');

  const [modoTorre, setModoTorre] = useState<'historial' | 'cargar_gps'>('historial');
  const [modalFirmaPreview, setModalFirmaPreview] = useState<string | null>(null);

  const [isReadOnly, setIsReadOnly] = useState<boolean>(false);

  useEffect(() => {
    const verificarRolActual = async () => {
      const user = auth.currentUser;
      if (user) {
        try {
          const docSnap = await getDoc(doc(db, 'usuarios', user.uid));
          if (docSnap.exists()) {
            const rol = (docSnap.data().rol || '').toLowerCase().trim();
            setIsReadOnly(rol === 'admin_readonly' || rol.includes('readonly') || rol.includes('auditor'));
          }
        } catch (e) {
          console.error('Error al verificar permisos del usuario:', e);
        }
      }
    };
    verificarRolActual();
  }, []);

  useEffect(() => {
    const unsubReportes = onSnapshot(query(collection(db, 'reportes'), orderBy('fecha', 'desc')), (snap) => {
      setReportesDiarios(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    }, () => {});

    const unsubVehiculos = onSnapshot(collection(db, 'vehiculos'), (snap) => {
      setVehiculos(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    }, () => {});

    const unsubCitas = onSnapshot(query(collection(db, 'citas_taller'), orderBy('fecha', 'desc')), (snap) => {
      setCitasTaller(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    }, () => {});

    const unsubFirmas = onSnapshot(query(collection(db, 'firmas_documentos'), orderBy('creadoEn', 'desc')), (snap) => {
      setFirmasDocumentos(snap.docs.map((d) => ({ id: d.id, ...d.data() } as FirmaDocumento)));
    }, () => {});

    const unsubAlcohol = onSnapshot(query(collection(db, 'controles_alcohol_drogas'), orderBy('fechaControl', 'desc')), (snap) => {
      setRegistrosAlcohol(snap.docs.map((d) => ({ id: d.id, ...d.data() } as RegistroAlcoholDrogas)));
    }, () => {});

    const unsubProc = onSnapshot(query(collection(db, 'evaluaciones_procedimiento'), orderBy('fechaEvaluacion', 'desc')), (snap) => {
      setEvidenciasProcedimiento(snap.docs.map((d) => ({ id: d.id, ...d.data() } as EvidenciaEvalProcedimiento)));
    }, () => {});

    const unsubEmerg = onSnapshot(query(collection(db, 'evaluaciones_emergencia'), orderBy('creadoEn', 'desc')), (snap) => {
      setEvaluacionesEmergencia(snap.docs.map((d) => ({ id: d.id, ...d.data() } as EvaluacionEmergenciaRegistro)));
    }, () => {});

    const unsubGPS = onSnapshot(query(collection(db, 'reportes_gps_velocidad'), orderBy('fechaRecorrido', 'desc')), (snap) => {
      setReportesGPS(snap.docs.map((d) => ({ id: d.id, ...d.data() } as ReporteVelocidadGPS)));
    }, () => {});

    const unsubUsuarios = onSnapshot(collection(db, 'usuarios'), (snap) => {
      setUsuariosSistema(snap.docs.map((d) => ({ id: d.id, ...d.data() } as UsuarioPlataforma)));
    }, () => {});

    return () => {
      unsubReportes();
      unsubVehiculos();
      unsubCitas();
      unsubFirmas();
      unsubAlcohol();
      unsubProc();
      unsubEmerg();
      unsubGPS();
      unsubUsuarios();
    };
  }, []);

  const manejarCerrarSesion = async () => {
    try {
      const user = auth.currentUser;
      await addDoc(collection(db, 'historial_acciones'), {
        usuario: user?.email || 'Desconocido',
        rol: isReadOnly ? 'admin_readonly' : 'admin',
        accion: 'CIERRE_SESION',
        detalles: isReadOnly ? 'El administrador auditor cerro su sesion' : 'El administrador cerro su sesion',
        fecha: serverTimestamp()
      });
    } catch (e) {
      console.error('Error al guardar en el historial', e);
    }
    await signOut(auth);
    navigate('/login');
  };

  const handleGuardarAlcohol = async (nuevoRegistro: RegistroAlcoholDrogas) => {
    if (isReadOnly) return;
    const { id, ...datosSinId } = nuevoRegistro;
    await addDoc(collection(db, 'controles_alcohol_drogas'), {
      ...datosSinId,
      creadoEn: serverTimestamp()
    });
    setSubPestanaPrevencion('planilla');
  };

  const handleGuardarProcedimiento = async (nuevoRegistro: EvidenciaEvalProcedimiento) => {
    if (isReadOnly) return;
    const { id, ...datosSinId } = nuevoRegistro;
    await addDoc(collection(db, 'evaluaciones_procedimiento'), {
      ...datosSinId,
      creadoEn: serverTimestamp()
    });
    setSubPestanaPrevencion('procedimientos');
  };

  const handleGuardarReporteGPS = async (reporte: ReporteVelocidadGPS) => {
    if (isReadOnly) return;
    const { id, ...datosSinId } = reporte;
    await addDoc(collection(db, 'reportes_gps_velocidad'), {
      ...datosSinId,
      creadoEn: serverTimestamp()
    });
    setModoTorre('historial');
  };

  const totalExcesosGPS = reportesGPS.reduce((acc, r) => acc + (r.excesosVelocidadDetectados || 0), 0);
  const totalKmGPS = Math.round(reportesGPS.reduce((acc, r) => acc + (r.kilometrajeTotalKm || 0), 0));
  const velPromedioGPS = reportesGPS.length > 0
    ? Math.round((reportesGPS.reduce((acc, r) => acc + r.velocidadMediaKmh, 0) / reportesGPS.length) * 10) / 10
    : 0;

  const totalBloqueados = reportesDiarios.filter((r) => r.bloqueado).length;
  const citasPendientes = citasTaller.filter((c) => c.estado === 'pendiente').length;

  const usuariosFiltrados = usuariosSistema.filter((u) => {
    const rolTexto = (u.rol || '').toLowerCase();
    let cumpleRol = false;

    if (filtroRolUsuarios === 'todos') {
      cumpleRol = true;
    } else if (filtroRolUsuarios === 'generador') {
      cumpleRol = rolTexto.includes('generador') || rolTexto.includes('qr');
    } else if (filtroRolUsuarios === 'admin_readonly') {
      cumpleRol = rolTexto.includes('readonly') || rolTexto.includes('auditor');
    } else {
      cumpleRol = rolTexto.includes(filtroRolUsuarios.toLowerCase());
    }

    const queryStr = busquedaUsuario.toLowerCase();
    const cumpleBusqueda =
      !queryStr ||
      (u.nombre && u.nombre.toLowerCase().includes(queryStr)) ||
      (u.razonSocial && u.razonSocial.toLowerCase().includes(queryStr)) ||
      (u.email && u.email.toLowerCase().includes(queryStr));

    return cumpleRol && cumpleBusqueda;
  });

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 dark:bg-slate-950 dark:text-slate-100 antialiased overflow-x-hidden transition-colors">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6 lg:py-8 space-y-6">

        {isReadOnly && (
          <div className="bg-amber-50 border border-amber-300 text-amber-800 dark:bg-amber-500/15 dark:border-amber-400/35 dark:text-amber-200 px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-semibold text-center">
            Modo Solo Lectura (Auditor): Tienes acceso para visualizar toda la información de la plataforma, pero las funciones de creación, edición y eliminación están deshabilitadas.
          </div>
        )}

        <header className="bg-white border border-slate-200/90 dark:bg-slate-900/90 dark:border-white/10 rounded-3xl p-5 sm:p-6 shadow-sm dark:shadow-2xl relative overflow-hidden">
          <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-emerald-500 via-green-400 to-teal-500" />
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className="hidden sm:flex w-12 h-12 rounded-2xl bg-emerald-100 border border-emerald-200 text-emerald-700 dark:bg-emerald-500/15 dark:border-emerald-400/30 dark:text-emerald-400 items-center justify-center shrink-0 mt-1">
                <IconoEscudoAdmin className="w-6 h-6" />
              </div>
              <div>
                <span className="inline-block text-[10px] font-bold uppercase tracking-widest text-emerald-700 bg-emerald-50 border border-emerald-200 dark:text-emerald-300 dark:bg-emerald-500/15 px-3 py-1 rounded-full dark:border-emerald-400/30">
                  {isReadOnly ? 'Consola de Auditoría (Solo Lectura)' : 'Consola Central Multi-Rol'}
                </span>
                <h1 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold uppercase text-slate-900 dark:text-white mt-1.5 leading-none">
                  Panel de Control Administrador
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-medium mt-1">
                  Supervisión global de flota, operaciones, seguridad y telemática
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2.5 w-full xl:w-auto">
              <div className="flex-1 sm:min-w-[200px]">
                <input
                  type="text"
                  placeholder="Buscar patente (Ej: AB12)..."
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-slate-300 bg-slate-50 text-slate-900 placeholder-slate-400 focus:border-emerald-500 dark:border-slate-700 rounded-2xl dark:focus:border-emerald-400 focus:ring-2 focus:ring-emerald-500/20 focus:outline-none dark:bg-slate-950/80 dark:text-slate-100 dark:placeholder-slate-500 text-xs sm:text-sm transition-all"
                />
              </div>

              <select
                value={filtroTipoVehiculo}
                onChange={(e) => setFiltroTipoVehiculo(e.target.value)}
                className="py-2.5 px-3 border border-slate-300 bg-slate-50 text-slate-800 focus:border-emerald-500 dark:border-slate-700 rounded-2xl dark:focus:border-emerald-400 focus:outline-none dark:bg-slate-950/80 font-semibold text-xs sm:text-sm dark:text-slate-200 cursor-pointer shrink-0"
              >
                <option value="todos" className="bg-white dark:bg-slate-900">Todos los Tipos</option>
                <option value="Tracto camión" className="bg-white dark:bg-slate-900">Tracto camión</option>
                <option value="Semirremolque" className="bg-white dark:bg-slate-900">Semirremolque</option>
                <option value="Camioneta" className="bg-white dark:bg-slate-900">Camioneta</option>
              </select>

              <div className="flex items-center gap-2 shrink-0">
                {!isReadOnly && (
                  <Link
                    to="/generador"
                    className="flex-1 sm:flex-none text-center bg-gradient-to-r from-emerald-600 to-green-600 hover:from-emerald-500 hover:to-green-500 active:scale-[0.98] text-white font-bold py-2.5 px-4 rounded-2xl transition-all shadow-lg shadow-emerald-600/20 text-xs sm:text-sm whitespace-nowrap"
                  >
                    + Agregar Vehículo
                  </Link>
                )}
                <button
                  type="button"
                  onClick={manejarCerrarSesion}
                  className="flex-1 sm:flex-none text-center bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-700 dark:bg-white/[0.06] dark:hover:bg-white/[0.12] dark:border-white/10 active:scale-[0.98] dark:text-slate-200 font-bold py-2.5 px-4 rounded-2xl transition-all text-xs sm:text-sm whitespace-nowrap"
                >
                  Salir
                </button>
              </div>
            </div>
          </div>
        </header>

        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="bg-white border-slate-200 dark:bg-slate-900/90 p-4 sm:p-5 rounded-2xl border dark:border-white/10 border-t-2 border-t-emerald-500 shadow-xs">
            <span className="text-[10px] sm:text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Flota Total</span>
            <div className="font-display text-3xl sm:text-4xl font-bold text-slate-900 dark:text-white mt-1">{vehiculos.length}</div>
            <p className="text-[11px] text-slate-500 mt-0.5">Vehículos en plataforma</p>
          </div>

          <div className="bg-white border-slate-200 dark:bg-slate-900/90 p-4 sm:p-5 rounded-2xl border dark:border-white/10 border-t-2 border-t-rose-500 shadow-xs">
            <span className="text-[10px] sm:text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Bloqueos Checklists</span>
            <div className={`font-display text-3xl sm:text-4xl font-bold mt-1 ${totalBloqueados > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
              {totalBloqueados}
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5">Alertas críticas detectadas</p>
          </div>

          <div className="bg-white border-slate-200 dark:bg-slate-900/90 p-4 sm:p-5 rounded-2xl border dark:border-white/10 border-t-2 border-t-amber-500 shadow-xs">
            <span className="text-[10px] sm:text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Excesos GPS</span>
            <div className={`font-display text-3xl sm:text-4xl font-bold mt-1 ${totalExcesosGPS > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
              {totalExcesosGPS}
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5">{totalKmGPS.toLocaleString('es-CL')} km monitoreados</p>
          </div>

          <div className="bg-white border-slate-200 dark:bg-slate-900/90 p-4 sm:p-5 rounded-2xl border dark:border-white/10 border-t-2 border-t-orange-500 shadow-xs">
            <span className="text-[10px] sm:text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">OTs Taller Pendientes</span>
            <div className="font-display text-3xl sm:text-4xl font-bold text-orange-600 dark:text-orange-400 mt-1">{citasPendientes}</div>
            <p className="text-[11px] text-slate-500 mt-0.5">Ingresos en espera</p>
          </div>
        </section>

        <nav aria-label="Navegacion principal" className="bg-white border-slate-200 dark:bg-slate-900/90 p-2 rounded-2xl border dark:border-white/10 shadow-xs">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scroll-touch">
            {[
              { id: 'reportes', label: 'Historial' },
              { id: 'vehiculos', label: 'Flota' },
              { id: 'qrs', label: 'Códigos QR' },
              { id: 'agenda', label: 'Agenda Taller' },
              { id: 'estadisticas', label: 'Estadísticas' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setPestanaActiva(tab.id as any)}
                className={`px-4 sm:px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all whitespace-nowrap shrink-0 ${
                  pestanaActiva === tab.id
                    ? 'bg-emerald-600 text-white dark:bg-emerald-500 dark:text-slate-950 shadow-md shadow-emerald-600/20'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-white/[0.06]'
                }`}
              >
                {tab.label}
              </button>
            ))}

            <button
              type="button"
              onClick={() => setPestanaActiva('vistas_roles')}
              className={`px-4 sm:px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                pestanaActiva === 'vistas_roles'
                  ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-md shadow-emerald-600/25'
                  : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:hover:bg-emerald-500/20 dark:border-emerald-400/25'
              }`}
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 10h16M4 14h16M4 18h16" />
              </svg>
              Visor de Vistas por Rol
            </button>

            <button
              type="button"
              onClick={() => setPestanaActiva('usuarios')}
              className={`px-4 sm:px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all whitespace-nowrap shrink-0 ${
                pestanaActiva === 'usuarios'
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-white/[0.06]'
              }`}
            >
              Usuarios
            </button>
            <button
              type="button"
              onClick={() => setPestanaActiva('auditoria')}
              className={`px-4 sm:px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all whitespace-nowrap shrink-0 ${
                pestanaActiva === 'auditoria'
                  ? 'bg-slate-700 text-white'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-white/[0.06]'
              }`}
            >
              Auditoría
            </button>
          </div>
        </nav>

        <main className="space-y-6 w-full">
          {pestanaActiva === 'reportes' && (
            <TabReportes busqueda={busqueda} filtroTipoVehiculo={filtroTipoVehiculo} />
          )}
          {pestanaActiva === 'vehiculos' && (
            <TabFlota busqueda={busqueda} filtroTipoVehiculo={filtroTipoVehiculo} readOnly={isReadOnly} />
          )}
          {pestanaActiva === 'qrs' && (
            <TabQRs busqueda={busqueda} filtroTipoVehiculo={filtroTipoVehiculo} />
          )}
          {pestanaActiva === 'agenda' && <TabAgenda />}
          {pestanaActiva === 'estadisticas' && <TabEstadisticas />}
          {pestanaActiva === 'usuarios' && <TabUsuarios readOnly={isReadOnly} />}
          {pestanaActiva === 'auditoria' && <TabAuditoria />}

          {pestanaActiva === 'vistas_roles' && (
            <div className="space-y-6">
              <div className="bg-white border-slate-200 dark:bg-slate-900/90 p-4 sm:p-6 rounded-3xl border dark:border-white/10 shadow-sm dark:shadow-xl space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-white/10 pb-3">
                  <div>
                    <h2 className="font-display text-xl sm:text-2xl font-bold uppercase text-slate-900 dark:text-white">
                      Explorador de Vistas de Módulos
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Selecciona desde la lista qué vista operativa deseas inspeccionar o gestionar directamente.
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <label htmlFor="select-vista-rol" className="text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-widest shrink-0">
                      Vista activa:
                    </label>
                    <select
                      id="select-vista-rol"
                      value={vistaRolSeleccionada}
                      onChange={(e) => setVistaRolSeleccionada(e.target.value as any)}
                      className="px-4 py-2 bg-emerald-50 border-emerald-300 text-emerald-900 dark:bg-emerald-500/15 border dark:border-emerald-400/35 dark:text-emerald-200 font-bold text-xs sm:text-sm rounded-xl focus:border-emerald-500 focus:outline-none cursor-pointer"
                    >
                      <option value="resumen" className="bg-white dark:bg-slate-900">Resumen General y Usuarios</option>
                      <option value="torre" className="bg-white dark:bg-slate-900">Torre de Control (Telemática GPS)</option>
                      <option value="prevencion" className="bg-white dark:bg-slate-900">Prevención de Riesgos (Fatiga PVT y Alcohol)</option>
                      <option value="taller" className="bg-white dark:bg-slate-900">Taller Mecánico (Mantenimiento y OTs)</option>
                      <option value="generador" className="bg-white dark:bg-slate-900">Generador QR (Ingreso de Vehículos)</option>
                    </select>
                  </div>
                </div>
              </div>

              {vistaRolSeleccionada === 'resumen' && (
                <div className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="bg-white border-slate-200 dark:bg-slate-900/90 p-5 rounded-3xl border dark:border-white/10 shadow-sm space-y-2">
                      <div className="flex justify-between items-center">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-700 bg-indigo-50 border-indigo-200 dark:text-indigo-300 dark:bg-indigo-500/15 border dark:border-indigo-400/30 px-2.5 py-1 rounded-lg">Torre de Control</span>
                        <button type="button" onClick={() => setVistaRolSeleccionada('torre')} className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline">Ir a vista</button>
                      </div>
                      <div className="font-display text-3xl font-bold text-slate-900 dark:text-white">{reportesGPS.length}</div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">Recorridos telemétricos registrados</p>
                    </div>

                    <div className="bg-white border-slate-200 dark:bg-slate-900/90 p-5 rounded-3xl border dark:border-white/10 shadow-sm space-y-2">
                      <div className="flex justify-between items-center">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-amber-800 bg-amber-50 border-amber-200 dark:text-amber-300 dark:bg-amber-500/15 border dark:border-amber-400/30 px-2.5 py-1 rounded-lg">Prevención</span>
                        <button type="button" onClick={() => setVistaRolSeleccionada('prevencion')} className="text-xs font-bold text-amber-700 dark:text-amber-400 hover:underline">Ir a vista</button>
                      </div>
                      <div className="font-display text-3xl font-bold text-slate-900 dark:text-white">{registrosAlcohol.length + evidenciasProcedimiento.length}</div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">Controles preventivos efectuados</p>
                    </div>

                    <div className="bg-white border-slate-200 dark:bg-slate-900/90 p-5 rounded-3xl border dark:border-white/10 shadow-sm space-y-2">
                      <div className="flex justify-between items-center">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-orange-800 bg-orange-50 border-orange-200 dark:text-orange-300 dark:bg-orange-500/15 border dark:border-orange-400/30 px-2.5 py-1 rounded-lg">Taller Mecánico</span>
                        <button type="button" onClick={() => setVistaRolSeleccionada('taller')} className="text-xs font-bold text-orange-600 dark:text-orange-400 hover:underline">Ir a vista</button>
                      </div>
                      <div className="font-display text-3xl font-bold text-slate-900 dark:text-white">{citasTaller.length}</div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">Órdenes de trabajo en sistema</p>
                    </div>

                    <div className="bg-white border-slate-200 dark:bg-slate-900/90 p-5 rounded-3xl border dark:border-white/10 shadow-sm space-y-2">
                      <div className="flex justify-between items-center">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 border-emerald-200 dark:text-emerald-300 dark:bg-emerald-500/15 border dark:border-emerald-400/30 px-2.5 py-1 rounded-lg">Generador QR</span>
                        <button type="button" onClick={() => setVistaRolSeleccionada('generador')} className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline">Ir a vista</button>
                      </div>
                      <div className="font-display text-3xl font-bold text-slate-900 dark:text-white">{vehiculos.length}</div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">Vehículos con pauta QR activa</p>
                    </div>
                  </div>

                  <div className="bg-white border-slate-200 dark:bg-slate-900/90 p-5 rounded-3xl border dark:border-white/10 shadow-sm dark:shadow-xl space-y-4">
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b border-slate-200 dark:border-white/10 pb-3">
                      <div>
                        <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                          Directorio de Usuarios de las Vistas y Módulos
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Visualiza los usuarios registrados en cada área operativa (Taller, Prevención, Torre, Generador QR y Auditor).
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                        <input
                          type="text"
                          placeholder="Buscar usuario o correo..."
                          value={busquedaUsuario}
                          onChange={(e) => setBusquedaUsuario(e.target.value)}
                          className="px-3 py-1.5 bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400 dark:bg-slate-950/80 border dark:border-slate-700 rounded-xl text-xs dark:text-slate-100 dark:placeholder-slate-500 focus:border-emerald-500 focus:outline-none w-full sm:w-48"
                        />
                        <select
                          value={filtroRolUsuarios}
                          onChange={(e) => setFiltroRolUsuarios(e.target.value)}
                          className="px-3 py-1.5 bg-slate-50 border-slate-300 text-slate-800 dark:bg-slate-950/80 border dark:border-slate-700 rounded-xl text-xs font-bold dark:text-slate-200 cursor-pointer"
                        >
                          <option value="todos" className="bg-white dark:bg-slate-900">Todos los Roles</option>
                          <option value="taller" className="bg-white dark:bg-slate-900">Taller Mecánico</option>
                          <option value="prevencion" className="bg-white dark:bg-slate-900">Prevención de Riesgos</option>
                          <option value="torre" className="bg-white dark:bg-slate-900">Torre de Control</option>
                          <option value="generador" className="bg-white dark:bg-slate-900">Generador QR</option>
                          <option value="admin_readonly" className="bg-white dark:bg-slate-900">Admin Solo Lectura</option>
                        </select>
                      </div>
                    </div>

                    <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-white/10">
                      <table className="w-full text-left text-xs min-w-[600px]">
                        <thead className="bg-slate-100 text-slate-600 dark:bg-slate-950/90 dark:text-slate-400 uppercase text-[10px] tracking-widest">
                          <tr>
                            <th className="p-3">Nombre / Identificador</th>
                            <th className="p-3">Correo Electrónico</th>
                            <th className="p-3">Rol Asignado</th>
                            <th className="p-3">Estado</th>
                            <th className="p-3 text-center">Acceso Rápido</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 dark:divide-white/[0.06]">
                          {usuariosFiltrados.length === 0 ? (
                            <tr>
                              <td colSpan={5} className="p-4 text-center text-slate-500">
                                No se encontraron usuarios para los filtros seleccionados.
                              </td>
                            </tr>
                          ) : (
                            usuariosFiltrados.map((u) => {
                              const rolTexto = (u.rol || 'Sin Rol').toLowerCase();
                              return (
                                <tr key={u.id} className="hover:bg-slate-50 dark:hover:bg-white/[0.03]">
                                  <td className="p-3 font-bold text-slate-900 dark:text-slate-100">{u.razonSocial || u.nombre || 'Usuario sin nombre'}</td>
                                  <td className="p-3 font-mono text-slate-600 dark:text-slate-400">{u.email || 'N/A'}</td>
                                  <td className="p-3">
                                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${
                                      rolTexto.includes('readonly')
                                        ? 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-400/30'
                                        : 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-white/[0.06] dark:text-slate-300 dark:border-white/10'
                                    }`}>
                                      {u.rol === 'admin_readonly' ? 'Admin Solo Lectura' : (u.rol || 'Sin Rol')}
                                    </span>
                                  </td>
                                  <td className="p-3">
                                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                                      u.activo !== false
                                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-400/30'
                                        : 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-400/30'
                                    }`}>
                                      {u.activo !== false ? 'ACTIVO' : 'INACTIVO'}
                                    </span>
                                  </td>
                                  <td className="p-3 text-center">
                                    {rolTexto.includes('taller') && (
                                      <button onClick={() => setVistaRolSeleccionada('taller')} className="text-orange-600 dark:text-orange-400 hover:underline font-bold text-[11px]">Ver Taller</button>
                                    )}
                                    {rolTexto.includes('prevencion') && (
                                      <button onClick={() => setVistaRolSeleccionada('prevencion')} className="text-amber-700 dark:text-amber-400 hover:underline font-bold text-[11px]">Ver Prevención</button>
                                    )}
                                    {rolTexto.includes('torre') && (
                                      <button onClick={() => setVistaRolSeleccionada('torre')} className="text-indigo-600 dark:text-indigo-400 hover:underline font-bold text-[11px]">Ver Torre</button>
                                    )}
                                    {(rolTexto.includes('generador') || rolTexto.includes('qr')) && (
                                      <button onClick={() => setVistaRolSeleccionada('generador')} className="text-emerald-600 dark:text-emerald-400 hover:underline font-bold text-[11px]">Ver Generador</button>
                                    )}
                                    {!rolTexto.includes('taller') && !rolTexto.includes('prevencion') && !rolTexto.includes('torre') && !rolTexto.includes('generador') && !rolTexto.includes('qr') && (
                                      <span className="text-slate-400 dark:text-slate-500 text-[11px]">General</span>
                                    )}
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {vistaRolSeleccionada === 'torre' && (
                <div className="space-y-6">
                  <div className="bg-white border-slate-200 dark:bg-slate-900/90 p-4 sm:p-6 rounded-3xl border dark:border-white/10 shadow-sm">
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b border-slate-200 dark:border-white/10 pb-4 mb-4">
                      <div>
                        <h3 className="font-display text-xl font-bold uppercase text-slate-900 dark:text-white">
                          Vista de Torre de Control (Monitoreo Telemático)
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Revisión de velocidades, excesos de velocidad y carga de telemetría GPS.
                        </p>
                      </div>
                      {!isReadOnly && (
                        <button
                          type="button"
                          onClick={() => setModoTorre(modoTorre === 'historial' ? 'cargar_gps' : 'historial')}
                          className="px-4 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 rounded-xl shadow-sm transition-all"
                        >
                          {modoTorre === 'historial' ? '+ Cargar Archivo GPS' : 'Ver Historial GPS'}
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-2">
                      <div className="bg-slate-50 border-slate-200 dark:bg-slate-950/70 p-3.5 rounded-2xl border dark:border-white/10">
                        <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Velocidad Promedio</span>
                        <div className="font-display text-2xl font-bold text-slate-900 dark:text-white mt-0.5">{velPromedioGPS} km/h</div>
                      </div>
                      <div className="bg-slate-50 border-slate-200 dark:bg-slate-950/70 p-3.5 rounded-2xl border dark:border-white/10">
                        <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Excesos Detectados</span>
                        <div className={`font-display text-2xl font-bold mt-0.5 ${totalExcesosGPS > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                          {totalExcesosGPS}
                        </div>
                      </div>
                      <div className="bg-slate-50 border-slate-200 dark:bg-slate-950/70 p-3.5 rounded-2xl border dark:border-white/10">
                        <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Distancia GPS</span>
                        <div className="font-display text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">{totalKmGPS} km</div>
                      </div>
                    </div>
                  </div>

                  {modoTorre === 'cargar_gps' && !isReadOnly ? (
                    <div className="bg-white border-slate-200 dark:bg-slate-900/90 rounded-3xl border dark:border-white/10 p-4 sm:p-6 shadow-sm">
                      <ModuloTorreControl
                        usuarioUid={auth.currentUser?.uid || 'admin-uid'}
                        usuarioNombre={auth.currentUser?.email || 'Administrador'}
                        onGuardarReporte={handleGuardarReporteGPS}
                      />
                    </div>
                  ) : (
                    <div className="bg-white border-slate-200 dark:bg-slate-900/90 rounded-3xl border dark:border-white/10 p-4 sm:p-6 shadow-sm">
                      <h4 className="text-xs font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400 mb-3">
                        Historial Telemático GPS
                      </h4>
                      <div className="w-full overflow-x-auto rounded-xl border border-slate-200 dark:border-white/10">
                        <table className="w-full text-left text-xs min-w-[680px]">
                          <thead className="bg-slate-100 text-slate-600 dark:bg-slate-950/90 dark:text-slate-400 uppercase text-[10px] tracking-widest">
                            <tr>
                              <th className="p-3">Patente</th>
                              <th className="p-3">Conductor</th>
                              <th className="p-3">Ruta</th>
                              <th className="p-3">Vel. Media</th>
                              <th className="p-3">Vel. Máxima</th>
                              <th className="p-3">Excesos</th>
                              <th className="p-3">Fecha</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200 dark:divide-white/[0.06]">
                            {reportesGPS.length === 0 ? (
                              <tr><td colSpan={7} className="p-4 text-center text-slate-500">Sin reportes telemáticos registrados.</td></tr>
                            ) : (
                              reportesGPS.map((r) => (
                                <tr key={r.id} className="hover:bg-slate-50 dark:hover:bg-white/[0.03]">
                                  <td className="p-3 font-plate font-bold text-slate-900 dark:text-white">{r.vehiculoPatente}</td>
                                  <td className="p-3 text-slate-700 dark:text-slate-200">{r.conductorNombre || 'Sin asignar'}</td>
                                  <td className="p-3 text-slate-500 dark:text-slate-400">{r.origen} → {r.destino}</td>
                                  <td className="p-3 font-mono text-slate-700 dark:text-slate-300">{r.velocidadMediaKmh} km/h</td>
                                  <td className="p-3 font-mono font-bold text-slate-900 dark:text-white">{r.velocidadMaximaKmh} km/h</td>
                                  <td className="p-3">
                                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                                      (r.excesosVelocidadDetectados || 0) > 0
                                        ? 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-400/30'
                                        : 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-400/30'
                                    }`}>
                                      {r.excesosVelocidadDetectados || 0}
                                    </span>
                                  </td>
                                  <td className="p-3 text-slate-500 dark:text-slate-400">{r.fechaRecorrido}</td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {vistaRolSeleccionada === 'prevencion' && (
                <div className="space-y-6">
                  <div className="bg-white border-slate-200 dark:bg-slate-900/90 p-4 sm:p-6 rounded-3xl border dark:border-white/10 shadow-sm space-y-4">
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b border-slate-200 dark:border-white/10 pb-3">
                      <div>
                        <h3 className="font-display text-xl font-bold uppercase text-slate-900 dark:text-white">
                          Vista de Prevención de Riesgos y Seguridad
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Planilla de drogas (30d + Excel), reposos PVT, alcotest, narcotest y firmas.
                        </p>
                      </div>
                      {!isReadOnly && (
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => setSubPestanaPrevencion('nuevo_alcohol')}
                            className="px-3.5 py-1.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 rounded-xl"
                          >
                            + Control Alcohol/Drogas
                          </button>
                          <button
                            type="button"
                            onClick={() => setSubPestanaPrevencion('nuevo_procedimiento')}
                            className="px-3.5 py-1.5 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 border-slate-300 dark:text-white dark:bg-white/10 dark:hover:bg-white/20 border dark:border-white/15 rounded-xl"
                          >
                            + Evidencia Procedimiento
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-2 overflow-x-auto pb-1 scroll-touch">
                      {[
                        { id: 'planilla', label: 'Planilla Tests (30d + Excel)' },
                        { id: 'bloqueos_pvt', label: 'Reposos PVT' },
                        { id: 'documentos', label: `Firmas (${firmasDocumentos.length})` },
                        { id: 'alcohol', label: `Alcohol/Drogas (${registrosAlcohol.length})` },
                        { id: 'procedimientos', label: `Procedimientos (${evidenciasProcedimiento.length})` },
                        { id: 'emergencias', label: `Emergencias (${evaluacionesEmergencia.length})` },
                      ].map((sub) => (
                        <button
                          key={sub.id}
                          type="button"
                          onClick={() => setSubPestanaPrevencion(sub.id as any)}
                          className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                            subPestanaPrevencion === sub.id
                              ? 'bg-emerald-600 text-white dark:bg-emerald-500 dark:text-slate-950 shadow-sm'
                              : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-white/[0.05] dark:text-slate-300 dark:hover:bg-white/[0.1]'
                          }`}
                        >
                          {sub.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {subPestanaPrevencion === 'planilla' && (
                    <PlanillaControlesDrogas controles={registrosAlcohol} />
                  )}

                  {subPestanaPrevencion === 'bloqueos_pvt' && (
                    <TablaBloqueosPVT permitirLiberar={!isReadOnly} />
                  )}

                  {subPestanaPrevencion === 'nuevo_alcohol' && !isReadOnly && (
                    <div className="bg-white border-slate-200 dark:bg-slate-900/90 rounded-3xl border dark:border-white/10 p-4 sm:p-6 shadow-sm">
                      <FormAlcoholDrogas
                        evaluadorUid={auth.currentUser?.uid || 'admin-uid'}
                        evaluadorNombre={auth.currentUser?.email || 'Administrador'}
                        onGuardar={handleGuardarAlcohol}
                      />
                    </div>
                  )}

                  {subPestanaPrevencion === 'nuevo_procedimiento' && !isReadOnly && (
                    <div className="bg-white border-slate-200 dark:bg-slate-900/90 rounded-3xl border dark:border-white/10 p-4 sm:p-6 shadow-sm">
                      <FormEvidenciaProcedimiento
                        evaluadorUid={auth.currentUser?.uid || 'admin-uid'}
                        evaluadorNombre={auth.currentUser?.email || 'Administrador'}
                        onGuardar={handleGuardarProcedimiento}
                      />
                    </div>
                  )}

                  {subPestanaPrevencion === 'documentos' && (
                    <div className="bg-white border-slate-200 dark:bg-slate-900/90 rounded-3xl border dark:border-white/10 p-4 sm:p-6 shadow-sm">
                      <h4 className="text-xs font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400 mb-3">Firmas de Documentos Registradas</h4>
                      <div className="w-full overflow-x-auto rounded-xl border border-slate-200 dark:border-white/10">
                        <table className="w-full text-left text-xs min-w-[650px]">
                          <thead className="bg-slate-100 text-slate-600 dark:bg-slate-950/90 dark:text-slate-400 uppercase text-[10px] tracking-widest">
                            <tr>
                              <th className="p-3">Conductor</th>
                              <th className="p-3">RUT</th>
                              <th className="p-3">Documento</th>
                              <th className="p-3">Fecha</th>
                              <th className="p-3 text-center">Firma</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200 dark:divide-white/[0.06]">
                            {firmasDocumentos.length === 0 ? (
                              <tr><td colSpan={5} className="p-4 text-center text-slate-500">Sin firmas registradas.</td></tr>
                            ) : (
                              firmasDocumentos.map((f) => (
                                <tr key={f.id} className="hover:bg-slate-50 dark:hover:bg-white/[0.03]">
                                  <td className="p-3 font-bold text-slate-900 dark:text-slate-100">{f.conductorNombre}</td>
                                  <td className="p-3 font-mono text-slate-600 dark:text-slate-300">{f.conductorRut}</td>
                                  <td className="p-3 font-semibold text-emerald-700 dark:text-emerald-300">{SAFETY_DOCUMENTS[f.documentoId]?.titulo}</td>
                                  <td className="p-3 text-slate-500 dark:text-slate-400">
                                    {f.creadoEn?.toDate
                                      ? f.creadoEn.toDate().toLocaleString('es-CL')
                                      : new Date(f.fechaLectura).toLocaleString('es-CL')}
                                  </td>
                                  <td className="p-3 text-center">
                                    {f.firmaBase64 && (
                                      <button
                                        type="button"
                                        onClick={() => setModalFirmaPreview(f.firmaBase64)}
                                        className="px-2.5 py-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border-emerald-200 dark:text-emerald-300 dark:bg-emerald-500/15 dark:hover:bg-emerald-500/25 rounded-lg border dark:border-emerald-400/30"
                                      >
                                        Ver
                                      </button>
                                    )}
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {subPestanaPrevencion === 'alcohol' && (
                    <div className="bg-white border-slate-200 dark:bg-slate-900/90 rounded-3xl border dark:border-white/10 p-4 sm:p-6 shadow-sm">
                      <h4 className="text-xs font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400 mb-3">Controles de Alcohol y Drogas</h4>
                      <div className="w-full overflow-x-auto rounded-xl border border-slate-200 dark:border-white/10">
                        <table className="w-full text-left text-xs min-w-[650px]">
                          <thead className="bg-slate-100 text-slate-600 dark:bg-slate-950/90 dark:text-slate-400 uppercase text-[10px] tracking-widest">
                            <tr>
                              <th className="p-3">Conductor</th>
                              <th className="p-3">RUT</th>
                              <th className="p-3">Control</th>
                              <th className="p-3">Resultado</th>
                              <th className="p-3">Fecha</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200 dark:divide-white/[0.06]">
                            {registrosAlcohol.length === 0 ? (
                              <tr><td colSpan={5} className="p-4 text-center text-slate-500">No hay controles registrados.</td></tr>
                            ) : (
                              registrosAlcohol.map((a) => (
                                <tr key={a.id} className="hover:bg-slate-50 dark:hover:bg-white/[0.03]">
                                  <td className="p-3 font-bold text-slate-900 dark:text-slate-100">{a.conductorNombre}</td>
                                  <td className="p-3 font-mono text-slate-600 dark:text-slate-300">{a.conductorRut}</td>
                                  <td className="p-3 uppercase text-slate-700 dark:text-slate-300">{a.tipoExamen}</td>
                                  <td className="p-3">
                                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                                      a.resultado === 'negativo'
                                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-400/30'
                                        : 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-400/30'
                                    }`}>
                                      {a.resultado.toUpperCase()}
                                    </span>
                                  </td>
                                  <td className="p-3 text-slate-500 dark:text-slate-400">{a.fechaControl}</td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {subPestanaPrevencion === 'procedimientos' && (
                    <div className="bg-white border-slate-200 dark:bg-slate-900/90 rounded-3xl border dark:border-white/10 p-4 sm:p-6 shadow-sm">
                      <h4 className="text-xs font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400 mb-3">Evaluaciones de Procedimiento</h4>
                      <div className="w-full overflow-x-auto rounded-xl border border-slate-200 dark:border-white/10">
                        <table className="w-full text-left text-xs min-w-[650px]">
                          <thead className="bg-slate-100 text-slate-600 dark:bg-slate-950/90 dark:text-slate-400 uppercase text-[10px] tracking-widest">
                            <tr>
                              <th className="p-3">Conductor</th>
                              <th className="p-3">Procedimiento</th>
                              <th className="p-3">Resultado</th>
                              <th className="p-3">Fecha</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200 dark:divide-white/[0.06]">
                            {evidenciasProcedimiento.length === 0 ? (
                              <tr><td colSpan={4} className="p-4 text-center text-slate-500">Sin procedimientos registrados.</td></tr>
                            ) : (
                              evidenciasProcedimiento.map((p) => (
                                <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-white/[0.03]">
                                  <td className="p-3 font-bold text-slate-900 dark:text-slate-100">{p.conductorNombre}</td>
                                  <td className="p-3 text-slate-700 dark:text-slate-300">Evaluación de procedimiento</td>
                                  <td className="p-3">
                                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                                      p.aprobado
                                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-400/30'
                                        : 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-400/30'
                                    }`}>
                                      {p.aprobado ? 'APROBADO' : 'OBSERVADO'}
                                    </span>
                                  </td>
                                  <td className="p-3 text-slate-500 dark:text-slate-400">{p.fechaEvaluacion}</td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {subPestanaPrevencion === 'emergencias' && (
                    <div className="bg-white border-slate-200 dark:bg-slate-900/90 rounded-3xl border dark:border-white/10 p-4 sm:p-6 shadow-sm">
                      <h4 className="text-xs font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400 mb-3">Checklists de Emergencia</h4>
                      <div className="w-full overflow-x-auto rounded-xl border border-slate-200 dark:border-white/10">
                        <table className="w-full text-left text-xs min-w-[650px]">
                          <thead className="bg-slate-100 text-slate-600 dark:bg-slate-950/90 dark:text-slate-400 uppercase text-[10px] tracking-widest">
                            <tr>
                              <th className="p-3">Patente</th>
                              <th className="p-3">Conductor</th>
                              <th className="p-3">Estado</th>
                              <th className="p-3">Fecha</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200 dark:divide-white/[0.06]">
                            {evaluacionesEmergencia.length === 0 ? (
                              <tr><td colSpan={4} className="p-4 text-center text-slate-500">Sin checklists de emergencia registrados.</td></tr>
                            ) : (
                              evaluacionesEmergencia.map((e) => (
                                <tr key={e.id} className="hover:bg-slate-50 dark:hover:bg-white/[0.03]">
                                  <td className="p-3 font-plate font-bold text-slate-900 dark:text-white">{e.patente}</td>
                                  <td className="p-3 text-slate-700 dark:text-slate-200">{e.conductorNombre || 'Conductor'}</td>
                                  <td className="p-3">
                                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                                      e.aprobado
                                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-400/30'
                                        : 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-400/30'
                                    }`}>
                                      {e.aprobado ? 'OPERATIVO' : 'CRÍTICO'}
                                    </span>
                                  </td>
                                  <td className="p-3 text-slate-500 dark:text-slate-400">
                                    {e.creadoEn?.toDate
                                      ? e.creadoEn.toDate().toLocaleString('es-CL')
                                      : new Date(e.fecha).toLocaleString('es-CL')}
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {vistaRolSeleccionada === 'taller' && (
                <div className="bg-white border-slate-200 dark:bg-slate-900/90 rounded-3xl border dark:border-white/10 p-2 sm:p-4 shadow-sm">
                  <div className="p-3 border-b border-slate-200 dark:border-white/10 mb-4 flex justify-between items-center">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-orange-700 bg-orange-50 border-orange-200 dark:text-orange-300 dark:bg-orange-500/15 px-3 py-1 rounded-full border dark:border-orange-400/30">
                      Entorno de Trabajo de Taller y OTs {isReadOnly && '(Modo Consulta)'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setVistaRolSeleccionada('resumen')}
                      className="text-xs font-bold text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                    >
                      Cerrar Vista ✕
                    </button>
                  </div>
                  <DashboardTaller />
                </div>
              )}

              {vistaRolSeleccionada === 'generador' && (
                <div className="bg-white border-slate-200 dark:bg-slate-900/90 rounded-3xl border dark:border-white/10 p-2 sm:p-4 shadow-sm">
                  <div className="p-3 border-b border-slate-200 dark:border-white/10 mb-4 flex justify-between items-center">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 border-emerald-200 dark:text-emerald-300 dark:bg-emerald-500/15 px-3 py-1 rounded-full border dark:border-emerald-400/30">
                      Entorno de Creación de Vehículos y Códigos QR {isReadOnly && '(Modo Consulta)'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setVistaRolSeleccionada('resumen')}
                      className="text-xs font-bold text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                    >
                      Cerrar Vista ✕
                    </button>
                  </div>
                  <GeneradorQR />
                </div>
              )}

            </div>
          )}
        </main>

        {modalFirmaPreview && (
          <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="glass-card rounded-3xl max-w-sm w-full p-5 space-y-4">
              <div className="flex justify-between items-center border-b border-slate-200 dark:border-white/10 pb-2">
                <h4 className="text-xs font-bold uppercase tracking-widest text-slate-700 dark:text-slate-300">Firma Registrada</h4>
                <button
                  type="button"
                  onClick={() => setModalFirmaPreview(null)}
                  className="text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white text-sm font-bold"
                >
                  ✕
                </button>
              </div>
              <div className="border border-slate-200 dark:border-white/10 rounded-2xl bg-white p-3 flex items-center justify-center">
                <img src={modalFirmaPreview} alt="Firma Conductor" className="max-h-48 object-contain" />
              </div>
              <button
                type="button"
                onClick={() => setModalFirmaPreview(null)}
                className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white dark:bg-white/10 dark:hover:bg-white/20 rounded-xl text-xs font-bold uppercase tracking-wider"
              >
                Cerrar
              </button>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}