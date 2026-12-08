/* =========================================================
   INTEGRATEL — Módulo de sitios
   Consulta por SITE NUMBER
   ========================================================= */

const API_BASE = window.INTEGRATEL_API_URL || 'http://localhost:3000/api';

const logoutButton = document.querySelector('#logout-button');

const searchForm = document.querySelector('#search-form');
const searchStatus = document.querySelector('#search-status');
const resultsPanel = document.querySelector('#results-panel');
const resultsBody = document.querySelector('#results-body');
const resultsCount = document.querySelector('#results-count');

const siteMap = document.querySelector('#site-map');
const siteMapFrame = document.querySelector('#site-map-frame');
const siteMapTitle = document.querySelector('#site-map-title');
const siteMapExternal = document.querySelector('#site-map-external');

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

/* ---------------- Consulta por SITE NUMBER ---------------- */

/**
 * Texto de búsqueda para el mapa: usa las coordenadas exactas si existen;
 * si no, busca por SITE NUMBER y ubicación.
 */
function buildMapsQuery(sitio) {
  const hasCoordinates =
    sitio.decimalLatitude !== null &&
    sitio.decimalLatitude !== undefined &&
    sitio.decimalLatitude !== '' &&
    sitio.decimalLongitude !== null &&
    sitio.decimalLongitude !== undefined &&
    sitio.decimalLongitude !== '' &&
    Number.isFinite(Number(sitio.decimalLatitude)) &&
    Number.isFinite(Number(sitio.decimalLongitude));

  if (hasCoordinates) {
    return `${Number(sitio.decimalLatitude)},${Number(sitio.decimalLongitude)}`;
  }

  return [sitio.siteNumber || sitio.assetName, sitio.municipality, sitio.department]
    .filter(Boolean)
    .join(', ');
}

/** Enlace para abrir el sitio en Google Maps. */
function buildMapsUrl(sitio) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    buildMapsQuery(sitio)
  )}`;
}

/** URL del mapa incrustado (iframe) dentro de la página. */
function buildMapsEmbedUrl(sitio) {
  return `https://maps.google.com/maps?q=${encodeURIComponent(
    buildMapsQuery(sitio)
  )}&z=16&output=embed`;
}

/** Muestra el mapa del sitio seleccionado dentro de la misma página. */
function showSiteMap(sitio, { scroll = false } = {}) {
  if (!siteMap || !siteMapFrame || !sitio) return;

  const siteNumber = displayValue(sitio.siteNumber || sitio.assetName);

  siteMapTitle.textContent = `Ubicación · ${siteNumber}`;
  siteMapFrame.src = buildMapsEmbedUrl(sitio);

  if (siteMapExternal) {
    siteMapExternal.href = buildMapsUrl(sitio);
  }

  siteMap.hidden = false;

  if (scroll) {
    siteMap.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
}

function renderSitios(sitios) {
  if (!sitios || sitios.length === 0) {
    resultsPanel.hidden = true;
    resultsBody.innerHTML = '';
    if (siteMap) siteMap.hidden = true;
    return;
  }

  const CARD_FIELDS = [
    ['ASSET NAME', 'assetName'],
    ['TOWER SITE TYPE', 'towerSiteType'],
    ['TOWER HEIGHT', 'towerHeight'],
    ['DEPARTMENT', 'department'],
    ['MUNICIPALITY', 'municipality'],
    ['REGIÓN OPERATIVA', 'regionOperativa'],
    ['DECIMAL LATITUDE', 'decimalLatitude'],
    ['DECIMAL LONGITUDE', 'decimalLongitude'],
    ['DIRECCIÓN', 'direccion'],
  ];

  resultsBody.innerHTML = sitios
    .map((sitio, index) => {
      const siteNumber = displayValue(sitio.siteNumber || sitio.assetName);
      const mapsUrl = buildMapsUrl(sitio);

      const fields = CARD_FIELDS.map(
        ([label, key]) => `
          <div class="site-card-field">
            <dt>${label}</dt>
            <dd>${escapeHtml(displayValue(sitio[key]))}</dd>
          </div>
        `
      ).join('');

      return `
        <article class="site-card">
          <div class="site-card-head">
            <a class="site-card-title" href="${escapeHtml(mapsUrl)}" target="_blank"
              rel="noopener noreferrer" data-site-index="${index}"
              title="Ver en el mapa">${escapeHtml(siteNumber)}</a>
            <a class="map-link-pin" href="${escapeHtml(mapsUrl)}" target="_blank"
              rel="noopener noreferrer" data-site-index="${index}"
              title="Ver en el mapa">📍</a>
          </div>
          <dl class="site-card-fields">${fields}</dl>
        </article>
      `;
    })
    .join('');

  // Al hacer clic en un resultado, el mapa se actualiza dentro de la página.
  resultsBody.querySelectorAll('[data-site-index]').forEach((link) => {
    link.addEventListener('click', (event) => {
      event.preventDefault();
      showSiteMap(sitios[Number(link.dataset.siteIndex)], { scroll: true });
    });
  });

  resultsCount.textContent = `${sitios.length} ${sitios.length === 1 ? 'resultado' : 'resultados'}`;
  resultsPanel.hidden = false;

  // Muestra directamente la ubicación del primer resultado.
  showSiteMap(sitios[0]);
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
