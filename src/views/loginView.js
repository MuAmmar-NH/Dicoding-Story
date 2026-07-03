import { apiLogin } from '../js/api.js';
import { navigate } from '../js/navigation.js';

export function renderLoginView() {
  const main = document.getElementById('main');
  main.innerHTML = `
    <div class="container">
      <div class="card">
        <h1>Login</h1>
        <form id="loginForm" class="form">
          <label for="loginEmail">Email</label>
          <input id="loginEmail" type="email" required />
          <label for="loginPassword">Password</label>
          <input id="loginPassword" type="password" required />
          <div style="display:flex;gap:8px">
            <button class="btn" type="submit">Login</button>
            <button class="btn secondary" type="button" id="toRegister">Register</button>
          </div>
        </form>
      </div>
    </div>
  `;

  document.getElementById('toRegister').addEventListener('click', () => navigate('#/register'));
  document.getElementById('loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('loginEmail').value;
    const password = document.getElementById('loginPassword').value;
    
    try {
      const res = await apiLogin({ email, password });
      if (!res.error) {
        localStorage.setItem('token', res.loginResult.token);
        localStorage.setItem('userName', res.loginResult.name); // ADD THIS
        alert('Login berhasil ✅');
        navigate('#/stories');
      } else {
        alert('Login gagal: ' + res.message);
      }
    } catch (error) {
      console.error('Login error:', error);
      alert('Login gagal: ' + error.message);
    }
  });
}

export default renderLoginView;