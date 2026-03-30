const CLIENT_ID = window.GOOGLE_CLIENT_ID || "";

export const isConfigured = () => Boolean(CLIENT_ID);

export const initGoogleAuth = () => new Promise((resolve) => {
  if (typeof window.google !== "undefined") { resolve(); return; }
  const s = document.createElement("script");
  s.src = "https://accounts.google.com/gsi/client";
  s.async = true; s.defer = true; s.onload = resolve;
  document.head.appendChild(s);
});

export const signIn = () => new Promise((resolve, reject) => {
  if (!window.google) { reject(new Error("Google auth not loaded")); return; }
  const client = window.google.accounts.oauth2.initTokenClient({
    client_id: CLIENT_ID,
    scope: "openid email profile https://www.googleapis.com/auth/drive",
    callback: (resp) => {
      if (resp.error) reject(new Error(resp.error));
      else resolve(resp.access_token);
    },
  });
  client.requestAccessToken({ prompt: "select_account" });
});

export const getUserInfo = async (token) => {
  const res = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error("Failed to get user info");
  return res.json();
};

let _token = null;
export const setToken = (t) => { _token = t; };
export const getAccessToken = () => _token;
export const ensureValidToken = () => Promise.resolve();
export const signOut = () => {
  _token = null;
  if (window.google?.accounts?.id) window.google.accounts.id.disableAutoSelect();
};
