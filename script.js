const API = "https://api.alquran.cloud/v1";

const list = document.getElementById("surah-list");
const search = document.getElementById("search");

let allSurahs = [];

async function loadSurahs() {
  try {
    list.textContent = "Loading Quran...";

    const response = await fetch(`${API}/surah`);

    if (!response.ok) {
      throw new Error("Unable to load Surahs");
    }

    const result = await response.json();
    allSurahs = result.data;

    const studioSurah = document.getElementById("studio-surah");

    if (studioSurah) {
      studioSurah.innerHTML = "";

      allSurahs.forEach(surah => {
        const option = document.createElement("option");
        option.value = surah.number;
        option.textContent =
          `${surah.number}. ${surah.englishName}`;
        studioSurah.appendChild(option);
      });

      fillAyahSelectors(studioSurah.value);
    }

    showSurahs(allSurahs);

    const requestedSurah = Number(
      new URLSearchParams(location.search).get("surah")
    );

    if (requestedSurah >= 1 && requestedSurah <= 114) {
      await loadSurah(requestedSurah, false);
    }

  } catch (error) {
    list.textContent =
      "Unable to load Quran. Check your internet connection.";
  }
}

function fillAyahSelectors(surahNumber) {
  const from = document.getElementById("ayah-from");
  const to = document.getElementById("ayah-to");

  if (!from || !to) return;

  const surah = allSurahs.find(
    item => item.number === Number(surahNumber)
  );

  from.innerHTML = "";
  to.innerHTML = "";

  if (!surah) {
    from.disabled = true;
    to.disabled = true;
    return;
  }

  for (let i = 1; i <= surah.numberOfAyahs; i++) {
    const fromOption = document.createElement("option");
    fromOption.value = i;
    fromOption.textContent = `Ayah ${i}`;
    from.appendChild(fromOption);

    const toOption = document.createElement("option");
    toOption.value = i;
    toOption.textContent = `Ayah ${i}`;
    to.appendChild(toOption);
  }

  from.disabled = false;
  to.disabled = false;
  from.value = "1";
  to.value = String(surah.numberOfAyahs);
}

function showSurahs(surahs) {
  list.innerHTML = "";

  surahs.forEach(surah => {
    const card = document.createElement("div");
    card.className = "surah-card";

    const title = document.createElement("h3");
    title.textContent =
      `${surah.number}. ${surah.englishName} — ${surah.name}`;

    const info = document.createElement("p");
    info.textContent =
      `${surah.englishNameTranslation} | ${surah.numberOfAyahs} verses | ${surah.revelationType}`;

    const button = document.createElement("button");
    button.textContent = "Read Surah";

    button.addEventListener("click", () => {
      loadSurah(surah.number);
    });

    card.append(title, info, button);
    list.appendChild(card);
  });
}


function updateSurahSEO(number) {
  const surah = allSurahs.find(
    item => item.number === Number(number)
  );

  if (!surah) return;

  document.title =
    `${surah.englishName} (${surah.name}) | AL-QURAN`;

  const description =
    `Read Surah ${surah.englishName} (${surah.name}) online with Arabic text, English translation, and audio recitation.`;

  let meta = document.querySelector('meta[name="description"]');

  if (meta) {
    meta.setAttribute("content", description);
  }
}

async function loadSurah(number, updateURL = true) {
  number = Number(number);

  if (!Number.isInteger(number) || number < 1 || number > 114) {
    return;
  }

  if (updateURL) {
    history.pushState({ surah: number }, "", `${location.pathname}?surah=${number}`);
  }

  updateSurahSEO(number);

  list.textContent = "Loading Surah...";

  try {
    const response = await fetch(
      `${API}/surah/${number}/editions/quran-uthmani,en.sahih`
    );

    if (!response.ok) {
      throw new Error("Surah unavailable");
    }

    const result = await response.json();

    const arabic = result.data[0];
    const english = result.data[1];

    list.innerHTML = "";

    const heading = document.createElement("h2");
    heading.textContent = arabic.englishName;
    list.appendChild(heading);

    const audio = document.createElement("audio");
    audio.controls = true;
    audio.preload = "none";
    audio.src =
      `https://cdn.islamic.network/quran/audio-surah/128/ar.alafasy/${number}.mp3`;

    list.appendChild(audio);

    arabic.ayahs.forEach((ayah, index) => {
      const box = document.createElement("div");
      box.className = "ayah";

      const arabicText = document.createElement("p");
      arabicText.className = "arabic";
      arabicText.textContent = ayah.text;

      const translation = document.createElement("p");
      translation.className = "translation";
      translation.textContent =
        english.ayahs[index].text;

      const verseNumber = document.createElement("small");
      verseNumber.textContent =
        `Verse ${ayah.numberInSurah}`;

      box.append(arabicText, translation, verseNumber);
      list.appendChild(box);
    });

    const back = document.createElement("button");
    back.textContent = "← Back to Surahs";
    back.addEventListener("click", () => {
      history.pushState({}, "", location.pathname);
      showSurahs(allSurahs);
    });

    list.prepend(back);

  } catch (error) {
    list.textContent =
      "Unable to load this Surah. Please try again.";
  }
}

