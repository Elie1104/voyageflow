const { api, escapeHtml } = VoyageFlow;

function showError(message) {
  document.querySelector('#formAlert').innerHTML = `<div class="alert alert-danger"><i class="bi bi-exclamation-circle me-2"></i>${escapeHtml(message)}</div>`;
}

async function redirectIfConnected() {
  const { user } = await api('/api/auth/me');
  if (user) location.href = user.role === 'admin' ? '/admin' : '/dashboard';
}

document.addEventListener('DOMContentLoaded', async () => {
  await redirectIfConnected();
  const loginForm = document.querySelector('#loginForm');
  const registerForm = document.querySelector('#registerForm');
  const form = loginForm || registerForm;
  if (!form) return;

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const button = form.querySelector('button[type="submit"]');
    const original = button.innerHTML;
    button.disabled = true;
    button.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Traitement';
    document.querySelector('#formAlert').innerHTML = '';

    try {
      const payload = Object.fromEntries(new FormData(form).entries());
      const endpoint = loginForm ? '/api/auth/login' : '/api/auth/register';
      const result = await api(endpoint, { method: 'POST', body: JSON.stringify(payload) });
      location.href = result.user.role === 'admin' ? '/admin' : '/dashboard';
    } catch (error) {
      showError(error.message);
      button.disabled = false;
      button.innerHTML = original;
    }
  });
});
