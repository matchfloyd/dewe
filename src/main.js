import './styles.css';

const KEY = 'turnos-online-db-v1';

const seed = {
  users: [
    { id: 'u1', name: 'Lucía Cliente', role: 'usuario' },
    { id: 'u2', name: 'Dr. Pérez', role: 'profesional', professionalId: 'p1' },
    { id: 'u3', name: 'Admin General', role: 'admin' },
    { id: 'u4', name: 'Super Admin', role: 'superadmin' },
  ],
  professionals: [
    {
      id: 'p1',
      name: 'Dr. Pérez',
      services: ['Consulta clínica', 'Control'],
      weeklySchedule: {
        1: ['09:00', '09:30', '10:00', '10:30'],
        2: ['14:00', '14:30', '15:00'],
        4: ['09:00', '09:30', '10:00'],
      },
    },
    {
      id: 'p2',
      name: 'Dra. Gómez',
      services: ['Pediatría'],
      weeklySchedule: {
        1: ['11:00', '11:30'],
        3: ['11:00', '11:30', '12:00'],
        5: ['16:00', '16:30'],
      },
    },
  ],
  appointments: [],
  blocks: [],
  recurringBlocks: [],
};

const app = document.querySelector('#app');
let db = load();
let currentUser = db.users[0];
let stepData = { professionalId: '', service: '', date: '', time: '' };

function load() {
  const raw = localStorage.getItem(KEY);
  if (!raw) {
    localStorage.setItem(KEY, JSON.stringify(seed));
    return structuredClone(seed);
  }
  return JSON.parse(raw);
}

function save() {
  localStorage.setItem(KEY, JSON.stringify(db));
}

function uid(prefix) {
  return `${prefix}-${Math.random().toString(36).slice(2, 8)}`;
}

function toDate(date) {
  return new Date(`${date}T00:00:00`);
}

function dayNumber(date) {
  return toDate(date).getDay();
}

function isBlocked(professionalId, date, time) {
  const oneOff = db.blocks.some((b) => b.professionalId === professionalId && b.date === date && (!b.time || b.time === time));
  const recurring = db.recurringBlocks.some((b) => b.professionalId === professionalId && b.weekday === dayNumber(date) && (!b.time || b.time === time));
  return oneOff || recurring;
}

function isTaken(professionalId, date, time) {
  return db.appointments.some((a) => a.professionalId === professionalId && a.date === date && a.time === time && a.status !== 'cancelado');
}

function availableTimes(professionalId, date) {
  const professional = db.professionals.find((p) => p.id === professionalId);
  if (!professional || !date) return [];
  const slots = professional.weeklySchedule[dayNumber(date)] || [];
  return slots.filter((time) => !isBlocked(professionalId, date, time) && !isTaken(professionalId, date, time));
}

function render() {
  app.innerHTML = `
    <div class="layout">
      <h1>Turnos Online</h1>
      <p class="subtitle">Plataforma con vistas por rol: Usuario, Profesional, Admin y SuperAdmin.</p>
      <section class="card">
        <label>Ingresar como</label>
        <select id="userSelect">${db.users
          .map((u) => `<option value="${u.id}" ${u.id === currentUser.id ? 'selected' : ''}>${u.name} (${u.role})</option>`)
          .join('')}</select>
      </section>
      ${renderByRole(currentUser.role)}
    </div>
  `;

  document.querySelector('#userSelect').addEventListener('change', (e) => {
    currentUser = db.users.find((u) => u.id === e.target.value);
    stepData = { professionalId: '', service: '', date: '', time: '' };
    render();
  });

  bindCommonActions();
}

function renderByRole(role) {
  if (role === 'usuario') return renderUsuario();
  if (role === 'profesional') return renderProfesional();
  if (role === 'admin') return renderAdmin();
  return `${renderAdmin()}${renderSuperAdmin()}`;
}

function renderUsuario() {
  const own = db.appointments.filter((a) => a.userId === currentUser.id);
  const professionals = db.professionals;
  const selectedPro = professionals.find((p) => p.id === stepData.professionalId);
  const services = selectedPro?.services || [];
  const times = availableTimes(stepData.professionalId, stepData.date);

  return `
    <section class="card">
      <h2>Reserva en 4 pasos (Usuario)</h2>
      <div class="grid-4">
        <div><strong>1.</strong> Profesional<br/><select id="stepPro"><option value="">Elegir...</option>${professionals
          .map((p) => `<option value="${p.id}" ${p.id === stepData.professionalId ? 'selected' : ''}>${p.name}</option>`)
          .join('')}</select></div>
        <div><strong>2.</strong> Servicio<br/><select id="stepService"><option value="">Elegir...</option>${services
          .map((s) => `<option ${s === stepData.service ? 'selected' : ''}>${s}</option>`)
          .join('')}</select></div>
        <div><strong>3.</strong> Fecha<br/><input id="stepDate" type="date" value="${stepData.date}"/></div>
        <div><strong>4.</strong> Hora<br/><select id="stepTime"><option value="">Elegir...</option>${times
          .map((t) => `<option ${t === stepData.time ? 'selected' : ''}>${t}</option>`)
          .join('')}</select></div>
      </div>
      <button id="bookBtn">Reservar turno</button>
    </section>
    <section class="card">
      <h3>Mis turnos</h3>
      ${renderAppointments(own, true)}
    </section>
  `;
}

