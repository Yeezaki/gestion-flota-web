import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { doc, getDoc, addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { LOGO_BASE64 } from '../constants';
import { IconoLlaveTaller, IconoEscudoAdmin } from '../components/common/RoleIcons';

const ETIQUETA_PROYECTO = 'flota_app';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(false);
  const [mostrarPassword, setMostrarPassword] = useState(false);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const destino = (searchParams.get('destino') || '').toLowerCase().trim();

  const esTaller = destino === 'taller';
  const esAdmin = destino === 'admin';

  const manejarLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setCargando(true);

    try {
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      const user = userCredential.user;

      try {
        const userDocRef = doc(db, 'usuarios', user.uid);
        const userDocSnap = await getDoc(userDocRef);

        if (userDocSnap.exists()) {
          const data = userDocSnap.data();

          if (data.activo === false) {
            await signOut(auth);
            setError('Acceso deshabilitado: Tu cuenta se encuentra inactiva.');
            setCargando(false);
            return;
          }

          if (data.proyecto && data.proyecto !== ETIQUETA_PROYECTO) {
            await signOut(auth);
            setError('Acceso denegado: Esta cuenta pertenece a otra plataforma.');
            setCargando(false);
            return;
          }

          const rol = (data.rol || '').toLowerCase().trim();

          try {
            await addDoc(collection(db, 'historial_acciones'), {
              usuario: user.email || 'Desconocido',
              rol: rol || 'sin_rol',
              accion: 'INICIO_SESION',
              detalles: rol === 'admin_readonly' ? 'Ingreso de auditor (solo lectura)' : 'Ingreso al sistema',
              fecha: serverTimestamp()
            });
          } catch (historialErr) {
            console.error('Error al registrar historial de login:', historialErr);
          }

          if (destino === 'taller' && (rol === 'taller' || rol === 'admin')) {
            navigate('/taller');
            return;
          }
          if (destino === 'admin' && (rol === 'admin' || rol === 'admin_readonly' || rol === 'auditor')) {
            navigate('/admin');
            return;
          }

          if (rol === 'admin' || rol === 'admin_readonly' || rol === 'auditor') {
            navigate('/admin');
          } else if (rol === 'taller') {
            navigate('/taller');
          } else if (rol === 'generador_qr' || rol === 'generador') {
            navigate('/panel-generador');
          } else if (rol === 'prevencion' || rol === 'prevencion_riesgo') {
            navigate('/prevencion');
          } else if (rol === 'torre' || rol === 'torre_control') {
            navigate('/torre-control');
          } else {
            navigate('/admin');
          }
        } else {
          navigate(destino === 'taller' ? '/taller' : '/admin');
        }
      } catch (firestoreErr) {
        console.error(firestoreErr);
        navigate(destino === 'taller' ? '/taller' : '/admin');
      }
    } catch {
      setError('Credenciales incorrectas. Verifica tu correo y contraseña.');
    } finally {
      setCargando(false);
    }
  };

  const barraSuperior = esTaller
    ? 'from-orange-500 via-amber-400 to-orange-600'
    : esAdmin
    ? 'from-violet-500 via-indigo-400 to-violet-600'
    : 'from-emerald-500 via-green-400 to-teal-500';

  const badgeEstilo = esTaller
    ? 'bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-500/15 dark:text-orange-300 dark:border-orange-500/30'
    : esAdmin
    ? 'bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-500/15 dark:text-violet-300 dark:border-violet-500/30'
    : 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30';

  const botonEstilo = esTaller
    ? 'from-orange-500 to-amber-500 hover:from-orange-400 hover:to-amber-400 shadow-orange-500/25'
    : esAdmin
    ? 'from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 shadow-violet-500/25'
    : 'from-emerald-600 to-green-600 hover:from-emerald-500 hover:to-green-500 shadow-emerald-600/25';

  return (
    <div
      className="min-h-screen bg-cover bg-center bg-fixed bg-no-repeat flex items-center justify-center p-4 sm:p-6 relative"
      style={{ backgroundImage: "url('/fondo-conductor.jpg')" }}
    >
      <div className="fixed inset-0 bg-gradient-to-b from-slate-900/40 via-slate-900/50 to-slate-950/75 dark:from-slate-950/75 dark:via-slate-950/80 dark:to-slate-950/95 backdrop-blur-xs transition-colors" />

      <div className="relative z-10 w-full max-w-md glass-card rounded-3xl overflow-hidden animate-fade-in">
        <div className={`h-1.5 w-full bg-gradient-to-r ${barraSuperior}`} />

        <div className="p-6 sm:p-9">
          <div className="text-center mb-8">
            <div className="inline-flex p-3 bg-white rounded-2xl shadow-md border border-slate-200/80 dark:border-white/10 mb-4">
              <img
                src={LOGO_BASE64 || '/logo.webp'}
                alt="Logo Institucional"
                className="h-12 sm:h-14 object-contain"
              />
            </div>

            <div className="flex justify-center">
              <span className={`inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest px-3 py-1 rounded-full border ${badgeEstilo}`}>
                {esTaller && <IconoLlaveTaller className="w-3.5 h-3.5" />}
                {esAdmin && <IconoEscudoAdmin className="w-3.5 h-3.5" />}
                {esTaller ? 'Acceso a Taller' : esAdmin ? 'Acceso Administración' : 'Plataforma Central'}
              </span>
            </div>

            <h1 className="font-display text-3xl sm:text-4xl font-bold uppercase text-slate-900 dark:text-white mt-3 leading-none">
              Control de Acceso
            </h1>
            <p className="text-slate-600 dark:text-slate-400 text-xs sm:text-sm font-medium mt-1.5">
              Sistema Integrado de Gestión de Flota y Seguridad Vial
            </p>
          </div>

          {error && (
            <div className="flex items-center gap-2.5 bg-rose-50 border border-rose-300 text-rose-700 dark:bg-rose-500/15 dark:border-rose-500/35 dark:text-rose-200 p-3.5 rounded-2xl text-xs font-semibold mb-6 animate-fade-in">
              <svg className="w-5 h-5 shrink-0 text-rose-600 dark:text-rose-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={manejarLogin} className="space-y-5">
            <div>
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-widest mb-2">
                Correo Institucional
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400 dark:text-slate-500">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 12a4 4 0 10-8 0 4 4 0 008 0zm0 0v1.5a2.5 2.5 0 005 0V12a9 9 0 10-9 9m4.5-1.206a8.959 8.959 0 01-4.5 1.207" />
                  </svg>
                </div>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-10 pr-4 py-3.5 bg-white border border-slate-300 text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:bg-slate-950/75 dark:border-slate-700/80 dark:text-slate-100 dark:placeholder-slate-500 dark:focus:bg-slate-950 dark:focus:border-emerald-400 rounded-2xl focus:outline-none transition-all text-xs sm:text-sm font-medium"
                  placeholder="usuario@empresa.com"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-widest mb-2">
                Contraseña
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400 dark:text-slate-500">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                  </svg>
                </div>
                <input
                  type={mostrarPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-10 pr-11 py-3.5 bg-white border border-slate-300 text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:bg-slate-950/75 dark:border-slate-700/80 dark:text-slate-100 dark:placeholder-slate-500 dark:focus:bg-slate-950 dark:focus:border-emerald-400 rounded-2xl focus:outline-none transition-all text-xs sm:text-sm font-medium"
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={() => setMostrarPassword(!mostrarPassword)}
                  className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-700 dark:text-slate-500 dark:hover:text-slate-300 transition-colors"
                >
                  {mostrarPassword ? (
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l18 18" />
                    </svg>
                  ) : (
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                    </svg>
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={cargando}
              className={`w-full py-4 rounded-2xl font-bold text-xs sm:text-sm uppercase tracking-widest transition-all shadow-lg active:scale-[0.98] ${
                cargando
                  ? 'bg-slate-300 text-slate-500 dark:bg-slate-800 dark:text-slate-500 cursor-not-allowed shadow-none'
                  : `bg-gradient-to-r ${botonEstilo} text-white`
              }`}
            >
              {cargando ? (
                <div className="flex items-center justify-center gap-2">
                  <div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                  <span>Verificando Credenciales...</span>
                </div>
              ) : (
                'Ingresar al Panel'
              )}
            </button>
          </form>

          <div className="mt-7 pt-4 border-t border-slate-200 dark:border-white/10 text-center">
            <p className="text-[11px] text-slate-500 font-medium">
              Acceso auditado y registrado bajo protocolo de seguridad institucional.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}