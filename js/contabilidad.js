/* =========================================================
   INTEGRATEL — Módulo de contabilidad
   ========================================================= */

const logoutButton = document.querySelector('#logout-button');
const contabilidadStatus = document.querySelector('#contabilidad-status');
const finishCards = document.querySelectorAll('.fin-card');

let statusTimeout;

function showStatus(message) {
  if (!contabilidadStatus) return;

  window.clearTimeout(statusTimeout);

  contabilidadStatus.textContent = message;
  contabilidadStatus.className = 'form-status is-visible info';

  statusTimeout = window.setTimeout(() => {
    contabilidadStatus.className = 'form-status';
  }, 4200);
}

finishCards.forEach((card) => {
  card.addEventListener('click', (event) => {
    event.preventDefault();

    const modulo = card.dataset.modulo || 'Este submódulo';
    showStatus(`${modulo}: estará disponible próximamente.`);
  });
});

/* Si se llega con ?area=... (por ejemplo, desde un enlace directo) */
const areaSeleccionada = new URLSearchParams(window.location.search).get('area');

if (areaSeleccionada) {
  const card = document.querySelector(
    `.fin-card[href="?area=${CSS.escape(areaSeleccionada)}"]`
  );

  if (card) {
    const modulo = card.dataset.modulo || 'Este submódulo';
    showStatus(`${modulo}: estará disponible próximamente.`);
  }
}

/* ---------------- Cerrar sesión ---------------- */

if (logoutButton) {
  logoutButton.addEventListener('click', () => {
    localStorage.removeItem('integratel_token');
    localStorage.removeItem('integratel_user');
    localStorage.removeItem('integratel_modulo');
    window.location.href = './login.html';
  });
}