function renderProfesional() {
  const professionalId = currentUser.professionalId;
  const filteredDate = document.querySelector('#filterDate')?.value || '';
  const filteredStatus = document.querySelector('#filterStatus')?.value || '';
  const mine = db.appointments
    .filter((a) => a.professionalId === professionalId)
    .filter((a) => !filteredDate || a.date === filteredDate)
    .filter((a) => !filteredStatus || a.status === filteredStatus);
  const grouped = groupByDate(mine);

  return `
    <section class="card">
      <h2>Agenda Profesional</h2>
      <div class="filters">
        <input id="filterDate" type="date" value="${filteredDate}" />
        <select id="filterStatus">
          <option value="">Todos los estados</option>
          ${['pendiente', 'confirmado', 'cancelado'].map((s) => `<option value="${s}" ${s === filteredStatus ? 'selected' : ''}>${s}</option>`).join('')}
        </select>
      </div>
      ${Object.entries(grouped)
        .map(([date, items]) => `<h4>${date}</h4>${renderAppointments(items, false, true)}`)
        .join('') || '<p>No hay turnos para mostrar.</p>'}
    </section>
  `;
}

function renderAdmin() {
  return `
    <section class="card">
      <h2>Panel Admin</h2>
      <h3>Todos los turnos</h3>
      ${renderAppointments(db.appointments, false, false, true)}
      <h3>Bloquear horario / día</h3>
      <div class="inline-form">
        ${professionalSelect('blockProfessional')}
        <input id="blockDate" type="date" />
        <input id="blockTime" type="time" />
        <button id="blockBtn">Bloquear</button>
      </div>
      <h3>Dar turno manual</h3>
      <div class="inline-form">
        ${userSelect('manualUser', 'usuario')}
        ${professionalSelect('manualProfessional')}
        <input id="manualService" placeholder="Servicio" />
        <input id="manualDate" type="date" />
        <input id="manualTime" type="time" />
        <button id="manualBtn">Crear</button>
      </div>
    </section>
  `;
}

function renderSuperAdmin() {
  return `
    <section class="card">
      <h2>SuperAdmin</h2>
      <h3>CRUD profesionales</h3>
      <div class="inline-form">
        <input id="proName" placeholder="Nombre" />
        <input id="proServices" placeholder="Servicios (,)">
        <button id="addProBtn">Agregar profesional</button>
      </div>
      <ul>${db.professionals.map((p) => `<li>${p.name} — ${p.services.join(', ')} <button data-del-pro="${p.id}">Eliminar</button></li>`).join('')}</ul>

      <h3>Usuarios y cambio de rol</h3>
      <ul>${db.users
        .map(
          (u) => `<li>${u.name} (${u.role}) <select data-role-user="${u.id}">${['usuario', 'profesional', 'admin', 'superadmin']
            .map((r) => `<option value="${r}" ${r === u.role ? 'selected' : ''}>${r}</option>`)
            .join('')}</select></li>`,
        )
        .join('')}</ul>

      <h3>Bloqueos recurrentes por día de semana</h3>
      <div class="inline-form">
        ${professionalSelect('recPro')}
        <select id="recWeekday">${['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado']
          .map((d, i) => `<option value="${i}">${d}</option>`)
          .join('')}</select>
        <input id="recTime" type="time" />
        <button id="recBtn">Agregar bloqueo recurrente</button>
      </div>
      <ul>${db.recurringBlocks
        .map((b) => `<li>${findProfessional(b.professionalId)?.name || ''} - día ${b.weekday} ${b.time || '(todo el día)'}</li>`)
        .join('')}</ul>
    </section>
  `;
}