search.addEventListener("input", () => {
  const keyword = search.value.toLowerCase();

  showSurahs(
    allSurahs.filter(surah =>
      surah.englishName.toLowerCase().includes(keyword) ||
      surah.englishNameTranslation.toLowerCase().includes(keyword) ||
      surah.name.includes(keyword)
    )
  );
});

loadSurahs();


// AL-QURAN VIDEO STUDIO: Dynamic Reciter System
const studioSurah = document.getElementById("studio-surah");
const studioReciter = document.getElementById("studio-reciter");
const studioStyle = document.getElementById("studio-style");
const studioAudio = document.getElementById("studio-audio");
const audioCredit = document.getElementById("audio-credit");
const reciterSearch = document.getElementById("reciter-search");

let allReciters = [];
let currentRecitations = [];
let audioRequestNumber = 0;

function showCredit(text, url) {
  audioCredit.textContent = "Credit: ";
  if (url) {
    const link = document.createElement("a");
    link.href = url;
    link.textContent = text;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    audioCredit.appendChild(link);
  } else {
    audioCredit.appendChild(document.createTextNode(text));
  }
}

function fillReciterList(filter = "") {
  if (!studioReciter) return;

  const resultsBox = document.getElementById("reciter-results");
  const previous = studioReciter.value;
  const query = filter.trim().toLowerCase();

  const matches = allReciters.filter(r =>
    `${r.nameEn || ""} ${r.nameAr || ""}`
      .toLowerCase().includes(query)
  );

  const popularReciters = [
    { value: "alqurancloud|ar.saudalshuraim", text: "Saud ash-Shuraim" },
    { value: "alqurancloud|ar.mahermuaiqly", text: "Maher Al-Muaiqly" },
    { value: "alqurancloud|ar.ahmedalajmi", text: "Ahmed al-Ajmi" },
    { value: "alqurancloud|ar.abdulbasitmurattal", text: "Abdul Basit Abdus-Samad" },
    { value: "mp3quran|yasser-dosari", text: "Yasser Al-Dosari" }
  ];

  const options = [
    { value: "ar.alafasy", text: "Mishary Rashid Alafasy" },
    ...popularReciters,
    ...matches.map(r => ({
      value: `way2quran|${r.slug}`,
      text: `${r.nameEn || r.slug} — ${r.nameAr || ""}`
    }))
  ];

  studioReciter.innerHTML = "";

  options.forEach(item => {
    const option = document.createElement("option");
    option.value = item.value;
    option.textContent = item.text;
    studioReciter.appendChild(option);
  });

  if ([...studioReciter.options].some(o => o.value === previous)) {
    studioReciter.value = previous;
  }

  if (!resultsBox) return;

  resultsBox.innerHTML = "";

  const visible = query
    ? options.filter(item =>
        item.text.toLowerCase().includes(query)
      ).slice(0, 20)
    : [];

  if (!query) return;

  if (!visible.length) {
    resultsBox.textContent = "No matching reciters found.";
    resultsBox.className = "reciter-empty";
    return;
  }

  resultsBox.className = "";

  visible.forEach(item => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "reciter-result";
    button.textContent = item.text;

    button.addEventListener("click", () => {
      studioReciter.value = item.value;
      resultsBox.innerHTML = "";
      reciterSearch.value = item.text.split(" — ")[0];
      loadStudioAudio();
    });

    resultsBox.appendChild(button);
  });
}

