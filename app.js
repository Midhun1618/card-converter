pdfjsLib.GlobalWorkerOptions.workerSrc =
  "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";

/**
 * Extensible converter registry.
 * Keep `enabledOnLanding: true` ONLY for NORKA and RC right now.
 * To add more cards later, append a new entry and set `enabledOnLanding: true`.
 */
const CONVERTERS = {
  norka: {
    id: "norka",
    badge: "ID Card",
    title: "NORKA",
    description: "NORKA Returnee ID Card raw PDF to single-page printable layout.",
    outputFileName: "OUTPUT_NORKA.pdf",
    enabledOnLanding: true,
    fields: [
      { key: "idCardNo", label: "ID Card No", pattern: /(?:ID CARD NO|Returnee ID Card No)[:\s]*([A-Z0-9]+)/i },
      { key: "name", label: "Cardholder Name", pattern: /(?:ALAVIKUTTY KADAMBOT|[A-Z]{3,}(?:\s+[A-Z]{2,}){1,3})/ },
      { key: "dob", label: "DOB", pattern: /DOB[:\s]*(\d{2}-\d{2}-\d{4})/i },
      { key: "country", label: "Country of Return", pattern: /Country of Return[:\s]*([A-Za-z\s]+?)(?=\s+Validity|\s+ID CARD|$)/i },
      { key: "validity", label: "Validity", pattern: /Validity[:\s]*(From\s+\d{2}-\d{2}-\d{4}\s+To\s+\d{2}-\d{2}-\d{4})/i },
      { key: "phone", label: "Phone", pattern: /Phone[:\s]*(\+?\d[\d\s-]{7,})/i },
      { key: "address", label: "Address in Keralam", pattern: /Address in Keralam\s*:?\s*([\s\S]+?)(?=\s*Phone:|\s*Signature of Card Holder)/i }
    ],
    buildPdf: async (data, { PDFDocument, StandardFonts, rgb }) => {
      const doc = await PDFDocument.create();
      const page = doc.addPage([595.28, 841.89]); // A4 portrait
      const font = await doc.embedFont(StandardFonts.Helvetica);
      const bold = await doc.embedFont(StandardFonts.HelveticaBold);

      let y = 790;
      const drawLine = (text, opts = {}) => {
        page.drawText(String(text || ""), {
          x: opts.x ?? 48,
          y,
          size: opts.size ?? 11,
          font: opts.bold ? bold : font,
          color: opts.color ?? rgb(0.08, 0.1, 0.14)
        });
        if (opts.step) y -= opts.step;
      };

      drawLine("NORKA RETURNEE ID CARD — PRINTABLE SHEET", { size: 15, bold: true, step: 22 });
      drawLine("Govt of Keralam (Dept of NORKA) | Norka Roots", { size: 10, color: rgb(0.35, 0.35, 0.35), step: 28 });

      const rows = [
        ["ID Card No", data.idCardNo],
        ["Name", data.name],
        ["DOB", data.dob],
        ["Country of Return", data.country],
        ["Validity", data.validity],
        ["Phone", data.phone],
        ["Address in Keralam", (data.address || "").replace(/\s+/g, " ").trim()]
      ];

      for (const [k, v] of rows) {
        drawLine(`${k}: ${v || "-"}`, { size: 11, step: 20 });
      }

      y -= 14;
      drawLine("This card is valid for three years from the date of issue. This card is not transferable.", {
        size: 9.5,
        step: 16
      });
      drawLine("Norka Global Contact Centre: +91 1800-425-3939 | +91 8802 012345", { size: 9.5, step: 16 });
      drawLine("H.O: Norka Roots, Norka Centre, Thycaud, Thiruvananthapuram, Keralam - 695014", {
        size: 9.5,
        step: 16
      });

      return doc.save();
    }
  },

  rc: {
    id: "rc",
    badge: "Vehicle RC",
    title: "RC",
    description: "Vehicle Registration Certificate & Form 23A raw PDF to printable sheet.",
    outputFileName: "OUTPUT_RC.pdf",
    enabledOnLanding: true,
    fields: [
      { key: "regnNo", label: "Registration No", pattern: /Regn(?:\.)?\s*(?:No|Number)[:\s]*([A-Z0-9]+)/i },
      { key: "ownerName", label: "Owner Name", pattern: /Owner Name\s+([A-Z\s]+?)(?=\s+Son\/Wife\/Daughter|\s+Ownership)/i },
      { key: "swdOf", label: "Son/Wife/Daughter of", pattern: /\(In case of Individual Owner\)\s+([A-Z\s]+?)(?=\s+Ownership)/i },
      { key: "dateOfRegn", label: "Date of Regn.", pattern: /Date of Regn\.\s+(\d{2}-[A-Za-z]{3}-\d{4})/i },
      { key: "regnValidity", label: "Regn. Validity", pattern: /Regn\.\s*Validity[^\d]*(\d{2}-[A-Za-z]{3}-\d{4})/i },
      { key: "chassisNo", label: "Chassis No", pattern: /Chassis No\s+([A-Z0-9]+)/i },
      { key: "engineNo", label: "Engine/Motor No", pattern: /Engine\/Motor No\s+([A-Z0-9]+)/i },
      { key: "fuel", label: "Fuel", pattern: /Fuel\s+([A-Z0-9/]+)/i },
      { key: "maker", label: "Maker's Name", pattern: /Maker's Name[:\s]*([A-Z0-9\s.&()-]+?)(?=\s+Model Name|\s+Colour|\s+Seating|$)/i },
      { key: "colour", label: "Colour", pattern: /Colour[:\s]*([A-Z0-9\s/]+?)(?=\s+Seating|\s+Body Type|\s+Unladen|$)/i },
      { key: "rto", label: "Registration Authority", pattern: /Registration Authority\s+([A-Z0-9\s]+?)(?=\s+Form|\s*$)/i },
      { key: "address", label: "Address", pattern: /Address\s+([\s\S]+?)(?=\s*Card Issue Date|\s*Regn\. Number)/i }
    ],
    buildPdf: async (data, { PDFDocument, StandardFonts, rgb }) => {
      const doc = await PDFDocument.create();
      const page = doc.addPage([595.28, 841.89]);
      const font = await doc.embedFont(StandardFonts.Helvetica);
      const bold = await doc.embedFont(StandardFonts.HelveticaBold);

      let y = 790;
      const drawLine = (text, opts = {}) => {
        page.drawText(String(text || ""), {
          x: opts.x ?? 48,
          y,
          size: opts.size ?? 10.5,
          font: opts.bold ? bold : font,
          color: opts.color ?? rgb(0.08, 0.1, 0.14)
        });
        if (opts.step) y -= opts.step;
      };

      drawLine("INDIAN UNION VEHICLE REGISTRATION CERTIFICATE — PRINTABLE", {
        size: 13.5,
        bold: true,
        step: 20
      });
      drawLine("Issued by GOVERNMENT OF KERALA | Form 23A Summary", {
        size: 10,
        color: rgb(0.35, 0.35, 0.35),
        step: 26
      });

      const entries = [
        ["Regn. Number", data.regnNo],
        ["Owner Name", data.ownerName],
        ["Son/Wife/Daughter of", data.swdOf],
        ["Date of Regn.", data.dateOfRegn],
        ["Regn. Validity", data.regnValidity],
        ["Chassis No", data.chassisNo],
        ["Engine/Motor No", data.engineNo],
        ["Fuel", data.fuel],
        ["Maker's Name", data.maker],
        ["Colour", data.colour],
        ["Registration Authority", data.rto],
        ["Address", (data.address || "").replace(/\s+/g, " ").trim()]
      ];

      for (const [k, v] of entries) {
        drawLine(`${k}: ${v || "-"}`, { size: 10.5, step: 19 });
      }

      return doc.save();
    }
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
let extractedData = {};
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
  extractedData = {};
  pdfInput.value = "";
  fileNameLabel.textContent = "";
  convertBtn.disabled = true;
  downloadLink.classList.add("hidden");
  statusBox.classList.add("hidden");
  fieldsEditor.innerHTML = `<p class="muted">Upload a PDF to extract and review fields.</p>`;

  activeBadge.textContent = currentConverter.badge;
  activeTitle.textContent = `${currentConverter.title} PDF Converter`;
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

async function extractTextFromPdf(arrayBuffer) {
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  const pagesText = [];

  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();
    const strings = content.items.map((item) => item.str).filter(Boolean);
    pagesText.push(strings.join(" "));
  }
  return pagesText.join("\n");
}

function parseFields(rawText, fieldDefs) {
  const normalized = rawText.replace(/\s+/g, " ").trim();
  const result = {};

  for (const f of fieldDefs) {
    const match = normalized.match(f.pattern) || rawText.match(f.pattern);
    result[f.key] = match && match[1] ? match[1].trim() : "";
  }
  return result;
}

function renderFieldInputs(fieldDefs, values) {
  fieldsEditor.innerHTML = "";
  for (const f of fieldDefs) {
    const wrap = document.createElement("div");
    wrap.className = "field-item";

    const label = document.createElement("label");
    label.htmlFor = `field_${f.key}`;
    label.textContent = f.label;

    const input = document.createElement("input");
    input.id = `field_${f.key}`;
    input.type = "text";
    input.value = values[f.key] || "";
    input.addEventListener("input", () => {
      extractedData[f.key] = input.value;
    });

    wrap.append(label, input);
    fieldsEditor.appendChild(wrap);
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
  setStatus("Reading PDF text...", "ok");

  try {
    const buffer = await file.arrayBuffer();
    const text = await extractTextFromPdf(buffer);
    extractedData = parseFields(text, currentConverter.fields);
    renderFieldInputs(currentConverter.fields, extractedData);
    convertBtn.disabled = false;
    setStatus("Fields extracted. Review or edit values if needed, then generate the printable PDF.", "ok");
  } catch (err) {
    convertBtn.disabled = true;
    setStatus(`Could not read PDF: ${err.message}`, "err");
  }
}

convertBtn.addEventListener("click", async () => {
  if (!currentConverter) return;
  try {
    const pdfBytes = await currentConverter.buildPdf(extractedData, window.PDFLib);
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
