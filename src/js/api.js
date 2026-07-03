export const BASE_URL = "https://story-api.dicoding.dev/v1";

export async function apiRegister({ name, email, password }) {
  const res = await fetch(`${BASE_URL}/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, email, password }),
  });
  return res.json();
}

export async function apiLogin({ email, password }) {
  const res = await fetch(`${BASE_URL}/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  return res.json();
}

export async function apiUploadStory(formData, token) {
  const res = await fetch(`${BASE_URL}/stories`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: formData,
  });
  return res.json();
}

export async function apiGetStories(token) {
  const res = await fetch(`${BASE_URL}/stories?location=1`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return res.json();
}