async function loadReciterCatalogue() {
  if (!studioReciter) return;

  try {
    audioCredit.textContent = "Loading reciter catalogue...";

    const base = "https://way2quran.com/api/public/v1/reciters";
    const firstResponse = await fetch(`${base}?page=1&pageSize=100`);
    if (!firstResponse.ok) throw new Error("Catalogue unavailable");

    const first = await firstResponse.json();
    const pages = first.pagination?.totalPages || 1;
    allReciters = [...(first.data || [])];

    if (pages > 1) {
      const requests = [];
      for (let page = 2; page <= pages; page++) {
        requests.push(
          fetch(`${base}?page=${page}&pageSize=100`)
            .then(r => {
              if (!r.ok) throw new Error("Page unavailable");
              return r.json();
            })
        );
      }

      const results = await Promise.all(requests);
      results.forEach(result => allReciters.push(...(result.data || [])));
    }

    fillReciterList(reciterSearch?.value || "");
    audioCredit.textContent = `Loaded ${allReciters.length} catalogue reciters.`;
    await loadStudioAudio();

  } catch (error) {
    console.error(error);
    audioCredit.textContent =
      "Catalogue could not load. Check your connection or browser access.";
  }
}

async function loadStudioAudio() {
  if (!studioSurah || !studioReciter || !studioAudio) return;

  const requestNumber = ++audioRequestNumber;
  const surahNumber = Number(studioSurah.value);
  const selected = studioReciter.value;

  if (!surahNumber || !selected) return;

  studioAudio.pause();
  studioAudio.removeAttribute("src");
  studioAudio.load();
  audioCredit.textContent = "Loading recitation...";

  try {
    let audioURL;
    let credit;
    let creditURL = "";

    if (selected === "ar.alafasy") {
      if (studioStyle) {
        studioStyle.innerHTML = '<option value="standard">Standard</option>';
      }

      audioURL =
        `https://cdn.islamic.network/quran/audio-surah/128/ar.alafasy/${surahNumber}.mp3`;
      credit = "Mishary Rashid Alafasy — Quran audio";

    } else if (selected.startsWith("alqurancloud|")) {
      const edition = selected.split("|")[1];

      if (studioStyle) {
        studioStyle.innerHTML = '<option value="standard">Standard</option>';
      }

      const response = await fetch(
        `https://api.alquran.cloud/v1/surah/${surahNumber}/${encodeURIComponent(edition)}`
      );

      if (!response.ok) throw new Error("AlQuran Cloud audio unavailable");

      const result = await response.json();
      audioURL = result.data?.audio;
      credit = result.data?.edition?.englishName || "AlQuran Cloud";
      creditURL = "https://alquran.cloud/";

      if (!audioURL) throw new Error("Audio URL missing");

    } else if (selected.startsWith("way2quran|")) {
      const slug = selected.split("|")[1];

      const detailResponse = await fetch(
        `https://way2quran.com/api/public/v1/reciters/${encodeURIComponent(slug)}`
      );
      if (!detailResponse.ok) throw new Error("Reciter details unavailable");

      const detail = await detailResponse.json();
      currentRecitations = detail.data?.recitations || [];

      if (!currentRecitations.length) {
        throw new Error("No recitation styles found");
      }

      if (!studioStyle) throw new Error("Style selector is missing");

      const oldStyle = studioStyle.value;
      studioStyle.innerHTML = "";

      currentRecitations.forEach(style => {
        const option = document.createElement("option");
        option.value = style.slug;
        option.textContent = style.nameEn || style.nameAr || style.slug;
        studioStyle.appendChild(option);
      });

      if ([...studioStyle.options].some(o => o.value === oldStyle)) {
        studioStyle.value = oldStyle;
      }

      const styleSlug = studioStyle.value;
      const audioResponse = await fetch(
        `https://way2quran.com/api/public/v1/audio/${encodeURIComponent(slug)}/${encodeURIComponent(styleSlug)}/${surahNumber}?style=none`
      );
      if (!audioResponse.ok) throw new Error("Audio unavailable");

      const result = await audioResponse.json();
      audioURL = result.data?.url;
      credit = result.data?.credit?.text || "Way2Quran";
      creditURL = result.data?.credit?.url || "";

      if (!audioURL) throw new Error("Audio URL missing");

    } else if (selected === "mp3quran|yasser-dosari") {
      if (studioStyle) {
        studioStyle.innerHTML =
          '<option value="murattal">Murattal — Hafs an Asim</option>';
      }

      audioURL =
        `https://cdn.mp3quran.net/audio/yasser-dosari/r1/${String(surahNumber).padStart(3, "0")}.mp3`;

      credit = "Yasser Al-Dosari — MP3Quran";
      creditURL = "https://mp3quran.net/";

    } else {
      throw new Error("Unknown reciter");
    }

    if (requestNumber !== audioRequestNumber) return;

    studioAudio.src = audioURL;
    studioAudio.load();
    showCredit(credit, creditURL);

  } catch (error) {
    if (requestNumber !== audioRequestNumber) return;
    audioCredit.textContent =
      "Unable to load this recitation. Please try another selection.";
    console.error(error);
  }
}

