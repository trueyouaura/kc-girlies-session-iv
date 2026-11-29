"use strict";

const prefix = "veilbreakers:season2:session4:" + location.pathname.replace(/[^/]*$/, "") + ":";
const transient = new Map();

function announceStorageFailure() {
  const warning = document.querySelector(".save-issue");
  if (warning) warning.textContent = "Browser storage is unavailable. Keep this tab open and copy anything you want to keep.";
}

function readEntry(key) {
  try {
    const raw = localStorage.getItem(prefix + key);
    if (raw) return JSON.parse(raw);
  } catch {
    announceStorageFailure();
  }
  return transient.get(key) || {};
}

function writeEntry(key, value) {
  transient.set(key, value);
  try {
    localStorage.setItem(prefix + key, JSON.stringify(value));
    return true;
  } catch {
    announceStorageFailure();
    return false;
  }
}

function setupViewer(viewer) {
  const levels = [1, 1.5, 2, 3, 4];
  const frame = viewer.querySelector(".viewport");
  const img = frame.querySelector("img");
  const buttons = [...viewer.querySelectorAll("[data-zoom]")];
  const fit = viewer.querySelector("[data-fit]");
  let current = 0;
  function setZoom(index) {
    const h = (frame.scrollLeft + frame.clientWidth / 2) / (img.clientWidth || 1);
    const v = (frame.scrollTop + frame.clientHeight / 2) / (img.clientHeight || 1);
    current = Math.min(levels.length - 1, Math.max(0, index));
    img.style.width = levels[current] * 100 + "%";
    viewer.querySelector("output").textContent = levels[current] * 100 + "%";
    buttons.forEach(button => {
      button.disabled = button.dataset.zoom === "-1" ? current === 0 : current === levels.length - 1;
    });
    if (current === 0) frame.scrollTo(0, 0);
    else frame.scrollTo(h * img.clientWidth - frame.clientWidth / 2, v * img.clientHeight - frame.clientHeight / 2);
  }
  buttons.forEach(button => button.addEventListener("click", () => setZoom(current + Number(button.dataset.zoom))));
  fit.addEventListener("click", () => setZoom(0));
  const steps = {ArrowRight:[70,0],ArrowLeft:[-70,0],ArrowDown:[0,70],ArrowUp:[0,-70]};
  frame.addEventListener("keydown", event => {
    const delta = steps[event.key];
    if (!delta || current === 0) return;
    event.preventDefault();
    frame.scrollBy(...delta);
  });
  setZoom(0);
}
document.querySelectorAll("[data-viewer]").forEach(setupViewer);

function setupPuzzle(form) {
  const key = "puzzle:" + form.dataset.panel;
  const record = form.querySelector("[data-record]");
  const symbols = [...form.querySelectorAll('[name="symbol"]')];
  const texts = [...form.querySelectorAll("textarea")];
  const confirmed = form.elements.namedItem("confirmed");
  const original = readEntry(key) || {};
  let prepared = original.prepared === true;
  symbols.forEach(input => { input.checked = Array.isArray(original.symbols) && original.symbols.includes(input.value); });
  texts.forEach(input => { input.value = typeof original[input.name] === "string" ? original[input.name] : ""; });
  confirmed.checked = original.confirmed === true;
  function snapshot() {
    return Object.assign({
      symbols: symbols.filter(input => input.checked).map(input => input.value),
      prepared, confirmed: confirmed.checked
    }, Object.fromEntries(texts.map(input => [input.name, input.value])));
  }
  function render() {
    record.textContent = prepared ? "✓ Proposal prepared" : "Draft";
    record.classList.toggle("prepared", prepared);
  }
  function edit() {
    prepared = false;
    confirmed.checked = false;
    render();
    writeEntry(key, snapshot());
  }
  texts.forEach(input => input.addEventListener("input", edit));
  symbols.forEach(input => input.addEventListener("change", edit));
  confirmed.addEventListener("change", () => writeEntry(key, snapshot()));
  form.addEventListener("submit", event => {
    event.preventDefault();
    if (!symbols.some(input => input.checked) && !texts.some(input => input.value.trim())) {
      record.textContent = "Add a proposal first.";
      texts[0].focus();
      return;
    }
    prepared = true;
    render();
    writeEntry(key, snapshot());
  });
  form.querySelector("[data-reset]").addEventListener("click", () => {
    form.reset();
    edit();
  });
  render();
}
document.querySelectorAll("[data-panel]").forEach(setupPuzzle);

function setupJournal() {
  const fields = [...document.querySelectorAll("[data-note]")];
  if (!fields.length) return;
  const saved = readEntry("journal") || {};
  const status = document.getElementById("note-status");
  const fallback = document.getElementById("copy-fallback");
  fields.forEach(field => {
    field.value = typeof saved[field.dataset.note] === "string" ? saved[field.dataset.note] : "";
    field.addEventListener("input", () => {
      fallback.hidden = true;
      const journal = readEntry("journal") || {};
      journal[field.dataset.note] = field.value;
      const ok = writeEntry("journal", journal);
      status.textContent = ok ? "Saved on this device." : "In this tab only. Copy or download your journal.";
    });
  });
  function asText() {
    return "The Veilbreakers | Session IV\nExpedition Notes\n\n" + fields.map(field => {
      const heading = field.parentElement.firstChild.textContent.trim();
      return heading + "\n" + field.value;
    }).join("\n\n") + "\n";
  }
  document.getElementById("copy").addEventListener("click", async () => {
    const data = asText();
    try {
      await navigator.clipboard.writeText(data);
      status.textContent = "Journal copied.";
    } catch {
      fallback.hidden = false;
      const box = fallback.querySelector("textarea");
      box.value = data;
      box.focus();
      box.select();
      status.textContent = "Use your device’s Copy command on the selected text.";
    }
  });
  document.getElementById("download").addEventListener("click", () => {
    const url = URL.createObjectURL(new Blob([asText()], {type:"text/plain;charset=utf-8"}));
    const link = document.createElement("a");
    link.href = url;
    link.download = "Veilbreakers-Session-IV-Notes.txt";
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    status.textContent = "Text download requested.";
  });
}
setupJournal();
