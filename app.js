pdfjsLib.GlobalWorkerOptions.workerSrc =
  "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";

/**
 * Visual crop layout definitions.
 * Coordinates are normalized (0..1) relative to page width & height:
 *   { page: 1, x: 0.05, y: 0.05, w: 0.9, h: 0.4 }
 * Adjust these ratios while viewing the live cropped canvas preview to match
 * your exact NORKA and RC templates.
 */
const CONVERTERS = {
  norka: {
    id: "norka",
    badge: "ID Card",
    title: "NORKA",
    description: "Visually crops NORKA card regions and arranges them onto a printable sheet.",
    outputFileName: "OUTPUT_NORKA.pdf",
    enabledOnLanding: true,
    regions: [
      {
        id: "front_card",
        label: "Front Card / ID Section",
        page: 1,
        x: 0.04,
        y: 0.04,
        w: 0.92,
        h: 0.44,
        dest: { x: 42, y: 445, w: 511, h: 350 }
      },
      {
        id: "back_details",
        label: "Back Card / Address & QR Section",
        page: 1,
        x: 0.04,
        y: 0.50,
        w: 0.92,
        h: 0.46,
        dest: { x: 42, y: 55, w: 511, h: 365 }
      }
    ]
  },

  rc: {
    id: "rc",
    badge: "Vehicle RC",
    title: "RC",
    description: "Visually crops RC & Form 23A sections and arranges them onto one printable page.",
    outputFileName: "OUTPUT_RC.pdf",
    enabledOnLanding: true,
    regions: [
      {
        id: "rc_main",
        label: "Page 1 — Registration Certificate",
        page: 1,
        x: 0.03,
        y: 0.03,
        w: 0.94,
        h: 0.94,
        dest: { x: 36, y: 430, w: 523, h: 375 }
      },
      {
        id: "form_23a",
        label: "Page 2 — Form 23A Specifications",
        page: 2,
        x: 0.03,
        y: 0.03,
        w: 0.94,
        h: 0.94,
        dest: { x: 36, y: 40, w: 523, h: 370 }
      }
    ]
  }
};

const landingView = document.getElementById("landingView");
const workspaceView = document.getElementById("workspaceView");
const converterGrid = document.getElementById("converterGrid");
const backBtn = document.getElementById("backBtn");
const activeBadge = document.getElementById("activeBadge");
const activeTitle = document.getElementById("activeTitle");
const activeDesc = document.getElementById("activeDesc");
const dropzone = document.getElementById("dropzone");
const pdfInput = document.getElementById("pdfInput");
const browseBtn = document.getElementById("browseBtn");
const fileNameLabel = document.getElementById("fileNameLabel");
const convertBtn = document.getElementById("convertBtn");
const downloadLink = document.getElementById("downloadLink");
const statusBox = document.getElementById("statusBox");
const fieldsEditor = document.getElementById("fieldsEditor");

let currentConverter = null;
let activeRegions = [];
let renderedPages = new Map(); // pageNum -> HTMLCanvasElement
let croppedCanvases = new Map(); // regionId -> HTMLCanvasElement
let latestBlobUrl = null;

function renderLandingCards() {
  converterGrid.innerHTML = "";
  const activeConverters = Object.values(CONVERTERS).filter((c) => c.enabledOnLanding);

  for (const item of activeConverters) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "card-option";
    btn.innerHTML = `
      <span class="badge">${item.badge}</span>
      <h2>${item.title}</h2>
      <p>${item.description}</p>
    `;
    btn.addEventListener("click", () => openConverter(item.id));
    converterGrid.appendChild(btn);
  }
}

