/**
 * Card Converter — NORKA & RC
 *
 * Pure crop + layout. No text extraction, no re-drawing.
 * The original PDF content is embedded as vectors (pdf-lib embedPage),
 * clipped to the card area, and placed at fixed positions on the output page.
 *
 * All numbers below are in PDF points (1/72 inch), measured from your
 * INPUT_* and OUTPUT_* sample files.
 *   src  = card area in the INPUT page, measured from the TOP-LEFT of that page
 *   dest = where it goes on the OUTPUT page, measured from the TOP-LEFT
 *   rotate = 0 (none), 90 (clockwise) or -90 (counter-clockwise)
 *   border = optional thin black outline box (also top-left based)
 */

const CONVERTERS = {
  norka: {
    id: "norka",
    badge: "ID Card",
    title: "NORKA",
    description: "Crops the front and back NORKA Returnee ID cards and lays them side by side (rotated 90°).",
    outputFileName: "OUTPUT_NORKA.pdf",
    expectedPages: 1,
    out: { w: 595.28, h: 765.72 },
    placements: [
      // BACK card (right-hand card on the input) -> LEFT on the output, rotated counter-clockwise
      {
        srcPage: 0,
        src: { x: 354.3, y: 378.1, w: 155.9, h: 248.4 },
        dest: { x: 42.6, y: 9.9, w: 248.3, h: 155.8 },
        rotate: -90,
        border: { x: 42.52, y: 9.85, w: 248.03, h: 155.84, width: 0.85 }
      },
      // FRONT card (left-hand card on the input) -> RIGHT on the output, rotated clockwise
      {
        srcPage: 0,
        src: { x: 85.0, y: 378.1, w: 155.9, h: 248.4 },
        dest: { x: 304.6, y: 9.7, w: 248.2, h: 155.8 },
        rotate: 90,
        border: { x: 304.72, y: 9.76, w: 248.03, h: 156.01, width: 0.85 }
      }
    ]
  },

  rc: {
    id: "rc",
    badge: "Vehicle RC",
    title: "RC",
    description: "Crops the RC front (page 1) and Form 23A back (page 2) and lays them side by side.",
    outputFileName: "OUTPUT_RC.pdf",
    expectedPages: 2,
    out: { w: 597.01, h: 770.91 },
    placements: [
      // FRONT (input page 1) -> LEFT
      {
        srcPage: 0,
        src: { x: 0, y: 0, w: 253.3, h: 158.5 },
        dest: { x: 42.5, y: 15.3, w: 247.8, h: 155.0 },
        rotate: 0,
        border: { x: 42.52, y: 15.32, w: 248.03, h: 155.27, width: 0.85 }
      },
      // BACK / Form 23A (input page 2) -> RIGHT
      {
        srcPage: 1,
        src: { x: 0, y: 0, w: 253.3, h: 158.5 },
        dest: { x: 304.7, y: 15.3, w: 247.8, h: 155.0 },
        rotate: 0,
        border: { x: 304.72, y: 15.32, w: 248.03, h: 155.27, width: 0.85 }
      }
    ]
  }
};

/**
 * Core: takes the raw input PDF bytes, returns the output PDF bytes.
 */
async function buildOutputPdf(converter, inputBytes) {
  const { PDFDocument, degrees, rgb } = globalThis.PDFLib;

  const srcDoc = await PDFDocument.load(inputBytes);
  const srcPages = srcDoc.getPages();

  if (srcPages.length < converter.expectedPages) {
    throw new Error(
      `This ${converter.title} converter needs a PDF with ${converter.expectedPages} page(s), ` +
      `but the uploaded file has ${srcPages.length}. Did you pick the right converter?`
    );
  }

  const outDoc = await PDFDocument.create();
  const outPage = outDoc.addPage([converter.out.w, converter.out.h]);

  for (const p of converter.placements) {
    const srcPage = srcPages[p.srcPage];
    const { height: srcH } = srcPage.getSize();

    // top-left based box  ->  PDF bottom-left based bounding box
    const embedded = await outDoc.embedPage(srcPage, {
      left: p.src.x,
      right: p.src.x + p.src.w,
      top: srcH - p.src.y,
      bottom: srcH - (p.src.y + p.src.h)
    });

    // destination box, converted to bottom-left origin
    const boxX = p.dest.x;
    const boxBottom = converter.out.h - p.dest.y - p.dest.h;

    if (p.rotate === 90) {
      // Clockwise: card top -> box right. Card width maps to box height,
      // card height maps to box width. Anchor = box top-left corner.
      outPage.drawPage(embedded, {
        x: boxX,
        y: boxBottom + p.dest.h,
        width: p.dest.h,
        height: p.dest.w,
        rotate: degrees(-90)
      });
    } else if (p.rotate === -90) {
      // Counter-clockwise: card top -> box left. Anchor = box bottom-right corner.
      outPage.drawPage(embedded, {
        x: boxX + p.dest.w,
        y: boxBottom,
        width: p.dest.h,
        height: p.dest.w,
        rotate: degrees(90)
      });
    } else {
      outPage.drawPage(embedded, {
        x: boxX,
        y: boxBottom,
        width: p.dest.w,
        height: p.dest.h
      });
    }

    if (p.border) {
      outPage.drawRectangle({
        x: p.border.x,
        y: converter.out.h - p.border.y - p.border.h,
        width: p.border.w,
        height: p.border.h,
        borderColor: rgb(0, 0, 0),
        borderWidth: p.border.width
      });
    }
  }

  return outDoc.save();
}

