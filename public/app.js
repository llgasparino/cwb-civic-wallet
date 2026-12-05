const form = document.querySelector("#pass-form");
const button = document.querySelector("#submit-button");
const status = document.querySelector("#form-status");
const card = document.querySelector("#wallet-card");
const flipButton = document.querySelector("#flip-button");
const themeButton = document.querySelector("#theme-toggle");

const previewFields = {
  fullName: document.querySelector("#preview-name"),
  cardNumber: document.querySelector("#preview-number"),
  unit: document.querySelector("#preview-unit"),
  expiresAt: document.querySelector("#preview-expiry"),
};

const previewDefaults = {
  fullName: "SEU NOME",
  cardNumber: "—",
  unit: "—",
  expiresAt: "—",
};

for (const [fieldName, preview] of Object.entries(previewFields)) {
  form.elements.namedItem(fieldName).addEventListener("input", (event) => {
    const value = event.currentTarget.value.trim();
    preview.textContent = value || previewDefaults[fieldName];
  });
}

flipButton.addEventListener("click", () => {
  const flipped = card.classList.toggle("is-flipped");
  flipButton.setAttribute("aria-pressed", String(flipped));
});

themeButton.addEventListener("click", () => {
  const isDark = document.documentElement.dataset.theme !== "dark";
  document.documentElement.dataset.theme = isDark ? "dark" : "light";
  themeButton.setAttribute("aria-pressed", String(isDark));
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  status.textContent = "";
  button.disabled = true;
  button.querySelector("span:first-child").textContent = "Gerando seu passe…";

  try {
    const data = Object.fromEntries(new FormData(form).entries());
    const response = await fetch("/api/generate-pass", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });

    if (!response.ok) {
      const result = await response.json().catch(() => ({}));
      throw new Error(result.error || "Não foi possível gerar o passe. Tente novamente.");
    }

    const pass = await response.blob();
    const downloadUrl = URL.createObjectURL(pass);
    const link = document.createElement("a");
    link.href = downloadUrl;
    link.download = "cwb-civic-wallet.pkpass";
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
    status.textContent = "Passe gerado. Abra o arquivo em um dispositivo Apple para adicioná-lo à Wallet.";
    status.classList.add("is-success");
  } catch (error) {
    status.textContent = error instanceof Error ? error.message : "Ocorreu um erro inesperado.";
    status.classList.remove("is-success");
  } finally {
    button.disabled = false;
    button.querySelector("span:first-child").textContent = "Gerar passe para Apple Wallet";
  }
});