if (studioSurah && studioReciter) {
  studioSurah.addEventListener("change", () => {
    fillAyahSelectors(studioSurah.value);
    loadStudioAudio();
  });

  studioReciter.addEventListener("change", loadStudioAudio);
}

if (studioStyle) {
  studioStyle.addEventListener("change", loadStudioAudio);
}

if (reciterSearch) {
  reciterSearch.addEventListener("input", () => {
    fillReciterList(reciterSearch.value);
  });
}

loadReciterCatalogue();


window.addEventListener("popstate", () => {
  const number = Number(
    new URLSearchParams(location.search).get("surah")
  );

  if (number >= 1 && number <= 114) {
    loadSurah(number, false);
  } else {
    showSurahs(allSurahs);

    document.title = "AL-QURAN | Read the Holy Quran Online";

    const meta = document.querySelector('meta[name="description"]');

    if (meta) {
      meta.setAttribute(
        "content",
        "Read the Holy Quran online for free. Explore Quran chapters, Arabic verses, English translations, and beautiful audio recitations."
      );
    }
  }
});


// AL-QURAN: Coordinated image and video background previews
const videoUpload = document.getElementById("background-video-upload");
const imageUpload = document.getElementById("background-upload");
const previewBox = document.getElementById("video-preview");

if (videoUpload && imageUpload && previewBox) {
  const videoPlayer = document.createElement("video");
  const imagePreview = document.createElement("img");

  videoPlayer.id = "background-video-preview";
  videoPlayer.controls = true;
  videoPlayer.muted = true;
  videoPlayer.loop = true;
  videoPlayer.playsInline = true;
  videoPlayer.style.width = "100%";
  videoPlayer.style.height = "100%";
  videoPlayer.style.objectFit = "cover";
  videoPlayer.style.borderRadius = "10px";
  videoPlayer.style.position = "absolute";
  videoPlayer.style.inset = "0";
  videoPlayer.style.zIndex = "1";
  videoPlayer.style.display = "none";

  imagePreview.id = "background-image-preview";
  imagePreview.alt = "Custom Quran video background";
  imagePreview.style.width = "100%";
  imagePreview.style.height = "100%";
  imagePreview.style.objectFit = "cover";
  imagePreview.style.position = "absolute";
  imagePreview.style.inset = "0";
  imagePreview.style.borderRadius = "10px";
  imagePreview.style.zIndex = "1";
  imagePreview.style.display = "none";

  previewBox.style.position = "relative";
  previewBox.style.overflow = "hidden";
  previewBox.prepend(videoPlayer);
  previewBox.prepend(imagePreview);

  let currentVideoURL = null;
  let currentImageURL = null;

  videoUpload.addEventListener("change", () => {
    const file = videoUpload.files[0];
    if (!file) return;

    if (!file.type.startsWith("video/")) {
      alert("Please select a video file.");
      videoUpload.value = "";
      return;
    }

    // Clear the image preview and its selected file.
    imageUpload.value = "";
    imagePreview.style.display = "none";
    imagePreview.removeAttribute("src");

    if (currentImageURL) {
      URL.revokeObjectURL(currentImageURL);
      currentImageURL = null;
    }

    // Replace the previous video.
    if (currentVideoURL) {
      URL.revokeObjectURL(currentVideoURL);
    }

    currentVideoURL = URL.createObjectURL(file);
    videoPlayer.src = currentVideoURL;
    videoPlayer.style.display = "block";
    videoPlayer.load();

    videoPlayer.play().catch(() => {
      console.log("Press play to preview your video.");
    });
  });

  imageUpload.addEventListener("change", () => {
    const file = imageUpload.files[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      alert("Please select an image file.");
      imageUpload.value = "";
      return;
    }

    // Clear the video preview and its selected file.
    videoUpload.value = "";
    videoPlayer.pause();
    videoPlayer.style.display = "none";
    videoPlayer.removeAttribute("src");
    videoPlayer.load();

    if (currentVideoURL) {
      URL.revokeObjectURL(currentVideoURL);
      currentVideoURL = null;
    }

    // Replace the previous image.
    if (currentImageURL) {
      URL.revokeObjectURL(currentImageURL);
    }

    currentImageURL = URL.createObjectURL(file);
    imagePreview.src = currentImageURL;
    imagePreview.style.display = "block";
  });
}
