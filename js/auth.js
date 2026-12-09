const API_BASE = window.INTEGRATEL_API_URL || 'http://localhost:3000/api';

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

async function apiRequest(path, { method = 'POST', body } = {}) {
  let response;

  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error(
      'No se pudo conectar con el servidor. Verifica que el backend esté activo.'
    );
  }

  let data = {};
  try {
    data = await response.json();
  } catch {
    data = {};
  }

  if (!response.ok) {
    throw new Error(data.message || 'Ocurrió un error inesperado. Intenta nuevamente.');
  }

  return data;
}

function saveSession(data) {
  if (data.token) {
    localStorage.setItem('integratel_token', data.token);
  }
  if (data.user) {
    localStorage.setItem('integratel_user', JSON.stringify(data.user));
  }
}

/* ---------------- Iniciar sesión ---------------- */

const loginForm = document.querySelector('#login-form');

if (loginForm) {
  const status = document.querySelector('#login-status');
  const submitButton = loginForm.querySelector('button[type="submit"]');

  const flash = sessionStorage.getItem('integratel_flash');
  if (flash) {
    setStatus(status, flash, 'info');
    sessionStorage.removeItem('integratel_flash');
  }

  loginForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearStatus(status);

    const nombre = loginForm.nombre.value.trim();
    const password = loginForm.password.value;

    if (!nombre || !password) {
      setStatus(status, 'Ingresa tu nombre o correo y tu contraseña.', 'error');
      return;
    }

    setLoading(submitButton, true, 'Ingresando...');

    try {
      const data = await apiRequest('/auth/login', {
        body: { nombre, password },
      });

      saveSession(data);
      setStatus(status, `Bienvenido, ${data.user.nombre}. Redirigiendo...`, 'success');

      setTimeout(() => {
        window.location.href = './panel.html';
      }, 1200);
    } catch (error) {
      setStatus(status, error.message, 'error');
      setLoading(submitButton, false);
    }
  });
}

/* ---------------- Crear cuenta ---------------- */

const registerForm = document.querySelector('#register-form');

if (registerForm) {
  const status = document.querySelector('#register-status');
  const submitButton = registerForm.querySelector('button[type="submit"]');

  registerForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearStatus(status);

    const payload = {
      nombre: registerForm.nombre.value.trim(),
      correo: registerForm.correo.value.trim(),
      direccion: registerForm.direccion.value.trim(),
      telefono: registerForm.telefono.value.trim(),
      cargo: registerForm.cargo.value.trim(),
      password: registerForm.password.value,
    };

    if (Object.values(payload).some((value) => !value)) {
      setStatus(status, 'Completa todos los campos para crear tu cuenta.', 'error');
      return;
    }

    if (payload.password.length < 8) {
      setStatus(status, 'La contraseña debe tener mínimo 8 caracteres.', 'error');
      return;
    }

    setLoading(submitButton, true, 'Creando cuenta...');

    try {
      const data = await apiRequest('/auth/register', { body: payload });

      if (data.token) {
        saveSession(data);
        setStatus(status, 'Cuenta creada correctamente. Redirigiendo...', 'success');

        setTimeout(() => {
          window.location.href = './panel.html';
        }, 1400);
        return;
      }

      registerForm.reset();
      setLoading(submitButton, false);
      setStatus(
        status,
        data.message ||
          'Cuenta creada. Queda pendiente de aprobación por el superusuario.',
        'success'
      );

      sessionStorage.setItem(
        'integratel_flash',
        'Tu cuenta está pendiente de aprobación. Te notificaremos por correo cuando sea aprobada.'
      );
    } catch (error) {
      setStatus(status, error.message, 'error');
      setLoading(submitButton, false);
    }
  });
}

/* ---------------- Recuperar contraseña ---------------- */

const forgotForm = document.querySelector('#forgot-form');

if (forgotForm) {
  const status = document.querySelector('#forgot-status');
  const submitButton = forgotForm.querySelector('button[type="submit"]');

  forgotForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearStatus(status);

    const correo = forgotForm.correo.value.trim();
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!correo) {
      setStatus(status, 'Ingresa tu correo electrónico.', 'error');
      return;
    }

    if (!emailPattern.test(correo)) {
      setStatus(status, 'Ingresa un correo electrónico válido.', 'error');
      return;
    }

    setLoading(submitButton, true, 'Enviando...');

    try {
      const data = await apiRequest('/auth/forgot-password', {
        body: { correo },
      });

      setStatus(status, data.message, 'success');

      if (data.resetUrl) {
        const link = document.createElement('a');
        link.href = data.resetUrl;
        link.textContent = 'Abrir enlace de recuperación (modo desarrollo)';
        status.append(document.createElement('br'), link);
      }

      setLoading(submitButton, false);
      forgotForm.reset();
    } catch (error) {
      setStatus(status, error.message, 'error');
      setLoading(submitButton, false);
    }
  });
}

/* ---------------- Nueva contraseña ---------------- */

const resetForm = document.querySelector('#reset-form');

if (resetForm) {
  const status = document.querySelector('#reset-status');
  const submitButton = resetForm.querySelector('button[type="submit"]');
  const token = new URLSearchParams(window.location.search).get('token');

  if (!token) {
    setStatus(
      status,
      'El enlace de recuperación no es válido. Solicita uno nuevo.',
      'error'
    );
    submitButton.disabled = true;
  }

  resetForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearStatus(status);

    const password = resetForm.password.value;
    const confirmPassword = resetForm.confirmPassword.value;

    if (password.length < 8) {
      setStatus(status, 'La contraseña debe tener mínimo 8 caracteres.', 'error');
      return;
    }

    if (password !== confirmPassword) {
      setStatus(status, 'Las contraseñas no coinciden.', 'error');
      return;
    }

    setLoading(submitButton, true, 'Actualizando...');

    try {
      const data = await apiRequest('/auth/reset-password', {
        body: { token, password },
      });

      setStatus(status, `${data.message}. Redirigiendo...`, 'success');
      sessionStorage.setItem(
        'integratel_flash',
        'Tu contraseña fue actualizada. Ya puedes iniciar sesión.'
      );

      setTimeout(() => {
        window.location.href = './login.html';
      }, 1600);
    } catch (error) {
      setStatus(status, error.message, 'error');
      setLoading(submitButton, false);
    }
  });
}
