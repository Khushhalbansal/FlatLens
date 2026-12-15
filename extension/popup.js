const hostInput = document.getElementById("host");
const workplaceInput = document.getElementById("workplace");
const saveBtn = document.getElementById("save");
const useLocalBtn = document.getElementById("useLocal");
const useProdBtn = document.getElementById("useProd");
const statusEl = document.getElementById("status");

chrome.storage.sync.get(
  {
    flatlensHost: "https://flatlens-one.vercel.app",
    workplace: "Bagmane Tech Park, CV Raman Nagar",
  },
  (cfg) => {
    hostInput.value = cfg.flatlensHost;
    workplaceInput.value = cfg.workplace;
  }
);

useLocalBtn.addEventListener("click", () => {
  hostInput.value = "http://localhost:3099";
});

useProdBtn.addEventListener("click", () => {
  hostInput.value = "https://flatlens-one.vercel.app";
});

saveBtn.addEventListener("click", () => {
  chrome.storage.sync.set(
    {
      flatlensHost: hostInput.value.trim() || "http://localhost:3099",
      workplace: workplaceInput.value.trim() || "Bagmane Tech Park, CV Raman Nagar",
    },
    () => {
      statusEl.textContent = "Saved! Visit any listing to audit.";
      setTimeout(() => {
        statusEl.textContent = "";
      }, 2200);
    }
  );
});
