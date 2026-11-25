import React, { useState, useEffect } from 'react';
import {
  collection,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  doc,
  serverTimestamp
} from 'firebase/firestore';
import { initializeApp, getApps } from 'firebase/app';
import { getAuth, createUserWithEmailAndPassword, signOut as secondarySignOut } from 'firebase/auth';
import { db, auth } from '../../lib/firebase';

export interface Usuario {
  id?: string;
  razonSocial?: string;
  nombre?: string;
  rut?: string;
  email: string;
  direccion?: string;
  telefono?: string;
  proyecto?: string;
  rol: string;
  activo?: boolean;
  fechaCreacion?: any;
}

interface TabUsuariosProps {
  readOnly?: boolean;
}

const ETIQUETA_PROYECTO = 'flota_app';

export const TabUsuarios: React.FC<TabUsuariosProps> = ({ readOnly = false }) => {
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [guardando, setGuardando] = useState<boolean>(false);
  const [modalAbierto, setModalAbierto] = useState<boolean>(false);
  const [usuarioEditar, setUsuarioEditar] = useState<Usuario | null>(null);

  const [formData, setFormData] = useState({
    razonSocial: '',
    rut: '',
    email: '',
    password: '',
    direccion: '',
    telefono: '',
    rol: 'admin_readonly',
    activo: true
  });

  const coleccionUsuarios = 'usuarios';

  const cargarUsuarios = async () => {
    setLoading(true);
    try {
      const snap = await getDocs(collection(db, coleccionUsuarios));
      const lista: Usuario[] = [];
      snap.forEach((d) => {
        lista.push({ id: d.id, ...d.data() } as Usuario);
      });
      setUsuarios(lista);
    } catch (error) {
      console.error('Error al cargar usuarios:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    cargarUsuarios();
  }, []);

  const handleAbrirCrear = () => {
    if (readOnly) return;
    setUsuarioEditar(null);
    setFormData({
      razonSocial: '',
      rut: '',
      email: '',
      password: '',
      direccion: '',
      telefono: '',
      rol: 'admin_readonly',
      activo: true
    });
    setModalAbierto(true);
  };

  const handleAbrirEditar = (u: Usuario) => {
    if (readOnly) return;
    setUsuarioEditar(u);
    setFormData({
      razonSocial: u.razonSocial || u.nombre || '',
      rut: u.rut || '',
      email: u.email || '',
      password: '',
      direccion: u.direccion || '',
      telefono: u.telefono || '',
      rol: u.rol || 'conductor',
      activo: u.activo ?? true
    });
    setModalAbierto(true);
  };

  const handleGuardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly || guardando) return;

    setGuardando(true);

    try {
      if (usuarioEditar?.id) {
        const ref = doc(db, coleccionUsuarios, usuarioEditar.id);
        await updateDoc(ref, {
          razonSocial: formData.razonSocial,
          nombre: formData.razonSocial,
          rut: formData.rut,
          email: formData.email,
          direccion: formData.direccion,
          telefono: formData.telefono,
          rol: formData.rol,
          activo: formData.activo
        });
      } else {
        if (!formData.password || formData.password.length < 6) {
          alert('La contraseña debe tener al menos 6 caracteres.');
          setGuardando(false);
          return;
        }

        const secondaryApp = getApps().find((a) => a.name === 'SecondaryAuthAdmin')
          || initializeApp(auth.app.options, 'SecondaryAuthAdmin');
        const secondaryAuthInstance = getAuth(secondaryApp);

        const cred = await createUserWithEmailAndPassword(
          secondaryAuthInstance,
          formData.email.trim(),
          formData.password
        );

        const nuevoUid = cred.user.uid;
        await secondarySignOut(secondaryAuthInstance);

        await setDoc(doc(db, coleccionUsuarios, nuevoUid), {
          razonSocial: formData.razonSocial,
          nombre: formData.razonSocial,
          rut: formData.rut,
          email: formData.email.trim(),
          direccion: formData.direccion,
          telefono: formData.telefono,
          rol: formData.rol,
          proyecto: ETIQUETA_PROYECTO,
          activo: formData.activo,
          fechaCreacion: serverTimestamp()
        });
      }

      setModalAbierto(false);
      cargarUsuarios();
    } catch (error: any) {
      console.error('Error al procesar el usuario:', error);
      if (error.code === 'auth/email-already-in-use') {
        alert('El correo electrónico ya está registrado en el sistema.');
      } else {
        alert('Error: ' + (error.message || 'No se pudo guardar el usuario'));
      }
    } finally {
      setGuardando(false);
    }
  };

  const handleEliminar = async (id?: string) => {
    if (readOnly || !id) return;
    if (!window.confirm('¿Seguro que deseas eliminar este usuario?')) return;

    try {
      await deleteDoc(doc(db, coleccionUsuarios, id));
      cargarUsuarios();
    } catch (error) {
      console.error('Error al eliminar usuario:', error);
    }
  };

  const renderBadgeRol = (rol: string) => {
    const rolNorm = (rol || '').toLowerCase().trim();

    if (rolNorm.includes('readonly') || rolNorm.includes('auditor')) {
      return (
        <span className="inline-block px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 border dark:border-amber-400/30">
          ADMIN (SOLO LECTURA)
        </span>
      );
    }

    if (rolNorm === 'admin') {
      return (
        <span className="inline-block px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-500/15 dark:text-violet-300 border dark:border-violet-400/30">
          ADMINISTRADOR
        </span>
      );
    }

    if (rolNorm.includes('taller')) {
      return (
        <span className="inline-block px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider bg-orange-50 text-orange-800 border-orange-200 dark:bg-orange-500/15 dark:text-orange-300 border dark:border-orange-400/30">
          TALLER MECÁNICO
        </span>
      );
    }

    if (rolNorm.includes('prevencion')) {
      return (
        <span className="inline-block px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 border dark:border-amber-400/30">
          PREVENCIÓN
        </span>
      );
    }

    if (rolNorm.includes('torre')) {
      return (
        <span className="inline-block px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-300 border dark:border-indigo-400/30">
          TORRE DE CONTROL
        </span>
      );
    }

    if (rolNorm.includes('generador') || rolNorm.includes('qr')) {
      return (
        <span className="inline-block px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 border dark:border-emerald-400/30">
          GENERADOR QR
        </span>
      );
    }

    return (
      <span className="inline-block px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 border dark:border-emerald-400/30">
        CONDUCTOR
      </span>
    );
  };

  return (
    <div className="bg-white border-slate-200 dark:bg-slate-900/90 border dark:border-white/10 rounded-3xl p-4 sm:p-6 shadow-sm dark:shadow-xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 border-b border-slate-200 dark:border-white/10 pb-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold uppercase text-slate-900 dark:text-white leading-none">
            Usuarios del Sistema
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-medium mt-1">
            Gestión de roles y accesos a la plataforma
          </p>
        </div>

        {!readOnly && (
          <button
            type="button"
            onClick={handleAbrirCrear}
            className="px-5 py-2.5 bg-gradient-to-r from-emerald-600 to-green-600 hover:from-emerald-500 hover:to-green-500 active:scale-[0.98] text-white rounded-2xl text-xs sm:text-sm font-bold transition-all shadow-lg shadow-emerald-600/20 whitespace-nowrap self-start sm:self-auto"
          >
            + Crear Usuario
          </button>
        )}
      </div>

      {loading ? (
        <div className="py-12 text-center text-slate-500 dark:text-slate-400 text-xs">Cargando usuarios...</div>
      ) : (
        <div className="w-full overflow-x-auto rounded-2xl border border-slate-200 dark:border-white/10 scroll-touch">
          <table className="w-full text-left text-xs min-w-[700px]">
            <thead className="bg-slate-100 dark:bg-slate-950/90">
              <tr className="border-b border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-400 text-[10px] font-bold uppercase tracking-widest">
                <th className="py-3.5 px-4">NOMBRE</th>
                <th className="py-3.5 px-4">RUT</th>
                <th className="py-3.5 px-4">EMAIL</th>
                <th className="py-3.5 px-4">ROL</th>
                <th className="py-3.5 px-4">ESTADO</th>
                {!readOnly && <th className="py-3.5 px-4 text-right">ACCIONES</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-white/[0.06]">
              {usuarios.map((u) => {
                const nombreMostrar = u.razonSocial || u.nombre || '';
                return (
                  <tr key={u.id} className="hover:bg-slate-50 dark:hover:bg-white/[0.03] transition-colors">
                    <td className="py-3.5 px-4 font-bold text-slate-900 dark:text-white">
                      {nombreMostrar}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-slate-700 dark:text-slate-300">
                      {u.rut || ''}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-slate-500 dark:text-slate-400">
                      {u.email || ''}
                    </td>
                    <td className="py-3.5 px-4">
                      {renderBadgeRol(u.rol)}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                        u.activo !== false
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-400/30'
                          : 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-400/30'
                      }`}>
                        {u.activo !== false ? 'ACTIVO' : 'INACTIVO'}
                      </span>
                    </td>
                    {!readOnly && (
                      <td className="py-3.5 px-4 text-right whitespace-nowrap space-x-2">
                        <button
                          type="button"
                          onClick={() => handleAbrirEditar(u)}
                          className="px-3 py-1.5 bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100 dark:bg-emerald-500/15 dark:text-emerald-300 border dark:border-emerald-400/30 dark:hover:bg-emerald-500/25 rounded-lg font-bold text-xs transition-colors"
                        >
                          Editar
                        </button>
                        <button
                          type="button"
                          onClick={() => handleEliminar(u.id)}
                          className="px-3 py-1.5 bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100 dark:bg-rose-500/15 dark:text-rose-300 border dark:border-rose-400/30 dark:hover:bg-rose-500/25 rounded-lg font-bold text-xs transition-colors"
                        >
                          Eliminar
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {modalAbierto && !readOnly && (
        <div className="fixed inset-0 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="glass-card rounded-3xl max-w-md w-full overflow-hidden animate-fade-in">
            <div className="h-1.5 w-full bg-gradient-to-r from-emerald-500 via-green-400 to-teal-500" />
            <div className="p-6">
              <h3 className="font-display text-2xl font-bold uppercase text-slate-900 dark:text-white mb-4">
                {usuarioEditar ? 'Editar Usuario' : 'Nuevo Usuario'}
              </h3>

              <form onSubmit={handleGuardar} className="space-y-4">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-widest mb-1.5">
                    Nombre o Razón Social
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.razonSocial}
                    onChange={(e) => setFormData({ ...formData, razonSocial: e.target.value })}
                    className="w-full bg-white border-slate-300 text-slate-900 placeholder-slate-400 focus:border-emerald-500 dark:bg-slate-950/80 border dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs dark:text-slate-100 dark:placeholder-slate-500 dark:focus:border-emerald-400 focus:outline-none"
                    placeholder="Ej: Transportes Ecopanta SpA o Carlos Pérez"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-widest mb-1.5">
                    RUT
                  </label>
                  <input
                    type="text"
                    value={formData.rut}
                    onChange={(e) => setFormData({ ...formData, rut: e.target.value })}
                    className="w-full bg-white border-slate-300 text-slate-900 placeholder-slate-400 focus:border-emerald-500 dark:bg-slate-950/80 border dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs font-mono dark:text-slate-100 dark:placeholder-slate-500 dark:focus:border-emerald-400 focus:outline-none"
                    placeholder="12.345.678-9"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-widest mb-1.5">
                    Email
                  </label>
                  <input
                    type="email"
                    required
                    disabled={!!usuarioEditar}
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className="w-full bg-white border-slate-300 text-slate-900 placeholder-slate-400 focus:border-emerald-500 dark:bg-slate-950/80 border dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs dark:text-slate-100 dark:placeholder-slate-500 dark:focus:border-emerald-400 focus:outline-none disabled:opacity-50"
                    placeholder="usuario@ecopanta.cl"
                  />
                </div>

                {!usuarioEditar && (
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-widest mb-1.5">
                      Contraseña Inicial
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={formData.password}
                      onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                      className="w-full bg-white border-slate-300 text-slate-900 placeholder-slate-400 focus:border-emerald-500 dark:bg-slate-950/80 border dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs dark:text-slate-100 dark:placeholder-slate-500 dark:focus:border-emerald-400 focus:outline-none"
                      placeholder="Mínimo 6 caracteres"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-widest mb-1.5">
                    Rol Asignado
                  </label>
                  <select
                    value={formData.rol}
                    onChange={(e) => setFormData({ ...formData, rol: e.target.value })}
                    className="w-full bg-white border-slate-300 text-slate-900 focus:border-emerald-500 dark:bg-slate-950/80 border dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs dark:focus:border-emerald-400 focus:outline-none cursor-pointer font-bold dark:text-slate-100"
                  >
                    <option value="admin" className="bg-white dark:bg-slate-900">Administrador (Control Total)</option>
                    <option value="admin_readonly" className="bg-white dark:bg-slate-900">Admin Solo Lectura (Solo Ver / Auditor)</option>
                    <option value="prevencion" className="bg-white dark:bg-slate-900">Prevención de Riesgos</option>
                    <option value="taller" className="bg-white dark:bg-slate-900">Taller Mecánico</option>
                    <option value="torre_control" className="bg-white dark:bg-slate-900">Torre de Control</option>
                    <option value="generador" className="bg-white dark:bg-slate-900">Generador QR</option>
                    <option value="conductor" className="bg-white dark:bg-slate-900">Conductor</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-widest mb-1.5">
                      Teléfono
                    </label>
                    <input
                      type="tel"
                      value={formData.telefono}
                      onChange={(e) => setFormData({ ...formData, telefono: e.target.value })}
                      className="w-full bg-white border-slate-300 text-slate-900 placeholder-slate-400 focus:border-emerald-500 dark:bg-slate-950/80 border dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs dark:text-slate-100 dark:placeholder-slate-500 dark:focus:border-emerald-400 focus:outline-none"
                      placeholder="+56 9 1234 5678"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-widest mb-1.5">
                      Dirección
                    </label>
                    <input
                      type="text"
                      value={formData.direccion}
                      onChange={(e) => setFormData({ ...formData, direccion: e.target.value })}
                      className="w-full bg-white border-slate-300 text-slate-900 placeholder-slate-400 focus:border-emerald-500 dark:bg-slate-950/80 border dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs dark:text-slate-100 dark:placeholder-slate-500 dark:focus:border-emerald-400 focus:outline-none"
                      placeholder="Faena / Ciudad"
                    />
                  </div>
                </div>

                <div className="flex items-center space-x-2 pt-1">
                  <input
                    type="checkbox"
                    id="activoCheck"
                    checked={formData.activo}
                    onChange={(e) => setFormData({ ...formData, activo: e.target.checked })}
                    className="h-4 w-4 accent-emerald-600 rounded cursor-pointer"
                  />
                  <label htmlFor="activoCheck" className="text-xs font-bold text-slate-800 dark:text-slate-200 cursor-pointer">
                    Usuario Activo
                  </label>
                </div>

                <div className="flex justify-end space-x-3 pt-4 border-t border-slate-200 dark:border-white/10">
                  <button
                    type="button"
                    disabled={guardando}
                    onClick={() => setModalAbierto(false)}
                    className="px-4 py-2.5 bg-slate-100 border-slate-300 text-slate-700 hover:bg-slate-200 dark:bg-white/[0.06] border dark:border-white/10 rounded-xl text-xs font-bold dark:text-slate-300 dark:hover:bg-white/[0.12]"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={guardando}
                    className="px-5 py-2.5 bg-gradient-to-r from-emerald-600 to-green-600 hover:from-emerald-500 hover:to-green-500 text-white rounded-xl text-xs font-bold disabled:opacity-50"
                  >
                    {guardando ? 'Guardando...' : 'Guardar'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TabUsuarios;