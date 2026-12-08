/* =========================================================
   INTEGRATEL — Panel de módulos
   ========================================================= */

const panelUser = document.querySelector('#panel-user');
const panelForm = document.querySelector('#panel-form');
const panelStatus = document.querySelector('#panel-status');
const logoutButton = document.querySelector('#logout-button');

const MODULE_NAMES = {
  sitios: 'Sitios',
  contabilidad: 'Contabilidad',
  'recursos-humanos': 'Recursos Humanos',
  seguimiento: 'Seguimiento',
  facturacion: 'Facturación',
};

/* Muestra el nombre del usuario que inició sesión */
try {
  const storedUser = JSON.parse(localStorage.getItem('integratel_user') || 'null');
  if (storedUser && storedUser.nombre && panelUser) {
    panelUser.textContent = storedUser.nombre;
  }
} catch {
  /* Si no hay sesión guardada, se conserva el texto por defecto */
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
