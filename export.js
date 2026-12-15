// AL-QURAN INSTANT VIDEO EXPORT ENGINE

const EXPORT_API = "https://api.alquran.cloud/v1";

const exportButton = document.getElementById("export-video");
const exportStatus = document.getElementById("export-status");
const exportArabic = document.getElementById("overlay-arabic");
const exportTranslation = document.getElementById("overlay-translation");
const exportSurahTitle = document.getElementById("overlay-surah-title");
const exportAyahNumber = document.getElementById("overlay-ayah-number");

const exportCanvas = document.createElement("canvas");
const exportContext = exportCanvas.getContext("2d");

let exportAnimationFrame = null;
let exportRecorder = null;
let exportAudioContext = null;
let exportAudioDestination = null;
let exportFailed = false;

function setExportDimensions() {
  const landscape =
    document.getElementById("video-format")?.value === "landscape";

  exportCanvas.width = landscape ? 1920 : 1080;
  exportCanvas.height = landscape ? 1080 : 1920;
}

function drawCover(source, width, height) {
  const sw = source.videoWidth || source.naturalWidth;
  const sh = source.videoHeight || source.naturalHeight;

  if (!sw || !sh) return false;

  const scale = Math.max(width / sw, height / sh);
  const dw = sw * scale;
  const dh = sh * scale;

  exportContext.drawImage(
    source,
    (width - dw) / 2,
    (height - dh) / 2,
    dw,
    dh
  );

  return true;
}

function drawExportBackground() {
  const width = exportCanvas.width;
  const height = exportCanvas.height;

  const video = document.getElementById("background-video-preview");
  const image = document.getElementById("background-image-preview");
  const preset = document.getElementById("background-preset")?.value;

  exportContext.clearRect(0, 0, width, height);

  let drawn = false;

  try {
    if (
      video &&
      video.style.display !== "none" &&
      video.readyState >= 2 &&
      video.videoWidth > 0 &&
      (video.currentSrc.startsWith("blob:") ||
       video.crossOrigin === "anonymous")
    ) {
      drawn = drawCover(video, width, height);
    }

    if (
      !drawn &&
      image &&
      image.style.display !== "none" &&
      image.complete &&
      image.naturalWidth > 0
    ) {
      drawn = drawCover(image, width, height);
    }
  } catch (error) {
    console.warn("Background drawing unavailable:", error);
  }

  if (!drawn) {
    const colors = {
      night: ["#10284b", "#020817"],
      mountains: ["#71899b", "#172d42"],
      ocean: ["#087caa", "#031b39"],
      nature: ["#39764a", "#071d12"],
      desert: ["#c18b48", "#432817"]
    };

    const selected = colors[preset] || colors.night;
    const gradient = exportContext.createLinearGradient(0, 0, width, height);

    gradient.addColorStop(0, selected[0]);
    gradient.addColorStop(1, selected[1]);

    exportContext.fillStyle = gradient;
    exportContext.fillRect(0, 0, width, height);
  }
}