function openConverter(id) {
  currentConverter = CONVERTERS[id];
  activeRegions = currentConverter.regions.map((r) => ({ ...r, dest: { ...r.dest } }));
  renderedPages.clear();
  croppedCanvases.clear();

  pdfInput.value = "";
  fileNameLabel.textContent = "";
  convertBtn.disabled = true;
  downloadLink.classList.add("hidden");
  statusBox.classList.add("hidden");
  fieldsEditor.innerHTML = `<p class="muted">Upload a PDF to preview visual crops and fine-tune coordinates.</p>`;

  activeBadge.textContent = currentConverter.badge;
  activeTitle.textContent = `${currentConverter.title} Visual Cropper`;
  activeDesc.textContent = currentConverter.description;

  landingView.classList.add("hidden");
  workspaceView.classList.remove("hidden");
  backBtn.classList.remove("hidden");
}

function showLanding() {
  currentConverter = null;
  if (latestBlobUrl) {
    URL.revokeObjectURL(latestBlobUrl);
    latestBlobUrl = null;
  }
  workspaceView.classList.add("hidden");
  backBtn.classList.add("hidden");
  landingView.classList.remove("hidden");
}

function setStatus(message, type = "ok") {
  statusBox.textContent = message;
  statusBox.className = `status ${type}`;
}

async function renderPdfPagesToCanvases(arrayBuffer, scale = 2.5) {
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  const map = new Map();

  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement("canvas");
    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);
    const ctx = canvas.getContext("2d");
    await page.render({ canvasContext: ctx, viewport }).promise;
    map.set(p, canvas);
  }
  return map;
}

function cropRegionToCanvas(region) {
  const sourceCanvas = renderedPages.get(region.page);
  const out = document.createElement("canvas");

  if (!sourceCanvas) {
    out.width = 300;
    out.height = 120;
    const ctx = out.getContext("2d");
    ctx.fillStyle = "#f3f4f6";
    ctx.fillRect(0, 0, out.width, out.height);
    ctx.fillStyle = "#6b7280";
    ctx.font = "14px sans-serif";
    ctx.fillText(`Page ${region.page} not found in PDF`, 16, 60);
    return out;
  }

  const sx = Math.max(0, Math.min(sourceCanvas.width - 1, Math.floor(region.x * sourceCanvas.width)));
  const sy = Math.max(0, Math.min(sourceCanvas.height - 1, Math.floor(region.y * sourceCanvas.height)));
  const sw = Math.max(1, Math.min(sourceCanvas.width - sx, Math.floor(region.w * sourceCanvas.width)));
  const sh = Math.max(1, Math.min(sourceCanvas.height - sy, Math.floor(region.h * sourceCanvas.height)));

  out.width = sw;
  out.height = sh;
  const ctx = out.getContext("2d");
  ctx.drawImage(sourceCanvas, sx, sy, sw, sh, 0, 0, sw, sh);
  return out;
}

function renderCropControlsAndPreviews() {
  fieldsEditor.innerHTML = "";

  for (const region of activeRegions) {
    const cropped = cropRegionToCanvas(region);
    croppedCanvases.set(region.id, cropped);

    const card = document.createElement("div");
    card.className = "field-item";
    card.style.border = "1px solid var(--border)";
    card.style.borderRadius = "8px";
    card.style.padding = "12px";
    card.style.background = "#fafbfd";

    const title = document.createElement("div");
    title.style.fontWeight = "700";
    title.style.marginBottom = "8px";
    title.textContent = `${region.label} (Page ${region.page})`;

    const previewImg = document.createElement("img");
    previewImg.src = cropped.toDataURL("image/png");
    previewImg.alt = region.label;
    previewImg.style.width = "100%";
    previewImg.style.maxHeight = "220px";
    previewImg.style.objectFit = "contain";
    previewImg.style.background = "#fff";
    previewImg.style.border = "1px solid var(--border)";
    previewImg.style.borderRadius = "6px";
    previewImg.style.marginBottom = "10px";

    const controls = document.createElement("div");
    controls.style.display = "grid";
    controls.style.gridTemplateColumns = "repeat(4, 1fr)";
    controls.style.gap = "6px";

    const axes = [
      ["x", "X (0-1)"],
      ["y", "Y (0-1)"],
      ["w", "W (0-1)"],
      ["h", "H (0-1)"]
    ];

    for (const [key, text] of axes) {
      const box = document.createElement("div");
      const lbl = document.createElement("label");
      lbl.textContent = text;
      lbl.style.fontSize = "0.7rem";

      const inp = document.createElement("input");
      inp.type = "number";
      inp.step = "0.01";
      inp.min = "0";
      inp.max = "1";
      inp.value = region[key];
      inp.addEventListener("change", () => {
        const val = parseFloat(inp.value);
        if (!Number.isNaN(val)) {
          region[key] = Math.max(0, Math.min(1, val));
          renderCropControlsAndPreviews();
        }
      });

      box.append(lbl, inp);
      controls.appendChild(box);
    }

    card.append(title, previewImg, controls);
    fieldsEditor.appendChild(card);
  }
}