/* ------------------------------------------------------------------ */
/* UI (browser only)                                                  */
/* ------------------------------------------------------------------ */
if (typeof document !== "undefined") {
  pdfjsLib.GlobalWorkerOptions.workerSrc =
    "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";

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
  const previewCanvas = document.getElementById("previewCanvas");
  const previewPanel = document.getElementById("previewPanel");

  let currentConverter = null;
  let inputBytes = null;
  let latestBlobUrl = null;

  function setStatus(message, type = "ok") {
    statusBox.textContent = message;
    statusBox.className = `status ${type}`;
  }

  function resetWorkspace() {
    inputBytes = null;
    pdfInput.value = "";
    fileNameLabel.textContent = "";
    convertBtn.disabled = true;
    downloadLink.classList.add("hidden");
    statusBox.classList.add("hidden");
    previewPanel.classList.add("hidden");
    if (latestBlobUrl) {
      URL.revokeObjectURL(latestBlobUrl);
      latestBlobUrl = null;
    }
  }

  function renderLandingCards() {
    converterGrid.innerHTML = "";
    for (const item of Object.values(CONVERTERS)) {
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
    resetWorkspace();

    activeBadge.textContent = currentConverter.badge;
    activeTitle.textContent = `${currentConverter.title} Converter`;
    activeDesc.textContent = currentConverter.description;

    landingView.classList.add("hidden");
    workspaceView.classList.remove("hidden");
    backBtn.classList.remove("hidden");
  }

  function showLanding() {
    currentConverter = null;
    resetWorkspace();
    workspaceView.classList.add("hidden");
    backBtn.classList.add("hidden");
    landingView.classList.remove("hidden");
  }

  async function renderPreview(pdfBytes) {
    const pdf = await pdfjsLib.getDocument({ data: pdfBytes.slice() }).promise;
    const page = await pdf.getPage(1);
    const viewport = page.getViewport({ scale: 1.5 });
    previewCanvas.width = Math.floor(viewport.width);
    previewCanvas.height = Math.floor(viewport.height);
    const ctx = previewCanvas.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, previewCanvas.width, previewCanvas.height);
    await page.render({ canvasContext: ctx, viewport }).promise;
    previewPanel.classList.remove("hidden");
  }

  async function convert() {
    if (!currentConverter || !inputBytes) return;
    convertBtn.disabled = true;
    setStatus("Converting...", "ok");
    try {
      const outBytes = await buildOutputPdf(currentConverter, inputBytes);

      if (latestBlobUrl) URL.revokeObjectURL(latestBlobUrl);
      latestBlobUrl = URL.createObjectURL(new Blob([outBytes], { type: "application/pdf" }));
      downloadLink.href = latestBlobUrl;
      downloadLink.download = currentConverter.outputFileName;
      downloadLink.classList.remove("hidden");

      await renderPreview(outBytes);
      setStatus(`Done. Download ${currentConverter.outputFileName}.`, "ok");
    } catch (err) {
      console.error(err);
      downloadLink.classList.add("hidden");
      setStatus(`Error: ${err.message}`, "err");
    } finally {
      convertBtn.disabled = false;
    }
  }

  async function handleFileSelected(file) {
    if (!file) return;
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      setStatus("Please select a valid PDF file.", "err");
      return;
    }
    fileNameLabel.textContent = `Selected: ${file.name}`;
    downloadLink.classList.add("hidden");
    previewPanel.classList.add("hidden");
    inputBytes = new Uint8Array(await file.arrayBuffer());
    convertBtn.disabled = false;
    setStatus("File loaded. Click Generate Printable PDF.", "ok");
  }

  convertBtn.addEventListener("click", convert);
  browseBtn.addEventListener("click", () => pdfInput.click());
  pdfInput.addEventListener("change", (e) => handleFileSelected(e.target.files[0]));

  dropzone.addEventListener("dragover", (e) => {
    e.preventDefault();
    dropzone.classList.add("dragover");
  });
  dropzone.addEventListener("dragleave", () => dropzone.classList.remove("dragover"));
  dropzone.addEventListener("drop", (e) => {
    e.preventDefault();
    dropzone.classList.remove("dragover");
    handleFileSelected(e.dataTransfer.files[0]);
  });

  backBtn.addEventListener("click", showLanding);
  renderLandingCards();
}
