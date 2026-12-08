/* =========================================================
   INTEGRATEL — Módulo de sitios
   Carga de Excel y consulta por ASSET NAME
   ========================================================= */

const API_BASE = window.INTEGRATEL_API_URL || 'http://localhost:3000/api';

const uploadForm = document.querySelector('#upload-form');
const fileInput = document.querySelector('#archivo');
const fileName = document.querySelector('#file-name');
const uploadStatus = document.querySelector('#upload-status');
const logoutButton = document.querySelector('#logout-button');

const searchForm = document.querySelector('#search-form');
const searchStatus = document.querySelector('#search-status');
const resultsPanel = document.querySelector('#results-panel');
const resultsBody = document.querySelector('#results-body');
const resultsCount = document.querySelector('#results-count');

const DEFAULT_FILE_TEXT = 'Ningún archivo adjunto';

/* ---------------- Utilidades ---------------- */

function setStatus(element, message, type = 'info') {
  if (!element) return;
  element.textContent = message;
  element.className = `form-status is-visible ${type}`;
}

function clearStatus(element) {
  if (!element) return;
  element.textContent = '';
  element.className = 'form-status';
}

function setLoading(button, loading, loadingText) {
  if (!button) return;
  if (loading) {
    button.dataset.originalText = button.textContent;
    button.textContent = loadingText;
    button.disabled = true;
  } else {
    button.textContent = button.dataset.originalText || button.textContent;
    button.disabled = false;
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

function displayValue(value) {
  if (value === null || value === undefined || value === '') return '—';
  return value;
}

async function readJson(response) {
  try {
    return await response.json();
  } catch {
    return {};
  }
}

/* ---------------- Carga de archivo ---------------- */

function updateFileLabel(file) {
  if (!file) {
    fileName.textContent = DEFAULT_FILE_TEXT;
    fileName.classList.remove('has-file');
    return;
  }

  fileName.textContent = file.name;
  fileName.classList.add('has-file');
}

if (fileInput) {
  fileInput.addEventListener('change', () => {
    updateFileLabel(fileInput.files[0]);
    clearStatus(uploadStatus);
  });
}

if (uploadForm) {
  const submitButton = uploadForm.querySelector('button[type="submit"]');

  uploadForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearStatus(uploadStatus);

    const file = fileInput.files[0];

    if (!file) {
      setStatus(uploadStatus, 'Adjunta un archivo para cargar.', 'error');
      return;
    }

    const formData = new FormData();
    formData.append('archivo', file);

    setLoading(submitButton, true, 'Cargando archivo...');

    try {
      const response = await fetch(`${API_BASE}/sitios/import`, {
        method: 'POST',
        body: formData,
      });

      const data = await readJson(response);

      if (!response.ok) {
        throw new Error(data.message || 'No se pudo procesar el archivo.');
      }

      setStatus(uploadStatus, data.message, 'success');

      uploadForm.reset();
      updateFileLabel(null);
    } catch (error) {
      setStatus(uploadStatus, error.message, 'error');
    } finally {
      setLoading(submitButton, false);
    }
  });
}

/* ---------------- Consulta por ASSET NAME ---------------- */

function renderSitios(sitios) {
  if (!sitios || sitios.length === 0) {
    resultsPanel.hidden = true;
    resultsBody.innerHTML = '';
    return;
  }

  resultsBody.innerHTML = sitios
    .map(
      (sitio) => `
        <tr>
          <td>${escapeHtml(displayValue(sitio.assetName))}</td>
          <td>${escapeHtml(displayValue(sitio.towerSiteType))}</td>
          <td>${escapeHtml(displayValue(sitio.towerHeight))}</td>
          <td>${escapeHtml(displayValue(sitio.department))}</td>
          <td>${escapeHtml(displayValue(sitio.municipality))}</td>
          <td>${escapeHtml(displayValue(sitio.regionOperativa))}</td>
          <td>${escapeHtml(displayValue(sitio.decimalLatitude))}</td>
          <td>${escapeHtml(displayValue(sitio.decimalLongitude))}</td>
          <td>${escapeHtml(displayValue(sitio.direccion))}</td>
        </tr>
      `
    )
    .join('');

  resultsCount.textContent = `${sitios.length} ${sitios.length === 1 ? 'resultado' : 'resultados'}`;
  resultsPanel.hidden = false;
}

if (searchForm) {
  const submitButton = searchForm.querySelector('button[type="submit"]');

  searchForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearStatus(searchStatus);

    const siteNumber = searchForm.siteNumber.value.trim();

    if (!siteNumber) {
      setStatus(searchStatus, 'Ingresa un SITE NUMBER para buscar.', 'error');
      return;
    }

    setLoading(submitButton, true, 'Buscando...');

    try {
      const response = await fetch(
        `${API_BASE}/sitios?siteNumber=${encodeURIComponent(siteNumber)}`
      );

      const data = await readJson(response);

      if (response.status === 404) {
        renderSitios([]);
        setStatus(searchStatus, data.message || 'No se encontraron sitios.', 'info');
        return;
      }

      if (!response.ok) {
        throw new Error(data.message || 'No se pudo realizar la consulta.');
      }

      renderSitios(data.sitios || []);
      setStatus(
        searchStatus,
        `Se encontraron ${data.total} registro(s) para "${siteNumber}".`,
        'success'
      );
    } catch (error) {
      renderSitios([]);
      setStatus(searchStatus, error.message, 'error');
    } finally {
      setLoading(submitButton, false);
    }
  });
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