async function buildVisualPrintablePdf(regions, { PDFDocument }) {
  const { PDFDocument: PDFLibDoc } = window.PDFLib;
  const doc = await PDFLibDoc.create();
  const page = doc.addPage([595.28, 841.89]); // A4 portrait

  for (const region of regions) {
    const canvas = croppedCanvases.get(region.id) || cropRegionToCanvas(region);
    const pngDataUrl = canvas.toDataURL("image/png");
    const base64 = pngDataUrl.split(",")[1];
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    const embedded = await doc.embedPng(bytes);

    page.drawImage(embedded, {
      x: region.dest.x,
      y: region.dest.y,
      width: region.dest.w,
      height: region.dest.h
    });
  }

  return doc.save();
}

async function handleFileSelected(file) {
  if (!file) return;
  if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
    setStatus("Please select a valid PDF file.", "err");
    return;
  }

  fileNameLabel.textContent = `Selected: ${file.name}`;
  downloadLink.classList.add("hidden");
  setStatus("Rendering PDF pages for visual cropping...", "ok");

  try {
    const buffer = await file.arrayBuffer();
    renderedPages = await renderPdfPagesToCanvases(buffer, 2.5);
    renderCropControlsAndPreviews();
    convertBtn.disabled = false;
    setStatus("Visual crops ready. Adjust X/Y/W/H if needed and click Generate Printable PDF.", "ok");
  } catch (err) {
    convertBtn.disabled = true;
    setStatus(`Could not render PDF: ${err.message}`, "err");
  }
}

convertBtn.addEventListener("click", async () => {
  if (!currentConverter) return;
  try {
    const pdfBytes = await buildVisualPrintablePdf(activeRegions, window.PDFLib);
    if (latestBlobUrl) URL.revokeObjectURL(latestBlobUrl);
    const blob = new Blob([pdfBytes], { type: "application/pdf" });
    latestBlobUrl = URL.createObjectURL(blob);

    downloadLink.href = latestBlobUrl;
    downloadLink.download = currentConverter.outputFileName;
    downloadLink.classList.remove("hidden");
    setStatus(`Printable PDF ready (${currentConverter.outputFileName}).`, "ok");
  } catch (err) {
    setStatus(`Error generating PDF: ${err.message}`, "err");
  }
});

browseBtn.addEventListener("click", () => pdfInput.click());
pdfInput.addEventListener("change", (e) => handleFileSelected(e.target.files[0]));

dropzone.addEventListener("dragover", (e) => {
  e.preventDefault();
  dropzone.classList.add("dragover");
});

dropzone.addEventListener("dragleave", () => {
  dropzone.classList.remove("dragover");
});

dropzone.addEventListener("drop", (e) => {
  e.preventDefault();
  dropzone.classList.remove("dragover");
  const file = e.dataTransfer.files[0];
  handleFileSelected(file);
});

backBtn.addEventListener("click", showLanding);
renderLandingCards();
