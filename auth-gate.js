// Yksinkertainen selainpuolen kirjautumismuuri.
// HUOM: Tämä EI ole todellinen tietoturvaratkaisu – salasanan tiiviste (hash) on
// luettavissa sivun lähdekoodista, joten tekninen käyttäjä voisi periaatteessa
// ohittaa tarkistuksen. Tarkoitus on vain estää sivun sisällön näkyminen
// vahingossa tai sivullisille, kunnes vahvempi suojaus (esim. Cloudflare Access)
// otetaan käyttöön.
(function () {
  if (new URLSearchParams(window.location.search).get("demo") === "1") return;

  const unlockStorageKey = "mhu-tyokartta-unlocked-v2";
  const demoUserStorageKey = "mhu-tyokartta-demo-user-v1";
  const allowedAccounts = [
    { username: "veeti nurminen", passwordHashHex: "a14b555fc92f3a00b59c01e8955c5c209641cf34c0634005c53f43f7931a460f" },
    { username: "fluentdemo", passwordHashHex: "67781af5189cb7c757976476b11a75d6e31e2dca7a83be36f75c294f11143040" }
  ];

  if (localStorage.getItem(unlockStorageKey) === "1") return;

  async function sha256Hex(text) {
    const bytes = new TextEncoder().encode(text);
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    return Array.from(new Uint8Array(digest)).map(byte => byte.toString(16).padStart(2, "0")).join("");
  }

  document.documentElement.classList.add("auth-locked");

  const overlay = document.createElement("div");
  overlay.id = "auth-gate-overlay";
  overlay.innerHTML = `
    <form id="auth-gate-form">
      <label for="auth-language-select">Kieli / Language</label>
      <select id="auth-language-select" aria-label="Kieli / Language">
        <option value="fi">Suomi</option>
        <option value="en">English</option>
      </select>
      <h1>Kirjaudu sisään</h1>
      <p>Kirjaudu demoon. Älä syötä luottamuksellisia tietoja; tämä prototyyppi ei suojaa tietoja palvelintasolla.</p>
      <label for="auth-gate-username">Käyttäjätunnus</label>
      <input type="text" id="auth-gate-username" autocomplete="username" autofocus required>
      <label for="auth-gate-input">Salasana</label>
      <input type="password" id="auth-gate-input" autocomplete="current-password" required>
      <button type="submit">Jatka</button>
      <p id="auth-gate-error" hidden>Virheellinen käyttäjätunnus tai salasana. Yritä uudelleen.</p>
    </form>
  `;

  const style = document.createElement("style");
  style.textContent = `
    html.auth-locked body > *:not(#auth-gate-overlay) { visibility: hidden !important; }
    #auth-gate-overlay {
      position: fixed; inset: 0; z-index: 999999;
      display: flex; align-items: center; justify-content: center;
      background: #1c2321; font-family: system-ui, sans-serif;
    }
    #auth-gate-overlay form {
      background: #fff; padding: 2rem 2.5rem; border-radius: 12px;
      width: min(320px, 90vw); box-shadow: 0 10px 30px rgba(0,0,0,0.3);
      display: flex; flex-direction: column; gap: 0.75rem;
    }
    #auth-gate-overlay h1 { font-size: 1.25rem; margin: 0; }
    #auth-gate-overlay p { margin: 0; color: #555; font-size: 0.9rem; }
    #auth-gate-overlay label { margin-bottom: -0.5rem; color: #38483e; font-size: 0.85rem; font-weight: 600; }
    #auth-gate-overlay input, #auth-gate-overlay select {
      padding: 0.6rem 0.75rem; border: 1px solid #ccc; border-radius: 8px; font-size: 1rem;
    }
    #auth-gate-overlay button {
      padding: 0.6rem 0.75rem; border: none; border-radius: 8px; background: #2f6f4f;
      color: #fff; font-size: 1rem; cursor: pointer;
    }
    #auth-gate-overlay button:hover { background: #255c40; }
    #auth-gate-error { color: #b3261e !important; }
  `;

  document.addEventListener("DOMContentLoaded", () => {
    window.mhuI18n.translateStatic(overlay);
    document.head.appendChild(style);
    document.body.appendChild(overlay);
    const languageSelect = document.querySelector("#auth-language-select");
    languageSelect.value = window.mhuI18n.language;
    languageSelect.addEventListener("change", () => window.mhuI18n.changeLanguage(languageSelect.value));
    const form = document.querySelector("#auth-gate-form");
    const username = document.querySelector("#auth-gate-username");
    const input = document.querySelector("#auth-gate-input");
    const error = document.querySelector("#auth-gate-error");
    form.addEventListener("submit", async event => {
      event.preventDefault();
      const enteredUsername = username.value.trim().replace(/\s+/g, " ").toLocaleLowerCase("fi-FI");
      const enteredHash = await sha256Hex(input.value);
      const account = allowedAccounts.find(allowed => enteredUsername === allowed.username && enteredHash === allowed.passwordHashHex);
      if (account) {
        localStorage.setItem(demoUserStorageKey, account.username === "fluentdemo" ? "1" : "0");
        localStorage.setItem(unlockStorageKey, "1");
        document.documentElement.classList.remove("auth-locked");
        overlay.remove();
        document.dispatchEvent(new Event("mhu-authenticated"));
      } else {
        error.hidden = false;
        input.value = "";
        username.focus();
      }
    });
  });
})();
