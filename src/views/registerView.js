import { apiRegister } from "../js/api.js";
import { navigate } from "../js/navigation.js";

export function renderRegisterView() {
  const main = document.getElementById("main");
  main.innerHTML = `
    <div class="container">
      <div class="card">
        <h1>Register</h1>
        <form id="registerForm" class="form">
          <label for="regName">Nama</label>
          <input id="regName" type="text" required />
          <label for="regEmail">Email</label>
          <input id="regEmail" type="email" required />
          <label for="regPassword">Password</label>
          <input id="regPassword" type="password" required />
          <div style="display:flex;gap:8px">
            <button class="btn" type="submit">Register</button>
            <button class="btn secondary" id="toLogin" type="button">Login</button>
          </div>
        </form>
      </div>
    </div>
  `;

  document
    .getElementById("toLogin")
    .addEventListener("click", () => navigate("#/login"));
  const regName = document.getElementById("regName");
  const regEmail = document.getElementById("regEmail");
  const regPassword = document.getElementById("regPassword");

  document
    .getElementById("registerForm")
    .addEventListener("submit", async (e) => {
      e.preventDefault();
      const name = regName.value,
        email = regEmail.value,
        password = regPassword.value;
      const res = await apiRegister({ name, email, password });
      alert(res.message || JSON.stringify(res));
      if (!res.error) navigate("#/login");
    });
}

export default renderRegisterView;
