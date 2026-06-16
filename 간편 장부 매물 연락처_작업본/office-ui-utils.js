const OFFICE_API_BASE_URL = "/api";

async function requestOfficeJson(path, options = {}) {
  const response = await fetch(`${OFFICE_API_BASE_URL}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
    ...options,
  });

  if (!response.ok) {
    let message = "저장 서버 요청을 처리하지 못했습니다.";

    try {
      const body = await response.json();
      if (body.error) message = body.error;
    } catch {
      // Keep the default message when the server did not return JSON.
    }

    throw new Error(message);
  }

  if (response.status === 204) return null;
  return response.json();
}

async function checkOfficeServerConnection() {
  return requestOfficeJson("/health");
}

function createToastNotifier(toastElement, duration = 2600) {
  let timer;

  return function showToast(message, isError = false) {
    clearTimeout(timer);
    toastElement.textContent = message;
    toastElement.className = `toast show${isError ? " error" : ""}`;
    timer = window.setTimeout(() => {
      toastElement.className = "toast";
    }, duration);
  };
}

function updateServerStatus(statusElement, status, text) {
  statusElement.className = `server-status ${status}`;
  statusElement.querySelector("span:last-child").textContent = text;
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function downloadCsvFile(text, filename) {
  downloadBlob(new Blob(["\ufeff", text], { type: "text/csv;charset=utf-8;" }), filename);
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}
