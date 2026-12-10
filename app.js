// State
let loadedFiles = [];
let activeImage = null;
let activeFileName = "photo";
let isPro = localStorage.getItem("fps_is_pro") === "true";

// Elements
const dropZone = document.getElementById("dropZone");
const fileInput = document.getElementById("fileInput");
const sampleBtn = document.getElementById("sampleBtn");
const previewArea = document.getElementById("previewArea");
const canvas = document.getElementById("previewCanvas");
const ctx = canvas.getContext("2d");

const ratioSelect = document.getElementById("ratioSelect");
const borderRange = document.getElementById("borderRange");
const borderVal = document.getElementById("borderVal");
const filterSelect = document.getElementById("filterSelect");
const formatSelect = document.getElementById("formatSelect");

const dpiBadge = document.getElementById("dpiBadge");
const fileInfo = document.getElementById("fileInfo");
const downloadBtn = document.getElementById("downloadBtn");
const batchZipBtn = document.getElementById("batchZipBtn");
const resetBtn = document.getElementById("resetBtn");
const sharePresetBtn = document.getElementById("sharePresetBtn");

// Pro Modal Elements
const proModal = document.getElementById("proModal");
const openProBtn = document.getElementById("openProBtn");
const closeProBtn = document.getElementById("closeProBtn");
const licenseInput = document.getElementById("licenseInput");
const activateBtn = document.getElementById("activateBtn");
const licenseStatus = document.getElementById("licenseStatus");

// Initialize Pro UI state & URL presets
function init() {
  updateProUI();
  loadPresetFromHash();
}

function updateProUI() {
  if (isPro) {
    openProBtn.textContent = "Pro Active ✓";
    openProBtn.style.background = "#16a34a";
    batchZipBtn.textContent = "Batch Export All (.ZIP)";
  }
}

// Parse URL hash presets (e.g., #ratio=5:7&border=6&filter=bw-classic)
function loadPresetFromHash() {
  const hash = window.location.hash.replace("#", "");
  if (!hash) return;
  const params = new URLSearchParams(hash);
  if (params.get("ratio")) ratioSelect.value = params.get("ratio");
  if (params.get("border")) {
    borderRange.value = params.get("border");
    borderVal.textContent = `${params.get("border")}%`;
  }
  if (params.get("filter")) filterSelect.value = params.get("filter");
  if (params.get("format")) formatSelect.value = params.get("format");
}

function updateHash() {
  const params = new URLSearchParams({
    ratio: ratioSelect.value,
    border: borderRange.value,
    filter: filterSelect.value,
    format: formatSelect.value,
  });
  history.replaceState(null, "", `#${params.toString()}`);
}

// Handle File Selection
fileInput.addEventListener("change", (e) => handleFiles(e.target.files));

dropZone.addEventListener("dragover", (e) => {
  e.preventDefault();
  dropZone.classList.add("dragover");
});

dropZone.addEventListener("dragleave", () => dropZone.classList.remove("dragover"));

dropZone.addEventListener("drop", (e) => {
  e.preventDefault();
  dropZone.classList.remove("dragover");
  handleFiles(e.dataTransfer.files);
});

async function handleFiles(fileList) {
  const files = Array.from(fileList).filter((f) => f.type.startsWith("image/"));
  if (!files.length) return;

  if (!isPro && files.length > 3) {
    alert("Free tier supports up to 3 photos at a time. Unlock Pro to batch process up to 100 photos!");
    proModal.classList.remove("hidden");
    loadedFiles = files.slice(0, 3);
  } else {
    loadedFiles = files.slice(0, 100);
  }

  activeFileName = loadedFiles[0].name.replace(/\.[^/.]+$/, "");
  activeImage = await loadImageFromFile(loadedFiles[0]);
  showPreview();
}

function loadImageFromFile(file) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });
}

