const STORAGE_KEY = "bono-fen-dni-records-v1";
const WAIT_MS = 10 * 60 * 1000;
let turnstileToken = "";
let currentDni = "";
let dateType = "birth";
const turnstileSiteKey = "3x00000000000000000000FF";

function renderTurnstile() {
  const container = document.getElementById("turnstile");
  container.dataset.sitekey = turnstileSiteKey;
  if (!window.turnstile) return false;
  window.turnstile.render(container, {
    sitekey: turnstileSiteKey,
    callback: window.onTurnstileSuccess,
    "error-callback": window.onTurnstileError,
    theme: "light"
  });
  return true;
}

const turnstilePoll = setInterval(() => {
  if (renderTurnstile()) clearInterval(turnstilePoll);
}, 100);

function getRecords() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}"); }
  catch { return {}; }
}

function saveRecord(dni, data) {
  const records = getRecords();
  records[dni] = data;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
}

function formatLimaTime(timestamp) {
  return new Intl.DateTimeFormat("es-PE", {
    timeZone: "America/Lima",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true
  }).format(new Date(timestamp));
}

function showDialog(id) {
  const dialog = document.getElementById(id);
  if (!dialog.open) dialog.showModal();
}

function closeDialog(id) {
  const dialog = document.getElementById(id);
  if (dialog.open) dialog.close();
}

window.onTurnstileSuccess = token => {
  turnstileToken = token;
  document.getElementById("captcha-error").textContent = "";
};

window.onTurnstileError = () => {
  document.getElementById("captcha-error").textContent =
    "No se pudo cargar la verificación de seguridad.";
};

document.getElementById("lookup-form").addEventListener("submit", event => {
  event.preventDefault();
  const dni = document.getElementById("dni").value.replace(/\D/g, "");
  const error = document.getElementById("dni-error");
  const captchaError = document.getElementById("captcha-error");
  error.textContent = "";
  captchaError.textContent = "";

  if (!/^\d{8}$/.test(dni)) {
    error.textContent = "Ingresa un número de DNI válido de 8 dígitos.";
    return;
  }

  if (!turnstileToken) {
    captchaError.textContent = "Completa la verificación de seguridad.";
    return;
  }

  currentDni = dni;
  const record = getRecords()[dni];
  const now = Date.now();
  if (!record) {
    saveRecord(dni, { firstSubmittedAt: now, verifiedAt: null });
    showValidation(now + WAIT_MS);
    return;
  }

  if (!record.verifiedAt && now - record.firstSubmittedAt < WAIT_MS) {
    showValidation(record.firstSubmittedAt + WAIT_MS);
    return;
  }

  if (!record.verifiedAt) {
    document.getElementById("date-dni").textContent = dni;
    showDialog("date-dialog");
    return;
  }

  showResult(dni);
});

document.getElementById("date-value").addEventListener("input", event => {
  let digits = event.target.value.replace(/\D/g, "").slice(0, 8);
  if (digits.length > 4) digits = digits.slice(0, 2) + "/" + digits.slice(2, 4) + "/" + digits.slice(4);
  else if (digits.length > 2) digits = digits.slice(0, 2) + "/" + digits.slice(2);
  event.target.value = digits;
});

document.querySelectorAll("[data-date-type]").forEach(button => {
  button.addEventListener("click", () => {
    dateType = button.dataset.dateType;
    document.querySelectorAll("[data-date-type]").forEach(item => item.classList.toggle("active", item === button));
    document.getElementById("date-label").textContent = dateType === "birth" ? "Fecha de nacimiento *" : "Fecha de emisión del DNI *";
    document.getElementById("date-help").textContent = dateType === "birth"
      ? "Escribe solo números; las barras se agregan solas. Ejemplo: 15/03/2019."
      : "Escribe solo números; las barras se agregan solas. Ejemplo: 20/08/2023.";
    document.getElementById("date-value").value = "";
    document.getElementById("date-error").textContent = "";
  });
});

document.getElementById("date-form").addEventListener("submit", event => {
  event.preventDefault();
  const value = document.getElementById("date-value").value;
  const error = document.getElementById("date-error");
  if (!/^(\d{2})\/(\d{2})\/(\d{4})$/.test(value)) {
    error.textContent = "Ingresa una fecha válida con formato DD/MM/AAAA.";
    return;
  }
  const [day, month, year] = value.split("/").map(Number);
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
    error.textContent = "Ingresa una fecha válida.";
    return;
  }
  const records = getRecords();
  records[currentDni].verifiedAt = Date.now();
  records[currentDni].dateType = dateType;
  records[currentDni].dateValue = value;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  closeDialog("date-dialog");
  showResult(currentDni);
});

function showResult(dni) {
  const now = new Date();
  document.getElementById("result-date").textContent =
    `Consulta realizada el ${now.toLocaleDateString("es-PE")} para el DNI …${dni.slice(-4)}.`;
  showDialog("result-dialog");
}

function showValidation(retryTimestamp) {
  document.getElementById("retry-time").textContent = formatLimaTime(retryTimestamp);
  document.getElementById("validation-message").hidden = false;
  const button = document.getElementById("consult-button");
  let seconds = 3;
  button.disabled = true;
  button.textContent = `Reintentar en ${seconds} segundos...`;
  const interval = setInterval(() => {
    seconds -= 1;
    if (seconds > 0) {
      button.textContent = `Reintentar en ${seconds} segundos...`;
      return;
    }
    clearInterval(interval);
    button.disabled = false;
    button.textContent = "Consultar";
  }, 1000);
}

document.querySelectorAll("[data-close]").forEach(button => {
  button.addEventListener("click", () => closeDialog(button.dataset.close));
});

document.getElementById("change-dni").addEventListener("click", () => {
  closeDialog("date-dialog");
  document.getElementById("dni").focus();
});

document.getElementById("another-dni").addEventListener("click", () => {
  closeDialog("result-dialog");
  document.getElementById("dni").value = "";
  document.getElementById("dni").focus();
});