function wrapExportText(text, maxWidth, font, direction = "ltr") {
  exportContext.font = font;
  exportContext.direction = direction;

  const words = text.trim().split(/\s+/);
  const lines = [];
  let line = "";

  for (const word of words) {
    const test = line ? line + " " + word : word;

    if (exportContext.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }

  if (line) lines.push(line);
  return lines;
}

function drawExportText() {
  const width = exportCanvas.width;
  const height = exportCanvas.height;
  const size = width * 0.039;
  const maxWidth = width * 0.88;

  const title = exportSurahTitle?.textContent || "";
  const arabic = exportArabic?.textContent || "";
  const translation = exportTranslation?.textContent || "";
  const ayah = exportAyahNumber?.textContent || "";

  const arabicFont = `${size}px "Noto Naskh Arabic", "Amiri", serif`;
  const englishFont = `${size}px Arial`;

  exportContext.fillStyle = "#ffffff";
  exportContext.textAlign = "center";
  exportContext.textBaseline = "middle";
  exportContext.shadowColor = "#000000";
  exportContext.shadowBlur = 8;
  exportContext.shadowOffsetX = 2;
  exportContext.shadowOffsetY = 2;

  exportContext.direction = "ltr";
  exportContext.font = `bold ${size}px Arial`;
  exportContext.fillText(title, width / 2, height * 0.24, maxWidth);

  const arabicLines =
    wrapExportText(arabic, maxWidth, arabicFont, "rtl");

  const englishLines =
    wrapExportText(translation, maxWidth, englishFont, "ltr");

  const lineHeight = size * 1.65;
  let y = height * 0.37;

  exportContext.font = arabicFont;
  exportContext.direction = "rtl";

  for (const line of arabicLines) {
    exportContext.fillText(line, width / 2, y, maxWidth);
    y += lineHeight;
  }

  y += size;
  exportContext.font = englishFont;
  exportContext.direction = "ltr";

  for (const line of englishLines) {
    exportContext.fillText(line, width / 2, y, maxWidth);
    y += lineHeight;
  }

  exportContext.font = `${size * 0.65}px Arial`;
  exportContext.fillText(ayah, width / 2, height * 0.88);

  exportContext.shadowBlur = 0;
  exportContext.shadowOffsetX = 0;
  exportContext.shadowOffsetY = 0;
}

function drawExportFrame() {
  drawExportBackground();
  drawExportText();
  exportAnimationFrame = requestAnimationFrame(drawExportFrame);
}

function stopExportAnimation() {
  if (exportAnimationFrame !== null) {
    cancelAnimationFrame(exportAnimationFrame);
    exportAnimationFrame = null;
  }
}

function getSupportedMimeType() {
  const types = [
    "video/webm;codecs=vp9,opus",
    "video/webm;codecs=vp8,opus",
    "video/webm"
  ];

  return types.find(type => MediaRecorder.isTypeSupported(type));
}

async function fetchAyahAudio(url) {
  let response;
  try {
    const proxyUrl = url.replace(
      "https://cdn.islamic.network/quran/audio/",
      "http://127.0.0.1:8002/audio/"
    );
    response = await fetch(proxyUrl);
  } catch (error) {
    throw new Error("Recitation audio fetch failed: " + url + " | " + error.message);
  }

  if (!response.ok) {
    throw new Error("Could not download a Quran audio Ayah.");
  }

  const data = await response.arrayBuffer();
  return exportAudioContext.decodeAudioData(data);
}

async function startVideoExport() {
  if (!window.MediaRecorder || !exportCanvas.captureStream) {
    exportStatus.textContent = "Your browser does not support video export.";
    return;
  }

  const surahSelect = document.getElementById("studio-surah");
  const reciterSelect = document.getElementById("studio-reciter");
  const fromInput = document.getElementById("ayah-from");
  const toInput = document.getElementById("ayah-to");

  const surahNumber = Number(surahSelect?.value);
  const reciter = reciterSelect?.value || "ar.alafasy";
  const ayahFrom = Number(fromInput?.value);
  const ayahTo = Number(toInput?.value);

  if (
    !surahNumber ||
    !ayahFrom ||
    !ayahTo ||
    ayahFrom < 1 ||
    ayahTo < ayahFrom
  ) {
    exportStatus.textContent = "Please select a valid Surah and Ayah range.";
    return;
  }

  try {
    exportButton.disabled = true;
    exportFailed = false;
    exportStatus.textContent = "Loading Quran text and recitation...";

    setExportDimensions();

    const AudioContextClass =
      window.AudioContext || window.webkitAudioContext;

    if (!AudioContextClass) {
      throw new Error("Audio export is not supported by this browser.");
    }

    exportAudioContext = new AudioContextClass();
    await exportAudioContext.resume();

    const textResponse = await fetch(
      `${EXPORT_API}/surah/${surahNumber}/editions/quran-uthmani,en.sahih`
    );

    const audioResponse = await fetch(
      `${EXPORT_API}/surah/${surahNumber}/${encodeURIComponent(reciter)}`
    );

    if (!textResponse.ok || !audioResponse.ok) {
      throw new Error("Could not load Quran data.");
    }

    const textData = await textResponse.json();
    const audioData = await audioResponse.json();

    const arabicAyahs = textData.data[0].ayahs;
    const englishAyahs = textData.data[1].ayahs;
    const audioAyahs = audioData.data.ayahs;

    if (ayahTo > arabicAyahs.length) {
      throw new Error("The selected Ayah range is outside this Surah.");
    }

    const selectedAyahs = [];

    for (let number = ayahFrom; number <= ayahTo; number++) {
      const index = number - 1;

      if (
        !arabicAyahs[index] ||
        !englishAyahs[index] ||
        !audioAyahs[index]?.audio
      ) {
        throw new Error("A selected Quran Ayah is unavailable.");
      }

      selectedAyahs.push({
        arabic: arabicAyahs[index].text,
        translation: englishAyahs[index].text,
        audio: audioAyahs[index].audio,
        number
      });
    }

    exportSurahTitle.textContent =
      `Surah ${textData.data[0].englishName} - ${textData.data[0].name}`;

    exportAudioDestination =
      exportAudioContext.createMediaStreamDestination();

    const mimeType = getSupportedMimeType();

    if (!mimeType) {
      throw new Error("No supported WebM format found.");
    }

    exportStatus.textContent = "Preparing the first Quran recitation...";

    let firstBuffer = await fetchAyahAudio(selectedAyahs[0].audio);

    const videoStream = exportCanvas.captureStream(30);
    const audioTracks = exportAudioDestination.stream.getAudioTracks();

    if (!audioTracks.length) {
      throw new Error("Could not create the Quran audio track.");
    }

    const combinedStream = new MediaStream([
      ...videoStream.getVideoTracks(),
      ...audioTracks
    ]);

    exportRecorder = new MediaRecorder(combinedStream, {
      mimeType,
      videoBitsPerSecond: 5000000
    });

    let chunks = [];

    exportRecorder.ondataavailable = event => {
      if (event.data && event.data.size > 0) {
        chunks.push(event.data);
      }
    };

    exportRecorder.onerror = () => {
      exportFailed = true;
      exportStatus.textContent = "Video export failed.";
      stopExportAnimation();
    };

    exportRecorder.onstop = () => {
      stopExportAnimation();

      combinedStream.getTracks().forEach(track => track.stop());

      if (exportAudioContext) {
        exportAudioContext.close();
        exportAudioContext = null;
      }

      if (exportFailed) {
        exportButton.disabled = false;
        return;
      }

      const blob = new Blob(chunks, { type: mimeType });

      if (!blob.size) {
        exportStatus.textContent = "The video file is empty.";
        exportButton.disabled = false;
        return;
      }

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");

      link.href = url;
      link.download = "AL-QURAN-VIDEO.webm";

      document.body.appendChild(link);
      link.click();
      link.remove();

      exportStatus.textContent =
        "Video created! Your download should begin shortly.";

      setTimeout(() => URL.revokeObjectURL(url), 60000);
      exportButton.disabled = false;
    };

    async function playAyah(index, preparedBuffer = null) {
      if (index >= selectedAyahs.length) {
        if (exportRecorder.state === "recording") {
          exportRecorder.stop();
        }
        return;
      }

      const ayah = selectedAyahs[index];

      exportArabic.textContent = ayah.arabic;
      exportTranslation.textContent = ayah.translation;
      exportAyahNumber.textContent = `Ayah ${ayah.number}`;

      const buffer = preparedBuffer ||
        await fetchAyahAudio(ayah.audio);

      const source = exportAudioContext.createBufferSource();
      source.buffer = buffer;
      source.connect(exportAudioDestination);

      source.onended = () => {
        source.disconnect();

        playAyah(index + 1).catch(error => {
          exportFailed = true;
          exportStatus.textContent = "Audio export error: " + error.message;

          if (exportRecorder.state === "recording") {
            exportRecorder.stop();
          }
        });
      };

      source.start();
      exportStatus.textContent =
        `Creating video... Ayah ${ayah.number} of ${ayahTo}.`;
    }

    drawExportFrame();
    exportRecorder.start(1000);

    await playAyah(0, firstBuffer);
    firstBuffer = null;

  } catch (error) {
    exportFailed = true;
    stopExportAnimation();

    if (exportRecorder && exportRecorder.state === "recording") {
      exportRecorder.stop();
    } else {
      if (exportAudioContext) {
        await exportAudioContext.close().catch(() => {});
        exportAudioContext = null;
      }

      exportButton.disabled = false;
    }

    exportStatus.textContent = "Export error: " + error.message;
    console.error("Quran video export error:", error);
  }
}

if (exportButton) {
  exportButton.addEventListener("click", startVideoExport);
}

console.log("AL-QURAN instant audio export engine loaded.");
