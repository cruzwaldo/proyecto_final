/* =========================================================
   INTEGRATEL — Panel de módulos
   ========================================================= */

const API_BASE = window.INTEGRATEL_API_URL || 'http://localhost:3000/api';

const panelUser = document.querySelector('#panel-user');
const panelForm = document.querySelector('#panel-form');
const panelStatus = document.querySelector('#panel-status');
const logoutButton = document.querySelector('#logout-button');

const adminSection = document.querySelector('#admin-section');
const adminList = document.querySelector('#admin-list');
const adminCount = document.querySelector('#admin-count');
const adminStatus = document.querySelector('#admin-status');

const MODULE_NAMES = {
  sitios: 'Sitios',
  contabilidad: 'Contabilidad',
  'recursos-humanos': 'Recursos Humanos',
  seguimiento: 'Seguimiento',
  facturacion: 'Facturación',
};

const ESTADO_LABELS = {
  pendiente: 'Pendiente',
  aprobado: 'Aprobado',
  rechazado: 'Rechazado',
};

/* ---------------- Utilidades ---------------- */

function getToken() {
  return localStorage.getItem('integratel_token') || '';
}

function getStoredUser() {
  try {
    return JSON.parse(localStorage.getItem('integratel_user') || 'null');
  } catch {
    return null;
  }
}

function saveStoredUser(user) {
  try {
    localStorage.setItem('integratel_user', JSON.stringify(user));
  } catch {
    /* Ignorar errores de almacenamiento */
  }
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => {
    const entities = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    };
    return entities[character];
  });
}

function formatDate(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('es-CO', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function setAdminStatus(message, type = 'info') {
  if (!adminStatus) return;
  adminStatus.textContent = message;
  adminStatus.className = `form-status is-visible ${type}`;
}

async function apiAuth(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${getToken()}`,
      ...(options.headers || {}),
    },
  });

  let data = {};
  try {
    data = await response.json();
  } catch {
    data = {};
  }

  if (!response.ok) {
    throw new Error(data.message || 'No se pudo completar la acción');
  }

  return data;
}

/* ---------------- Administración de cuentas ---------------- */

function renderAdminUsers(usuarios) {
  if (!adminList) return;

  if (!usuarios.length) {
    adminList.innerHTML = '<p class="admin-empty">No hay cuentas registradas.</p>';
    return;
  }

  adminList.innerHTML = usuarios
    .map((user) => {
      const estado = ESTADO_LABELS[user.estado] ? user.estado : 'pendiente';
      const puedeAprobar = estado !== 'aprobado';
      const puedeRechazar = estado !== 'rechazado';

      return `
        <article class="admin-user">
          <div class="admin-user-info">
            <strong>${escapeHtml(user.nombre)}</strong>
            <span>${escapeHtml(user.correo)}</span>
            <small>
              ${escapeHtml(user.cargo || 'Sin cargo')}
              ${user.creadoEn ? ` · ${formatDate(user.creadoEn)}` : ''}
              ${user.rol === 'superadmin' ? ' · Superusuario' : ''}
            </small>
          </div>

          <span class="admin-badge is-${estado}">
            ${ESTADO_LABELS[estado]}
          </span>

          <div class="admin-actions">
            ${
              puedeAprobar
                ? `<button type="button" class="btn btn-sm admin-approve"
                     data-action="aprobado" data-id="${user.id}">Aprobar</button>`
                : ''
            }
            ${
              puedeRechazar
                ? `<button type="button" class="btn btn-sm admin-reject"
                     data-action="rechazado" data-id="${user.id}">Rechazar</button>`
                : ''
            }
          </div>
        </article>
      `;
    })
    .join('');

  adminList.querySelectorAll('button[data-action]').forEach((button) => {
    button.addEventListener('click', () => {
      updateUserStatus(button.dataset.id, button.dataset.action, button);
    });
  });
}

async function loadAdminUsers() {
  if (!adminSection || !adminList) return;

  adminList.innerHTML = '<p class="admin-empty">Cargando cuentas...</p>';

  try {
    const data = await apiAuth('/auth/usuarios');
    const usuarios = data.usuarios || [];

    renderAdminUsers(usuarios);

    if (adminCount) {
      adminCount.textContent = `${data.total} ${
        data.total === 1 ? 'cuenta' : 'cuentas'
      }`;
    }
  } catch (error) {
    adminList.innerHTML = '';
    setAdminStatus(error.message, 'error');
  }
}

async function updateUserStatus(id, estado, button) {
  if (!button) return;

  const originalText = button.textContent;
  button.disabled = true;
  button.textContent = 'Guardando...';

  try {
    const data = await apiAuth(`/auth/usuarios/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ estado }),
    });

    const nombre = data.user?.nombre || 'La cuenta';
    const label = ESTADO_LABELS[estado] || estado;

    setAdminStatus(`${nombre}: estado actualizado a ${label}.`, 'success');
    await loadAdminUsers();
  } catch (error) {
    setAdminStatus(error.message, 'error');
    button.disabled = false;
    button.textContent = originalText;
  }
}

async function initSession() {
  const storedUser = getStoredUser();

  if (storedUser && storedUser.nombre && panelUser) {
    panelUser.textContent = storedUser.nombre;
  }

  if (!getToken()) return;

  try {
    const data = await apiAuth('/auth/perfil');
    const user = { ...(storedUser || {}), ...data.user };
    saveStoredUser(user);

    if (panelUser && user.nombre) {
      panelUser.textContent = user.nombre;
    }

    if (user.rol === 'superadmin' && adminSection) {
      adminSection.hidden = false;
      await loadAdminUsers();
    }
  } catch {
    /* Si la sesión no es válida, se conserva el contenido básico del panel */
  }
}

/* Preselecciona el módulo indicado en la URL (?modulo=...) */
if (panelForm) {
  const requestedModule = new URLSearchParams(window.location.search).get('modulo');
  if (requestedModule) {
    const radio = panelForm.querySelector(
      `input[name="modulo"][value="${requestedModule}"]`
    );
    if (radio) radio.checked = true;
  }
}

/* Selección del módulo */
if (panelForm) {
  panelForm.addEventListener('submit', (event) => {
    event.preventDefault();

    const selected = panelForm.querySelector('input[name="modulo"]:checked');

    panelStatus.className = 'form-status is-visible error';

    if (!selected) {
      panelStatus.textContent = 'Selecciona un módulo para continuar.';
      return;
    }

    const moduleName = MODULE_NAMES[selected.value] || selected.value;

    localStorage.setItem('integratel_modulo', selected.value);

    if (selected.value === 'sitios') {
      window.location.href = './sitios.html';
      return;
    }

    if (selected.value === 'contabilidad') {
      window.location.href = './contabilidad.html';
      return;
    }

    panelStatus.className = 'form-status is-visible success';
    panelStatus.textContent = `Has seleccionado el módulo ${moduleName}. Muy pronto estará disponible.`;
  });
}

/* Cerrar sesión */
if (logoutButton) {
  logoutButton.addEventListener('click', () => {
    localStorage.removeItem('integratel_token');
    localStorage.removeItem('integratel_user');
    localStorage.removeItem('integratel_modulo');
    window.location.href = './login.html';
  });
}

initSession();