// Generate built-in sample photo for instant testing
sampleBtn.addEventListener("click", () => {
  const sampleCanvas = document.createElement("canvas");
  sampleCanvas.width = 2100;
  sampleCanvas.height = 1500;
  const sctx = sampleCanvas.getContext("2d");

  const grad = sctx.createLinearGradient(0, 0, 2100, 1500);
  grad.addColorStop(0, "#1e293b");
  grad.addColorStop(0.5, "#475569");
  grad.addColorStop(1, "#cbd5e1");
  sctx.fillStyle = grad;
  sctx.fillRect(0, 0, 2100, 1500);

  sctx.fillStyle = "#f8fafc";
  sctx.beginPath();
  sctx.arc(1050, 680, 260, 0, Math.PI * 2);
  sctx.fill();

  sctx.fillStyle = "#0f172a";
  sctx.fillRect(0, 1050, 2100, 450);

  const img = new Image();
  img.onload = () => {
    loadedFiles = [];
    activeFileName = "sample-print";
    activeImage = img;
    showPreview();
  };
  img.src = sampleCanvas.toDataURL("image/jpeg", 0.95);
});

function showPreview() {
  dropZone.classList.add("hidden");
  previewArea.classList.remove("hidden");
  renderCanvas(activeImage, canvas);
}

// Core Rendering Engine (Crop + Gallery Border + B&W Tone)
function renderCanvas(img, targetCanvas) {
  if (!img) return;
  const ratioSetting = ratioSelect.value;
  const borderPct = parseInt(borderRange.value, 10) / 100;
  const filterSetting = filterSelect.value;

  let srcW = img.width;
  let srcH = img.height;
  let sx = 0;
  let sy = 0;

  if (ratioSetting !== "original") {
    const [rw, rh] = ratioSetting.split(":").map(Number);
    const targetRatio = rw / rh;
    const currentRatio = srcW / srcH;

    if (currentRatio > targetRatio) {
      const newW = Math.round(srcH * targetRatio);
      sx = Math.round((srcW - newW) / 2);
      srcW = newW;
    } else if (currentRatio < targetRatio) {
      const newH = Math.round(srcW / targetRatio);
      sy = Math.round((srcH - newH) / 2);
      srcH = newH;
    }
  }

  const borderPx = Math.round(Math.min(srcW, srcH) * borderPct);
  const outW = srcW + borderPx * 2;
  const outH = srcH + borderPx * 2;

  targetCanvas.width = outW;
  targetCanvas.height = outH;
  const tctx = targetCanvas.getContext("2d");

  // White gallery mat background
  tctx.fillStyle = "#ffffff";
  tctx.fillRect(0, 0, outW, outH);

  // Tone filters
  if (filterSetting === "bw-classic") {
    tctx.filter = "grayscale(100%) contrast(108%)";
  } else if (filterSetting === "bw-contrast") {
    tctx.filter = "grayscale(100%) contrast(132%) brightness(103%)";
  } else {
    tctx.filter = "none";
  }

  tctx.drawImage(img, sx, sy, srcW, srcH, borderPx, borderPx, srcW, srcH);
  tctx.filter = "none";

  // Update DPI & resolution meter if rendering main preview
  if (targetCanvas === canvas) {
    updateMetrics(outW, outH, ratioSetting);
  }
}

function updateMetrics(w, h, ratioSetting) {
  fileInfo.textContent = `${w} × ${h} px`;

  // Estimate physical print inches based on selected ratio (default 5x7 reference)
  let printInchesW = 5;
  if (ratioSetting !== "original") {
    printInchesW = parseFloat(ratioSetting.split(":")[0]);
  }
  const dpi = Math.round(w / printInchesW);

  dpiBadge.className = "dpi-badge";
  if (dpi >= 280) {
    dpiBadge.textContent = `Print Quality: ${dpi} DPI (Crisp)`;
    dpiBadge.classList.add("dpi-good");
  } else if (dpi >= 180) {
    dpiBadge.textContent = `Print Quality: ${dpi} DPI (Good)`;
    dpiBadge.classList.add("dpi-ok");
  } else {
    dpiBadge.textContent = `Print Quality: ${dpi} DPI (Low for large print)`;
    dpiBadge.classList.add("dpi-low");
  }
}