function bindCommonActions() {
  document.querySelectorAll('[data-cancel]').forEach((btn) =>
    btn.addEventListener('click', () => {
      const ap = db.appointments.find((a) => a.id === btn.dataset.cancel);
      ap.status = 'cancelado';
      save();
      render();
    }),
  );

  document.querySelectorAll('[data-confirm]').forEach((btn) =>
    btn.addEventListener('click', () => {
      const ap = db.appointments.find((a) => a.id === btn.dataset.confirm);
      ap.status = 'confirmado';
      save();
      render();
    }),
  );

  if (currentUser.role === 'usuario') {
    const sync = () => {
      stepData.professionalId = document.querySelector('#stepPro').value;
      stepData.service = document.querySelector('#stepService').value;
      stepData.date = document.querySelector('#stepDate').value;
      stepData.time = document.querySelector('#stepTime').value;
      render();
    };
    ['#stepPro', '#stepService', '#stepDate', '#stepTime'].forEach((id) => document.querySelector(id)?.addEventListener('change', sync));
    document.querySelector('#bookBtn')?.addEventListener('click', () => {
      if (!stepData.professionalId || !stepData.service || !stepData.date || !stepData.time) return alert('Completá los 4 pasos.');
      db.appointments.push({
        id: uid('a'),
        userId: currentUser.id,
        professionalId: stepData.professionalId,
        service: stepData.service,
        date: stepData.date,
        time: stepData.time,
        status: 'pendiente',
      });
      stepData = { professionalId: '', service: '', date: '', time: '' };
      save();
      render();
    });
  }

  if (currentUser.role === 'profesional') {
    ['#filterDate', '#filterStatus'].forEach((id) => document.querySelector(id)?.addEventListener('change', render));
  }

  if (currentUser.role === 'admin' || currentUser.role === 'superadmin') {
    document.querySelector('#blockBtn')?.addEventListener('click', () => {
      db.blocks.push({ id: uid('b'), professionalId: val('#blockProfessional'), date: val('#blockDate'), time: val('#blockTime') || null });
      save();
      render();
    });
    document.querySelector('#manualBtn')?.addEventListener('click', () => {
      db.appointments.push({
        id: uid('a'),
        userId: val('#manualUser'),
        professionalId: val('#manualProfessional'),
        service: val('#manualService'),
        date: val('#manualDate'),
        time: val('#manualTime'),
        status: 'confirmado',
      });
      save();
      render();
    });
  }

  if (currentUser.role === 'superadmin') {
    document.querySelector('#addProBtn')?.addEventListener('click', () => {
      const id = uid('p');
      db.professionals.push({
        id,
        name: val('#proName'),
        services: val('#proServices').split(',').map((s) => s.trim()).filter(Boolean),
        weeklySchedule: { 1: ['09:00', '09:30'], 3: ['14:00', '14:30'] },
      });
      save();
      render();
    });
    document.querySelectorAll('[data-del-pro]').forEach((btn) =>
      btn.addEventListener('click', () => {
        db.professionals = db.professionals.filter((p) => p.id !== btn.dataset.delPro);
        save();
        render();
      }),
    );
    document.querySelectorAll('[data-role-user]').forEach((sel) =>
      sel.addEventListener('change', () => {
        const u = db.users.find((x) => x.id === sel.dataset.roleUser);
        u.role = sel.value;
        save();
        render();
      }),
    );
    document.querySelector('#recBtn')?.addEventListener('click', () => {
      db.recurringBlocks.push({
        id: uid('rb'),
        professionalId: val('#recPro'),
        weekday: Number(val('#recWeekday')),
        time: val('#recTime') || null,
      });
      save();
      render();
    });
  }
}

function renderAppointments(items, canCancel = false, canConfirm = false, adminView = false) {
  if (!items.length) return '<p>No hay turnos.</p>';
  return `<table><thead><tr><th>Fecha</th><th>Hora</th><th>Paciente</th><th>Profesional</th><th>Servicio</th><th>Estado</th><th>Acciones</th></tr></thead><tbody>${items
    .map((a) => {
      const user = db.users.find((u) => u.id === a.userId)?.name || '-';
      const professional = findProfessional(a.professionalId)?.name || '-';
      return `<tr>
        <td>${a.date}</td><td>${a.time}</td><td>${user}</td><td>${professional}</td><td>${a.service}</td><td>${a.status}</td>
        <td>
          ${canCancel && a.status !== 'cancelado' ? `<button data-cancel="${a.id}">Cancelar</button>` : ''}
          ${canConfirm && a.status === 'pendiente' ? `<button data-confirm="${a.id}">Confirmar</button>` : ''}
          ${adminView && a.status !== 'cancelado' ? `<button data-cancel="${a.id}">Cancelar</button>` : ''}
        </td>
      </tr>`;
    })
    .join('')}</tbody></table>`;
}

function groupByDate(list) {
  return list.reduce((acc, it) => {
    if (!acc[it.date]) acc[it.date] = [];
    acc[it.date].push(it);
    return acc;
  }, {});
}

function professionalSelect(id) {
  return `<select id="${id}">${db.professionals.map((p) => `<option value="${p.id}">${p.name}</option>`).join('')}</select>`;
}

function userSelect(id, role) {
  return `<select id="${id}">${db.users
    .filter((u) => u.role === role)
    .map((u) => `<option value="${u.id}">${u.name}</option>`)
    .join('')}</select>`;
}

function findProfessional(id) {
  return db.professionals.find((p) => p.id === id);
}

function val(selector) {
  return document.querySelector(selector)?.value?.trim() || '';
}

render();
