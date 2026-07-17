/* ============================================================
   Sistema de Gestión de Pacientes — Lógica de la aplicación
   MVP V1 · Consulta psicológica
   Persistencia: localStorage (client-side, sin backend).
   ============================================================ */

'use strict';

/* ---------- Almacenamiento ---------- */
const STORAGE_KEY = 'gp_datos_v1';

const store = {
  data: { pacientes: [], citas: [] },
  load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) { this.data = JSON.parse(raw); }
      else { this.data = seedDemo(); this.save(); }
    } catch (e) {
      console.error('Error leyendo datos', e);
      this.data = { pacientes: [], citas: [] };
    }
    if (!this.data.pacientes) this.data.pacientes = [];
    if (!this.data.citas) this.data.citas = [];
  },
  save() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data)); }
    catch (e) { console.error('No se pudo guardar', e); toast('Error al guardar los datos'); }
  }
};

/* ---------- Utilidades ---------- */
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

const MESES = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto',
  'septiembre','octubre','noviembre','diciembre'];
const DOW_CORTO = ['Lun','Mar','Mié','Jue','Vie','Sáb','Dom'];
const DOW_LARGO = ['domingo','lunes','martes','miércoles','jueves','viernes','sábado'];

// Fecha local en formato YYYY-MM-DD (evita desfases de zona horaria).
function fechaISO(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${dd}`;
}
function parseFecha(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}
function esHoy(iso) { return iso === fechaISO(new Date()); }

function nombreDiaLargo(iso) {
  const d = parseFecha(iso);
  return `${DOW_LARGO[d.getDay()]} ${d.getDate()} de ${MESES[d.getMonth()]}`;
}
function iniciales(nombre) {
  return nombre.trim().split(/\s+/).slice(0, 2).map(p => p[0] || '').join('').toUpperCase();
}
const clp = n => '$' + (Number(n) || 0).toLocaleString('es-CL');

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g,
    c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
}

/* ---------- Datos de ejemplo (primer uso) ---------- */
function seedDemo() {
  const hoy = new Date();
  const d = (offset) => { const x = new Date(hoy); x.setDate(x.getDate() + offset); return fechaISO(x); };
  const p1 = uid(), p2 = uid(), p3 = uid();
  return {
    pacientes: [
      { id: p1, nombre: 'María González', correo: 'maria.g@example.cl', telefono: '+56 9 8123 4567',
        direccion: 'Av. Providencia 123, Santiago', esMenor: false, apoderado: '',
        notas: 'Consulta por manejo de ansiedad.' },
      { id: p2, nombre: 'Diego Rojas', correo: 'apoderado.rojas@example.cl', telefono: '+56 9 7654 3210',
        direccion: 'Los Aromos 45, Ñuñoa', esMenor: true, apoderado: 'Carla Rojas (madre) · +56 9 1111 2222',
        notas: 'Paciente menor de edad. Coordinar horarios con apoderada.' },
      { id: p3, nombre: 'Fernanda Silva', correo: 'fer.silva@example.cl', telefono: '+56 9 5555 8888',
        direccion: 'Camino El Alba 900, Las Condes', esMenor: false, apoderado: '',
        notas: '' }
    ],
    citas: [
      { id: uid(), pacienteId: p1, fecha: d(0), hora: '10:00', duracion: 50, monto: 45000,
        estadoPago: 'pagado', fechaPago: d(-1), metodoPago: 'Transferencia', boleta: false,
        notas: 'Avance positivo. Reforzar técnicas de respiración.',
        recordatorios: [{ ant: '24h', canal: 'correo' }, { ant: '2h', canal: 'whatsapp' }] },
      { id: uid(), pacienteId: p2, fecha: d(0), hora: '16:00', duracion: 50, monto: 40000,
        estadoPago: 'pendiente', fechaPago: '', metodoPago: '', boleta: false,
        notas: '', recordatorios: [{ ant: '24h', canal: 'correo' }] },
      { id: uid(), pacienteId: p3, fecha: d(1), hora: '11:30', duracion: 50, monto: 45000,
        estadoPago: 'pendiente', fechaPago: '', metodoPago: '', boleta: false,
        notas: '', recordatorios: [{ ant: '24h', canal: 'correo' }, { ant: '4h', canal: 'correo' }] },
      { id: uid(), pacienteId: p1, fecha: d(-6), hora: '10:00', duracion: 50, monto: 45000,
        estadoPago: 'pagado', fechaPago: d(-6), metodoPago: 'Efectivo', boleta: true,
        notas: 'Primera sesión. Anamnesis completa.', recordatorios: [] }
    ]
  };
}

/* ---------- Estado de la interfaz ---------- */
const ui = {
  tab: 'calendario',
  vista: 'mes',          // dia | semana | mes
  cursor: new Date()     // fecha de referencia del calendario
};

/* Helpers de datos */
const getPaciente = id => store.data.pacientes.find(p => p.id === id);
const citasDeDia = iso => store.data.citas
  .filter(c => c.fecha === iso)
  .sort((a, b) => a.hora.localeCompare(b.hora));

/* ============================================================
   Navegación de pestañas
   ============================================================ */
document.querySelectorAll('.tab').forEach(t => {
  t.addEventListener('click', () => cambiarTab(t.dataset.tab));
});
function cambiarTab(tab) {
  ui.tab = tab;
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t.dataset.tab === tab));
  ['calendario', 'pacientes', 'pagos'].forEach(v => {
    document.getElementById('view-' + v).hidden = (v !== tab);
  });
  document.getElementById('fab').style.display = (tab === 'pacientes') ? 'flex' : 'flex';
  if (tab === 'calendario') renderCalendario();
  if (tab === 'pacientes') renderPacientes();
  if (tab === 'pagos') renderPagos();
}

/* ============================================================
   CALENDARIO
   ============================================================ */
document.getElementById('cal-prev').onclick = () => moverCalendario(-1);
document.getElementById('cal-next').onclick = () => moverCalendario(1);
document.getElementById('cal-hoy').onclick = () => { ui.cursor = new Date(); renderCalendario(); };
document.querySelectorAll('.view-switch button').forEach(b => {
  b.onclick = () => {
    ui.vista = b.dataset.vista;
    document.querySelectorAll('.view-switch button')
      .forEach(x => x.classList.toggle('active', x === b));
    renderCalendario();
  };
});

function moverCalendario(dir) {
  const c = ui.cursor;
  if (ui.vista === 'mes') c.setMonth(c.getMonth() + dir);
  else if (ui.vista === 'semana') c.setDate(c.getDate() + 7 * dir);
  else c.setDate(c.getDate() + dir);
  renderCalendario();
}

function renderCalendario() {
  const cont = document.getElementById('cal-contenido');
  const titulo = document.getElementById('cal-title');
  if (ui.vista === 'mes') {
    titulo.textContent = `${MESES[ui.cursor.getMonth()]} ${ui.cursor.getFullYear()}`;
    cont.innerHTML = vistaMes();
  } else if (ui.vista === 'semana') {
    const dias = semanaDe(ui.cursor);
    const a = dias[0], b = dias[6];
    titulo.textContent = `${a.getDate()} ${MESES[a.getMonth()].slice(0,3)} – ${b.getDate()} ${MESES[b.getMonth()].slice(0,3)}`;
    cont.innerHTML = dias.map(d => bloqueDia(fechaISO(d))).join('');
  } else {
    titulo.textContent = nombreDiaLargo(fechaISO(ui.cursor));
    cont.innerHTML = bloqueDia(fechaISO(ui.cursor));
  }
  cont.querySelectorAll('[data-cita]').forEach(el =>
    el.onclick = (e) => { e.stopPropagation(); abrirCita(el.dataset.cita); });
  cont.querySelectorAll('[data-diadia]').forEach(el =>
    el.onclick = () => { ui.cursor = parseFecha(el.dataset.diadia); ui.vista = 'dia';
      document.querySelectorAll('.view-switch button')
        .forEach(x => x.classList.toggle('active', x.dataset.vista === 'dia'));
      renderCalendario(); });
}

/* Lunes como primer día de la semana */
function semanaDe(fecha) {
  const d = new Date(fecha);
  const dow = (d.getDay() + 6) % 7; // 0 = lunes
  d.setDate(d.getDate() - dow);
  return Array.from({ length: 7 }, (_, i) => { const x = new Date(d); x.setDate(d.getDate() + i); return x; });
}

function vistaMes() {
  const year = ui.cursor.getFullYear(), month = ui.cursor.getMonth();
  const primero = new Date(year, month, 1);
  const inicio = new Date(primero);
  inicio.setDate(1 - ((primero.getDay() + 6) % 7)); // retrocede al lunes
  let html = '<div class="mes-grid"><div class="mes-dow">' +
    DOW_CORTO.map(d => `<div>${d}</div>`).join('') + '</div><div class="mes-dias">';
  for (let i = 0; i < 42; i++) {
    const dia = new Date(inicio); dia.setDate(inicio.getDate() + i);
    const iso = fechaISO(dia);
    const otro = dia.getMonth() !== month;
    const citas = citasDeDia(iso);
    const chips = citas.slice(0, 3).map(c => {
      const p = getPaciente(c.pacienteId);
      const nom = p ? p.nombre.split(' ')[0] : '—';
      return `<div class="cita-chip ${c.estadoPago}" data-cita="${c.id}" title="${esc(p?p.nombre:'')} · ${c.hora}">${c.hora} ${esc(nom)}</div>`;
    }).join('');
    const mas = citas.length > 3 ? `<div class="cita-mas">+${citas.length - 3} más</div>` : '';
    html += `<div class="dia ${otro ? 'otro-mes' : ''} ${esHoy(iso) ? 'hoy' : ''}" data-diadia="${iso}">
      <span class="dia-num">${dia.getDate()}</span>${chips}${mas}</div>`;
  }
  return html + '</div></div>';
}

function bloqueDia(iso) {
  const citas = citasDeDia(iso);
  const filas = citas.length ? citas.map(c => {
    const p = getPaciente(c.pacienteId);
    return `<div class="cita-row" data-cita="${c.id}">
      <div class="cita-hora">${c.hora}</div>
      <div class="cita-info">
        <div class="nom">${esc(p ? p.nombre : 'Paciente eliminado')}</div>
        <div class="meta">${c.duracion} min · ${clp(c.monto)}</div>
      </div>
      <div class="estado-pill ${c.estadoPago}">
        <i class="dot ${c.estadoPago === 'pagado' ? 'verde' : 'rojo'}"></i>
        ${c.estadoPago === 'pagado' ? 'Pagó' : 'Pendiente'}
      </div>
    </div>`;
  }).join('') : '<div class="vacio">Sin citas agendadas este día.</div>';
  return `<div class="lista-dia">
    <div class="lista-dia-header ${esHoy(iso) ? 'hoy' : ''}">
      <span>${nombreDiaLargo(iso)}</span><span>${citas.length} cita${citas.length !== 1 ? 's' : ''}</span>
    </div>${filas}</div>`;
}

/* ============================================================
   PACIENTES
   ============================================================ */
document.getElementById('buscador-pacientes').addEventListener('input', renderPacientes);

function renderPacientes() {
  const q = document.getElementById('buscador-pacientes').value.trim().toLowerCase();
  const cont = document.getElementById('lista-pacientes');
  const lista = store.data.pacientes
    .filter(p => p.nombre.toLowerCase().includes(q))
    .sort((a, b) => a.nombre.localeCompare(b.nombre));
  if (!lista.length) {
    cont.innerHTML = '<div class="vacio">No hay pacientes que coincidan. Usa el botón + para agregar uno.</div>';
    return;
  }
  cont.innerHTML = lista.map(p => `
    <div class="paciente-card" data-pac="${p.id}">
      <div class="avatar">${esc(iniciales(p.nombre))}</div>
      <div class="info">
        <div class="nom">${esc(p.nombre)} ${p.esMenor ? '<span class="badge-menor">Menor</span>' : ''}</div>
        <div class="meta">${esc(p.telefono || 'Sin teléfono')} · ${esc(p.correo || 'Sin correo')}</div>
      </div>
      <span style="color:#c3ccd3;font-size:20px">›</span>
    </div>`).join('');
  cont.querySelectorAll('[data-pac]').forEach(el =>
    el.onclick = () => abrirFichaPaciente(el.dataset.pac));
}

/* ============================================================
   PAGOS
   ============================================================ */
function renderPagos() {
  const citas = store.data.citas;
  const pagadas = citas.filter(c => c.estadoPago === 'pagado');
  const pendientes = citas.filter(c => c.estadoPago === 'pendiente');
  const totalPagado = pagadas.reduce((s, c) => s + (Number(c.monto) || 0), 0);
  const totalPend = pendientes.reduce((s, c) => s + (Number(c.monto) || 0), 0);

  // Rango de la semana actual (lunes → miércoles de liquidación)
  const semana = semanaDe(new Date());
  const isoSemana = semana.map(fechaISO);
  const pagosSemana = pagadas.filter(c => isoSemana.includes(c.fechaPago));
  const totalSemana = pagosSemana.reduce((s, c) => s + (Number(c.monto) || 0), 0);

  document.getElementById('pagos-resumen').innerHTML = `
    <div class="stat verde"><div class="k">Recaudado (total)</div><div class="v">${clp(totalPagado)}</div></div>
    <div class="stat rojo"><div class="k">Por cobrar</div><div class="v">${clp(totalPend)}</div></div>
    <div class="stat"><div class="k">Liquidación miércoles</div><div class="v">${clp(totalSemana)}</div></div>`;

  const contPend = document.getElementById('tabla-pendientes');
  const pend = pendientes.sort((a, b) => (a.fecha + a.hora).localeCompare(b.fecha + b.hora));
  contPend.innerHTML = pend.length ? pend.map(c => filaPago(c, true)).join('')
    : '<div class="vacio">No hay pagos pendientes. 🎉</div>';

  const contSem = document.getElementById('tabla-semana');
  contSem.innerHTML = pagosSemana.length ? pagosSemana
    .sort((a, b) => a.fechaPago.localeCompare(b.fechaPago))
    .map(c => filaPago(c, false)).join('')
    : '<div class="vacio">Aún no hay pagos registrados esta semana.</div>';

  contPend.querySelectorAll('[data-cobrar]').forEach(b =>
    b.onclick = () => abrirCita(b.dataset.cobrar));
  document.querySelectorAll('#tabla-semana [data-cita-row], #tabla-pendientes [data-cita-row]')
    .forEach(el => el.onclick = (e) => { if (!e.target.dataset.cobrar) abrirCita(el.dataset.citaRow); });
}

function filaPago(c, pend) {
  const p = getPaciente(c.pacienteId);
  return `<div class="tabla-row" data-cita-row="${c.id}" style="cursor:pointer">
    <div class="fecha">${pend ? fechaCorta(c.fecha) : fechaCorta(c.fechaPago)}</div>
    <div class="flex">
      <div class="nom">${esc(p ? p.nombre : 'Paciente eliminado')}</div>
      <div class="sub">${clp(c.monto)}${pend ? '' : ' · ' + esc(c.metodoPago || 'Pago')}</div>
    </div>
    ${pend
      ? `<button class="btn btn-verde btn-sm" data-cobrar="${c.id}">Marcar pagado</button>`
      : `<span class="estado-pill pagado"><i class="dot verde"></i>Pagado</span>`}
  </div>`;
}
function fechaCorta(iso) {
  if (!iso) return '—';
  const d = parseFecha(iso);
  return `${d.getDate()} ${MESES[d.getMonth()].slice(0, 3)}`;
}

/* ============================================================
   MODALES
   ============================================================ */
const modalBack = document.getElementById('modal-back');
document.getElementById('modal-cerrar').onclick = cerrarModal;
modalBack.onclick = (e) => { if (e.target === modalBack) cerrarModal(); };

function abrirModal(titulo, htmlBody) {
  document.getElementById('modal-titulo').textContent = titulo;
  document.getElementById('modal-body').innerHTML = htmlBody;
  modalBack.classList.add('open');
  document.getElementById('modal').scrollTop = 0;
}
function cerrarModal() { modalBack.classList.remove('open'); }

/* ---------- FAB: nueva cita (o paciente si estamos en Pacientes) ---------- */
document.getElementById('fab').onclick = () => {
  if (ui.tab === 'pacientes') abrirFormPaciente();
  else abrirFormCita();
};

/* ---------- Formulario / edición de paciente ---------- */
function abrirFormPaciente(id) {
  const p = id ? getPaciente(id) : null;
  abrirModal(p ? 'Editar ficha' : 'Nuevo paciente', `
    <form id="form-paciente">
      <div class="campo"><label>Nombre completo *</label>
        <input name="nombre" required value="${esc(p ? p.nombre : '')}"></div>
      <div class="campo-2">
        <div class="campo"><label>Correo electrónico</label>
          <input type="email" name="correo" value="${esc(p ? p.correo : '')}"></div>
        <div class="campo"><label>Teléfono</label>
          <input name="telefono" value="${esc(p ? p.telefono : '')}"></div>
      </div>
      <div class="campo"><label>Dirección</label>
        <input name="direccion" value="${esc(p ? p.direccion : '')}"></div>
      <div class="check-row">
        <input type="checkbox" id="esMenor" name="esMenor" ${p && p.esMenor ? 'checked' : ''}>
        <label for="esMenor">Paciente menor de edad</label>
      </div>
      <div class="campo"><label>Nombre de padres / apoderado (y su contacto)</label>
        <input name="apoderado" value="${esc(p ? p.apoderado : '')}"
          placeholder="Ej: Carla Rojas (madre) · +56 9 1111 2222"></div>
      <div class="campo"><label>Otros datos de contacto / notas</label>
        <textarea name="notas">${esc(p ? p.notas : '')}</textarea></div>
      <div class="acciones-modal">
        ${id ? '<button type="button" class="btn btn-rojo" id="btn-eliminar-pac">Eliminar</button>' : ''}
        <button type="submit" class="btn btn-primary">Guardar</button>
      </div>
    </form>`);

  document.getElementById('form-paciente').onsubmit = (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    const datos = {
      nombre: f.get('nombre').trim(),
      correo: f.get('correo').trim(),
      telefono: f.get('telefono').trim(),
      direccion: f.get('direccion').trim(),
      esMenor: f.get('esMenor') === 'on',
      apoderado: f.get('apoderado').trim(),
      notas: f.get('notas').trim()
    };
    if (!datos.nombre) return;
    if (id) { Object.assign(getPaciente(id), datos); }
    else { datos.id = uid(); store.data.pacientes.push(datos); }
    store.save();
    cerrarModal();
    toast(id ? 'Ficha actualizada' : 'Paciente agregado');
    renderPacientes();
  };
  if (id) {
    document.getElementById('btn-eliminar-pac').onclick = () => {
      const tieneCitas = store.data.citas.some(c => c.pacienteId === id);
      const msg = tieneCitas
        ? 'Este paciente tiene citas registradas. ¿Eliminar la ficha y todas sus citas?'
        : '¿Eliminar esta ficha de paciente?';
      if (!confirm(msg)) return;
      store.data.pacientes = store.data.pacientes.filter(x => x.id !== id);
      store.data.citas = store.data.citas.filter(c => c.pacienteId !== id);
      store.save();
      cerrarModal();
      toast('Paciente eliminado');
      renderPacientes();
    };
  }
}

/* ---------- Ficha de paciente (detalle + historial) ---------- */
function abrirFichaPaciente(id) {
  const p = getPaciente(id);
  if (!p) return;
  const historial = store.data.citas
    .filter(c => c.pacienteId === id)
    .sort((a, b) => (b.fecha + b.hora).localeCompare(a.fecha + a.hora));
  const filasHist = historial.length ? historial.map(c => `
    <div class="sesion-item" data-cita-hist="${c.id}" style="cursor:pointer">
      <div class="top">
        <span class="fh">${nombreDiaLargo(c.fecha)} · ${c.hora}</span>
        <span class="estado-pill ${c.estadoPago}">
          <i class="dot ${c.estadoPago === 'pagado' ? 'verde' : 'rojo'}"></i>
          ${c.estadoPago === 'pagado' ? 'Pagó' : 'Pendiente'}</span>
      </div>
      <div class="notas">${c.notas ? esc(c.notas) : '<em style="color:#9aa7b1">Sin notas clínicas.</em>'}</div>
    </div>`).join('') : '<div class="vacio">Sin sesiones registradas.</div>';

  abrirModal(p.nombre, `
    <div class="dato-linea"><span class="k">Correo</span><span class="v">${esc(p.correo || '—')}</span></div>
    <div class="dato-linea"><span class="k">Teléfono</span><span class="v">${esc(p.telefono || '—')}</span></div>
    <div class="dato-linea"><span class="k">Dirección</span><span class="v">${esc(p.direccion || '—')}</span></div>
    <div class="dato-linea"><span class="k">Menor de edad</span><span class="v">${p.esMenor ? 'Sí' : 'No'}</span></div>
    <div class="dato-linea"><span class="k">Padres / apoderado</span><span class="v">${esc(p.apoderado || '—')}</span></div>
    ${p.notas ? `<div class="dato-linea"><span class="k">Notas</span><span class="v">${esc(p.notas)}</span></div>` : ''}
    <div class="acciones-modal" style="margin-top:14px">
      <button class="btn btn-primary" id="btn-editar-pac">Editar ficha</button>
      <button class="btn btn-verde" id="btn-nueva-cita-pac">Agendar cita</button>
    </div>
    <div class="seccion-titulo">Historial de sesiones (${historial.length})</div>
    ${filasHist}`);

  document.getElementById('btn-editar-pac').onclick = () => abrirFormPaciente(id);
  document.getElementById('btn-nueva-cita-pac').onclick = () => abrirFormCita(null, id);
  document.querySelectorAll('[data-cita-hist]').forEach(el =>
    el.onclick = () => abrirCita(el.dataset.citaHist));
}

/* ---------- Detalle de cita ---------- */
function abrirCita(id) {
  const c = store.data.citas.find(x => x.id === id);
  if (!c) return;
  const p = getPaciente(c.pacienteId);
  const recs = (c.recordatorios || []).map(r =>
    `<div style="margin-bottom:6px">⏰ ${etiquetaAnt(r.ant)} antes ·
      <span class="channel-tag ${r.canal}">${r.canal === 'correo' ? '✉️ Correo' : '💬 WhatsApp'}</span></div>`
  ).join('') || '<em style="color:#9aa7b1">Sin recordatorios configurados.</em>';

  abrirModal('Detalle de cita', `
    <div class="dato-linea"><span class="k">Paciente</span>
      <span class="v"><strong>${esc(p ? p.nombre : 'Paciente eliminado')}</strong></span></div>
    <div class="dato-linea"><span class="k">Fecha y hora</span>
      <span class="v">${nombreDiaLargo(c.fecha)} · ${c.hora} (${c.duracion} min)</span></div>
    <div class="dato-linea"><span class="k">Monto</span><span class="v">${clp(c.monto)}</span></div>
    <div class="dato-linea"><span class="k">Estado de pago</span>
      <span class="v"><span class="estado-pill ${c.estadoPago}">
        <i class="dot ${c.estadoPago === 'pagado' ? 'verde' : 'rojo'}"></i>
        ${c.estadoPago === 'pagado' ? 'Pagó la sesión' : 'Pago pendiente'}</span></span></div>
    ${c.estadoPago === 'pagado' ? `<div class="dato-linea"><span class="k">Pago</span>
      <span class="v">${fechaCorta(c.fechaPago)} · ${esc(c.metodoPago || '—')} ·
      Boleta: ${c.boleta ? 'emitida' : 'pendiente'}</span></div>` : ''}
    <div class="dato-linea"><span class="k">Notas clínicas</span>
      <span class="v">${c.notas ? esc(c.notas) : '—'}</span></div>
    <div class="seccion-titulo">Recordatorios</div>
    ${recs}
    <div class="acciones-modal">
      ${c.estadoPago === 'pendiente'
        ? `<button class="btn btn-verde" id="btn-pagar">Marcar como pagado</button>`
        : `<button class="btn" id="btn-despagar">Marcar como no pagado</button>`}
      <button class="btn btn-primary" id="btn-editar-cita">Editar cita</button>
    </div>`);

  if (c.estadoPago === 'pendiente') {
    document.getElementById('btn-pagar').onclick = () => abrirFormPago(c.id);
  } else {
    document.getElementById('btn-despagar').onclick = () => {
      c.estadoPago = 'pendiente'; c.fechaPago = ''; c.metodoPago = ''; c.boleta = false;
      store.save(); cerrarModal(); toast('Marcada como no pagada'); refrescarVistas();
    };
  }
  document.getElementById('btn-editar-cita').onclick = () => abrirFormCita(c.id);
}

/* ---------- Registrar pago (manual) ---------- */
function abrirFormPago(id) {
  const c = store.data.citas.find(x => x.id === id);
  if (!c) return;
  const p = getPaciente(c.pacienteId);
  abrirModal('Registrar pago', `
    <p style="margin-bottom:14px;color:var(--gris-texto);font-size:14px">
      ${esc(p ? p.nombre : '')} · ${clp(c.monto)}</p>
    <form id="form-pago">
      <div class="campo"><label>Fecha del pago</label>
        <input type="date" name="fechaPago" value="${fechaISO(new Date())}"></div>
      <div class="campo"><label>Método de pago</label>
        <select name="metodoPago">
          <option>Transferencia</option><option>Efectivo</option>
          <option>Débito / Crédito</option><option>Otro</option>
        </select></div>
      <div class="check-row">
        <input type="checkbox" id="boleta" name="boleta">
        <label for="boleta">Boleta de honorarios emitida (manual)</label>
      </div>
      <div class="aviso"><span class="ic">ℹ️</span>
        <div>El envío automático de boleta electrónica SII y la notificación por correo al paciente
        se implementarán en la Fase 2. Por ahora la boleta se marca manualmente.</div></div>
      <div class="acciones-modal">
        <button type="submit" class="btn btn-verde">Confirmar pago</button>
      </div>
    </form>`);
  document.getElementById('form-pago').onsubmit = (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    c.estadoPago = 'pagado';
    c.fechaPago = f.get('fechaPago') || fechaISO(new Date());
    c.metodoPago = f.get('metodoPago');
    c.boleta = f.get('boleta') === 'on';
    store.save();
    cerrarModal();
    toast('Pago registrado ✓');
    refrescarVistas();
  };
}

/* ---------- Formulario / edición de cita ---------- */
const OPCIONES_ANT = [
  ['24h', '24 horas'], ['12h', '12 horas'], ['4h', '4 horas'],
  ['2h', '2 horas'], ['1h', '1 hora'], ['30m', '30 minutos']
];
function etiquetaAnt(v) { const o = OPCIONES_ANT.find(x => x[0] === v); return o ? o[1] : v; }

function abrirFormCita(id, pacienteIdPre) {
  const c = id ? store.data.citas.find(x => x.id === id) : null;
  if (!store.data.pacientes.length) {
    toast('Primero agrega un paciente');
    cambiarTab('pacientes');
    abrirFormPaciente();
    return;
  }
  const opcionesPac = store.data.pacientes
    .sort((a, b) => a.nombre.localeCompare(b.nombre))
    .map(p => `<option value="${p.id}" ${((c && c.pacienteId === p.id) || p.id === pacienteIdPre) ? 'selected' : ''}>${esc(p.nombre)}</option>`)
    .join('');

  abrirModal(c ? 'Editar cita' : 'Nueva cita', `
    <form id="form-cita">
      <div class="campo"><label>Paciente *</label>
        <select name="pacienteId" required>${opcionesPac}</select></div>
      <div class="campo-2">
        <div class="campo"><label>Fecha *</label>
          <input type="date" name="fecha" required value="${c ? c.fecha : fechaISO(ui.cursor)}"></div>
        <div class="campo"><label>Hora *</label>
          <input type="time" name="hora" required value="${c ? c.hora : '10:00'}"></div>
      </div>
      <div class="campo-2">
        <div class="campo"><label>Duración (min)</label>
          <input type="number" name="duracion" min="15" step="5" value="${c ? c.duracion : 50}"></div>
        <div class="campo"><label>Monto (CLP)</label>
          <input type="number" name="monto" min="0" step="1000" value="${c ? c.monto : 45000}"></div>
      </div>
      <div class="campo"><label>Notas clínicas</label>
        <textarea name="notas">${esc(c ? c.notas : '')}</textarea></div>

      <div class="seccion-titulo" style="display:flex;justify-content:space-between;align-items:center">
        <span>Recordatorios (máx. 3)</span>
        <button type="button" class="btn btn-ghost btn-sm" id="btn-add-rec">+ Agregar</button>
      </div>
      <div id="lista-rec"></div>

      <div class="acciones-modal">
        ${id ? '<button type="button" class="btn btn-rojo" id="btn-eliminar-cita">Eliminar</button>' : ''}
        <button type="submit" class="btn btn-primary">Guardar cita</button>
      </div>
    </form>`);

  // Recordatorios dinámicos
  let recs = c ? JSON.parse(JSON.stringify(c.recordatorios || [])) : [{ ant: '24h', canal: 'correo' }];
  const contRec = document.getElementById('lista-rec');
  function pintarRec() {
    contRec.innerHTML = recs.map((r, i) => `
      <div class="recordatorio-fila">
        <select data-ri="${i}" data-campo="ant">
          ${OPCIONES_ANT.map(o => `<option value="${o[0]}" ${r.ant === o[0] ? 'selected' : ''}>${o[1]} antes</option>`).join('')}
        </select>
        <select data-ri="${i}" data-campo="canal">
          <option value="correo" ${r.canal === 'correo' ? 'selected' : ''}>✉️ Correo</option>
          <option value="whatsapp" ${r.canal === 'whatsapp' ? 'selected' : ''}>💬 WhatsApp (V2)</option>
        </select>
        <button type="button" class="quitar" data-quitar="${i}">✕</button>
      </div>`).join('') ||
      '<div style="font-size:13px;color:var(--gris-texto);margin-bottom:8px">Sin recordatorios.</div>';
    contRec.querySelectorAll('select').forEach(s =>
      s.onchange = () => { recs[s.dataset.ri][s.dataset.campo] = s.value; });
    contRec.querySelectorAll('[data-quitar]').forEach(b =>
      b.onclick = () => { recs.splice(Number(b.dataset.quitar), 1); pintarRec(); });
    document.getElementById('btn-add-rec').disabled = recs.length >= 3;
  }
  document.getElementById('btn-add-rec').onclick = () => {
    if (recs.length >= 3) { toast('Máximo 3 recordatorios por cita'); return; }
    recs.push({ ant: '2h', canal: 'correo' }); pintarRec();
  };
  pintarRec();

  document.getElementById('form-cita').onsubmit = (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    const datos = {
      pacienteId: f.get('pacienteId'),
      fecha: f.get('fecha'),
      hora: f.get('hora'),
      duracion: Number(f.get('duracion')) || 50,
      monto: Number(f.get('monto')) || 0,
      notas: f.get('notas').trim(),
      recordatorios: recs
    };
    if (id) { Object.assign(c, datos); }
    else {
      datos.id = uid();
      datos.estadoPago = 'pendiente';
      datos.fechaPago = ''; datos.metodoPago = ''; datos.boleta = false;
      store.data.citas.push(datos);
    }
    store.save();
    cerrarModal();
    toast(id ? 'Cita actualizada' : 'Cita agendada');
    ui.cursor = parseFecha(datos.fecha);
    refrescarVistas();
  };
  if (id) {
    document.getElementById('btn-eliminar-cita').onclick = () => {
      if (!confirm('¿Eliminar esta cita?')) return;
      store.data.citas = store.data.citas.filter(x => x.id !== id);
      store.save(); cerrarModal(); toast('Cita eliminada'); refrescarVistas();
    };
  }
}

/* ---------- Utilidades de UI ---------- */
function refrescarVistas() {
  if (ui.tab === 'calendario') renderCalendario();
  if (ui.tab === 'pacientes') renderPacientes();
  if (ui.tab === 'pagos') renderPagos();
}

let toastTimer;
function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
}

/* ---------- Arranque ---------- */
store.load();
cambiarTab('calendario');