// Live Control Listeners
[ratioSelect, filterSelect, formatSelect].forEach((el) => {
  el.addEventListener("change", () => {
    updateHash();
    if (activeImage) renderCanvas(activeImage, canvas);
  });
});

borderRange.addEventListener("input", () => {
  borderVal.textContent = `${borderRange.value}%`;
  updateHash();
  if (activeImage) renderCanvas(activeImage, canvas);
});

// Single Image Download (Free)
downloadBtn.addEventListener("click", () => {
  if (!activeImage) return;
  const mime = formatSelect.value;
  const ext = mime.split("/")[1] === "jpeg" ? "jpg" : mime.split("/")[1];
  const link = document.createElement("a");
  link.download = `${activeFileName}-framed.${ext}`;
  link.href = canvas.toDataURL(mime, 0.94);
  link.click();
});

// Batch ZIP Download (Pro)
batchZipBtn.addEventListener("click", async () => {
  if (!isPro) {
    proModal.classList.remove("hidden");
    return;
  }
  if (!loadedFiles.length) {
    alert("Select multiple photos first to export a batch ZIP!");
    return;
  }

  batchZipBtn.disabled = true;
  batchZipBtn.textContent = "Building ZIP...";

  try {
    await ensureJSZip();
    const zip = new JSZip();
    const offCanvas = document.createElement("canvas");
    const mime = formatSelect.value;
    const ext = mime.split("/")[1] === "jpeg" ? "jpg" : mime.split("/")[1];

    for (let i = 0; i < loadedFiles.length; i++) {
      const img = await loadImageFromFile(loadedFiles[i]);
      renderCanvas(img, offCanvas);
      const dataUrl = offCanvas.toDataURL(mime, 0.94);
      const base64 = dataUrl.split(",")[1];
      const cleanName = loadedFiles[i].name.replace(/\.[^/.]+$/, "");
      zip.file(`${cleanName}-framed.${ext}`, base64, { base64: true });
    }

    const blob = await zip.generateAsync({ type: "blob" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "framed-photos-batch.zip";
    link.click();
  } finally {
    batchZipBtn.disabled = false;
    batchZipBtn.textContent = "Batch Export All (.ZIP)";
  }
});

function ensureJSZip() {
  if (window.JSZip) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js";
    s.onload = resolve;
    s.onerror = reject;
    document.head.appendChild(s);
  });
}

resetBtn.addEventListener("click", () => {
  activeImage = null;
  loadedFiles = [];
  fileInput.value = "";
  previewArea.classList.add("hidden");
  dropZone.classList.remove("hidden");
});

sharePresetBtn.addEventListener("click", async () => {
  updateHash();
  try {
    await navigator.clipboard.writeText(window.location.href);
    sharePresetBtn.textContent = "Preset Link Copied!";
    setTimeout(() => (sharePresetBtn.textContent = "Copy Shareable Preset Link"), 2000);
  } catch {
    alert("Copy this link to share your preset:\n" + window.location.href);
  }
});

// Modal & License Verification
openProBtn.addEventListener("click", () => proModal.classList.remove("hidden"));
closeProBtn.addEventListener("click", () => proModal.classList.add("hidden"));

activateBtn.addEventListener("click", async () => {
  const key = licenseInput.value.trim();
  if (!key) {
    licenseStatus.textContent = "Please enter your license key.";
    licenseStatus.style.color = "#dc2626";
    return;
  }

  // Replace this validation block with your Gumroad/Polar product ID check in Step 5
  if (key.length >= 8) {
    isPro = true;
    localStorage.setItem("fps_is_pro", "true");
    localStorage.setItem("fps_license_key", key);
    updateProUI();
    licenseStatus.textContent = "Pro unlocked! Enjoy unlimited batch exports.";
    licenseStatus.style.color = "#16a34a";
    setTimeout(() => proModal.classList.add("hidden"), 1200);
  } else {
    license
