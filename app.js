// ==========================================
// 0. GEMINI API AYARLARI
// ==========================================
const GEMINI_API_KEY = "AQ.Ab8RN6K3PhHblEjJzheQWh0sOr1N_Vf-HLsBdMFYP7XaCKnlqw";
const GEMINI_URL =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-4-hydrogen:generateContent";

// ==========================================
// 1. HTML ELEMENTLERİNİ YAKALAMA (DOM)
// ==========================================
const cityForm = document.getElementById("city-form");
const cityInput = document.getElementById("city-input");
const locationNameEl = document.getElementById("location-name");
const tempEl = document.getElementById("temp");
const weatherIconEl = document.getElementById("weather-icon");
const weatherDescEl = document.getElementById("weather-desc");

const addItemForm = document.getElementById("add-item-form");
const itemPhotoInput = document.getElementById("item-photo");
const fileLabelText = document.getElementById("file-label-text");
const itemNameInput = document.getElementById("item-name");
const itemCategorySelect = document.getElementById("item-category");
const wardrobeGridEl = document.getElementById("wardrobe-grid");
const wardrobeCountEl = document.getElementById("wardrobe-count");
const loadSampleBtn = document.getElementById("load-sample-btn");
const clearWardrobeBtn = document.getElementById("clear-wardrobe-btn");

const pillButtons = document.querySelectorAll(".pill-btn");
const aiNoteEl = document.getElementById("ai-note");
const outfitCollageEl = document.getElementById("outfit-collage");
const outfitActionsEl = document.getElementById("outfit-actions");
const refreshBtn = document.getElementById("refresh-outfit");
const saveOutfitBtn = document.getElementById("save-outfit-btn");

const favoritesSection = document.getElementById("favorites-section");
const favoritesListEl = document.getElementById("favorites-list");

const CATEGORY_LABELS = {
  ust: "Üst Giyim",
  disGiyim: "Dış Giyim",
  alt: "Alt Giyim",
  ayakkabi: "Ayakkabı"
};

// ==========================================
// 2. UYGULAMA HAFIZASI (STATE)
// ==========================================
let latestWeather = null;
let selectedOccasion = "Okul / İş";
let previousSelectedIds = [];
let currentDisplayedOutfit = []; // Ekranda o an gösterilen kombinin parçalarını tutar

// Kayıtlı gardırop ve favori kombinleri tarayıcı hafızasından yükle:
let wardrobe = JSON.parse(localStorage.getItem("myPinkWardrobe")) || [];
let favoriteOutfits = JSON.parse(localStorage.getItem("myPinkFavorites")) || [];

// ==========================================
// 3. FOTOĞRAF KÜÇÜLTME FONKSİYONU (CANVAS)
// ==========================================
function compressImage(file) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const maxSize = 260;
        let width = img.width;
        let height = img.height;

        if (width > height && width > maxSize) {
          height = Math.round((height * maxSize) / width);
          width = maxSize;
        } else if (height > maxSize) {
          width = Math.round((width * maxSize) / height);
          height = maxSize;
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", 0.75));
      };
      img.src = event.target.result;
    };
    reader.readAsDataURL(file);
  });
}

// ==========================================
// 4. GARDIROBU KAYDETME VE EKRANA ÇİZME
// ==========================================
function saveAndRenderWardrobe() {
  localStorage.setItem("myPinkWardrobe", JSON.stringify(wardrobe));
  wardrobeCountEl.textContent = `(${wardrobe.length})`;

  wardrobeGridEl.innerHTML = wardrobe
    .map(
      (item) => `
      <div class="wardrobe-thumb">
        <button type="button" class="delete-item-btn" onclick="deleteWardrobeItem('${item.id}')">×</button>
        <img src="${item.image}" alt="${item.name}" />
        <span>${item.name}</span>
      </div>
    `
    )
    .join("");
}

function deleteWardrobeItem(id) {
  wardrobe = wardrobe.filter((item) => item.id !== id);
  saveAndRenderWardrobe();
  updateOutfitRecommendation();
}

// ==========================================
// 5. FAVORİ KOMBİNLERİ KAYDETME VE ÇİZME
// ==========================================
function saveAndRenderFavorites() {
  localStorage.setItem("myPinkFavorites", JSON.stringify(favoriteOutfits));

  // Hiç favori kombin yoksa kartı gizle (hidden = true), varsa göster (hidden = false):
  favoritesSection.hidden = favoriteOutfits.length === 0;

  // Dışarıdaki .map() her bir favori kombini çizer:
  favoritesListEl.innerHTML = favoriteOutfits
    .map(
      (fav) => `
      <div class="fav-item">
        <div class="fav-header">
          <span>📍 ${fav.city} (${fav.temp}°C) • ${fav.occasion}</span>
          <button type="button" class="delete-fav-btn" onclick="deleteFavoriteOutfit('${fav.id}')">Sil</button>
        </div>
        <div class="fav-mini-row">
          ${
            // İçerideki .map() o kombinin içindeki 4 minik parçayı yan yana çizer:
            fav.items
              .map(
                (piece) => `
              <div class="fav-mini-piece">
                <img src="${piece.image}" alt="${piece.name}" />
                <span>${piece.name}</span>
              </div>
            `
              )
              .join("")
          }
        </div>
      </div>
    `
    )
    .join("");
}

function deleteFavoriteOutfit(id) {
  favoriteOutfits = favoriteOutfits.filter((fav) => fav.id !== id);
  saveAndRenderFavorites();
}

// ==========================================
// 6. HAVA KODUNU TÜRKÇEYE ÇEVİRME
// ==========================================
function getWeatherInfo(code) {
  if (code === 0) return { icon: "☀️", text: "Açık ve güneşli" };
  if (code >= 1 && code <= 3) return { icon: "🌤️", text: "Parçalı bulutlu" };
  if (code >= 45 && code <= 48) return { icon: "🌫️", text: "Sisli ve puslu" };
  if (code >= 51 && code <= 67) return { icon: "🌧️", text: "Yağmurlu" };
  if (code >= 71 && code <= 77) return { icon: "❄️", text: "Kar yağışlı" };
  if (code >= 80 && code <= 82) return { icon: "🌦️", text: "Sağanak yağışlı" };
  if (code >= 95) return { icon: "⛈️", text: "Fırtınalı" };
  return { icon: "☁️", text: "Bulutlu" };
}

// ==========================================
// 7. GEMINI İLE SENİN DOLABINDAN KOMBİN SEÇME
// ==========================================
async function pickFromWardrobeWithAI(weather, occasion) {
  const compactWardrobe = wardrobe.map((item) => ({
    id: item.id,
    name: item.name,
    category: CATEGORY_LABELS[item.category]
  }));

  const prompt = `
    Sen samimi, modadan anlayan bir kız arkadaş ve stil danışmanısın.
    Kullanıcının KENDİ GARDIROBUNDAKİ kıyafetlerden, bugünkü hava durumuna ve plana en uygun kombini seçeceksin.

    Hava Durumu ve Plan:
    - Şehir: ${weather.city}
    - Gerçek Sıcaklık: ${weather.temp}°C (Hissedilen: ${weather.feelsLike}°C)
    - Hava Durumu: ${weather.condition}
    - Gidilecek Yer: ${occasion}
    ${previousSelectedIds.length > 0 ? `- Mümkünse şu ID'lerin birebir aynısını seçme, farklı bir kombin yap: ${previousSelectedIds.join(", ")}` : ""}

    Kullanıcının Gardırobu (SADECE buradaki ID'leri seçebilirsin):
    ${JSON.stringify(compactWardrobe)}

    Kurallar:
    1. Gardıropta varsa her kategoriden (Üst Giyim, Dış Giyim, Alt Giyim, Ayakkabı) uyumlu 1 parça seç (hava çok sıcaksa Dış Giyim seçmeyebilirsin).
    2. Kesinlikle listede olmayan bir kıyafet uydurma, sadece listedeki "id" değerlerini döndür.
    3. Cevabı SADECE şu JSON formatında ver:
    {
      "note": "Seçtiğin bu parçaların neden bugünkü havaya ve plana çok yakıştığını anlatan 2 cümlelik samimi not",
      "selectedIds": ["id1", "id2", "id3", "id4"]
    }
  `;

  const response = await fetch(GEMINI_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": GEMINI_API_KEY
    },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        responseMimeType: "application/json"
      }
    })
  });

  if (!response.ok) {
    throw new Error(`API Hatası: ${response.status}`);
  }

  const data = await response.json();
  const rawText = data.candidates[0].content.parts[0].text;
  const cleanJson = rawText.replace(/```json|```/g, "").trim();
  return JSON.parse(cleanJson);
}

// ==========================================
// 8. GÖRSEL KOMBİN KOLAJINI EKRANA BASMA
// ==========================================
function renderCollageCards(items) {
  currentDisplayedOutfit = items; // Kaydet butonuna basılırsa bu listeyi kaydedeceğiz
  outfitCollageEl.innerHTML = items
    .map(
      (item) => `
      <div class="collage-card">
        <img src="${item.image}" alt="${item.name}" />
        <div class="collage-badge">${CATEGORY_LABELS[item.category]}</div>
        <div class="collage-name">${item.name}</div>
      </div>
    `
    )
    .join("");
}

async function updateOutfitRecommendation() {
  if (!latestWeather) return;

  if (wardrobe.length === 0) {
    aiNoteEl.textContent =
      "Tatlım, gardırobun şu an boş! Yukarıdan kendi kıyafetlerinin fotoğrafını ekle (veya '🪄 Örnek Dolap'a tıkla), senin parçalarınla görsel kombin yapayım ✨";
    outfitCollageEl.innerHTML = "";
    outfitActionsEl.hidden = true;
    currentDisplayedOutfit = [];
    return;
  }

  outfitActionsEl.hidden = false;
  refreshBtn.disabled = true;
  saveOutfitBtn.disabled = true;
  aiNoteEl.textContent = "✨ Dolabındaki parçalara bakıp bugünkü havaya göre kombin hazırlıyorum...";

  try {
    const aiResult = await pickFromWardrobeWithAI(latestWeather, selectedOccasion);
    previousSelectedIds = aiResult.selectedIds || [];

    const chosenItems = previousSelectedIds
      .map((id) => wardrobe.find((item) => item.id === id))
      .filter(Boolean);

    if (chosenItems.length === 0) {
      throw new Error("Eşleşen kıyafet bulunamadı");
    }

    aiNoteEl.textContent = aiResult.note;
    renderCollageCards(chosenItems);
  } catch (error) {
    console.error("Kombin seçme hatası:", error);
    const fallbackItems = ["ust", "disGiyim", "alt", "ayakkabi"]
      .map((cat) => wardrobe.find((item) => item.category === cat))
      .filter(Boolean);

    aiNoteEl.textContent = `Hissedilen ${latestWeather.feelsLike}°C için dolabındaki bu parçaları bir araya getirdim tatlım!`;
    renderCollageCards(fallbackItems);
  } finally {
    refreshBtn.disabled = false;
    saveOutfitBtn.disabled = false;
  }
}

// ==========================================
// 9. İNTERNETTEN HAVA DURUMU ÇEKME
// ==========================================
async function fetchWeather(city) {
  try {
    locationNameEl.textContent = "📍 Aranıyor...";
    const geoRes = await fetch(
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=tr`
    );
    const geoData = await geoRes.json();

    if (!geoData.results || geoData.results.length === 0) {
      locationNameEl.textContent = "📍 Şehir bulunamadı";
      weatherDescEl.textContent = "Farklı bir şehir adı yazıp tekrar dener misin tatlım?";
      return;
    }

    const { latitude, longitude, name } = geoData.results[0];
    const weatherRes = await fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,apparent_temperature,weather_code&timezone=auto`
    );
    const weatherData = await weatherRes.json();
    const current = weatherData.current;

    const temp = Math.round(current.temperature_2m);
    const feelsLike = Math.round(current.apparent_temperature);
    const info = getWeatherInfo(current.weather_code);

    locationNameEl.textContent = `📍 ${name}`;
    tempEl.textContent = `${temp}°C`;
    weatherIconEl.textContent = info.icon;
    weatherDescEl.textContent = `${info.text} • Hissedilen ${feelsLike}°C`;

    localStorage.setItem("savedCity", name);

    latestWeather = {
      city: name,
      temp,
      feelsLike,
      condition: info.text
    };

    updateOutfitRecommendation();
  } catch (error) {
    weatherDescEl.textContent = "Bağlantıda küçük bir sorun oldu, internetini kontrol et.";
    console.error(error);
  }
}

// ==========================================
// 10. ÖRNEK DOLAP VE TEMİZLEME İŞLEMLERİ
// ==========================================
function createSampleCardImage(emoji, bgColor) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200">
    <rect width="100%" height="100%" fill="${bgColor}"/>
    <text x="50%" y="54%" font-size="84" text-anchor="middle" dominant-baseline="middle">${emoji}</text>
  </svg>`;
  return "data:image/svg+xml;utf8," + encodeURIComponent(svg);
}

loadSampleBtn.addEventListener("click", () => {
  // .some(): Dolapta zaten örnek ürünler varsa tekrar eklemesini engeller:
  const alreadyHasSamples = wardrobe.some((item) => item.id.startsWith("sample_"));
  if (alreadyHasSamples) {
    alert("Örnek dolap parçaları zaten gardırobunda ekli tatlım! ✨");
    return;
  }

  const samples = [
    { id: "sample_1", name: "Krem Triko Kazak", category: "ust", image: createSampleCardImage("🧶", "#fff0f5") },
    { id: "sample_2", name: "Beyaz Pamuklu Gömlek", category: "ust", image: createSampleCardImage("👚", "#fce4ec") },
    { id: "sample_3", name: "Bej Trençkot", category: "disGiyim", image: createSampleCardImage("🧥", "#f8bbd0") },
    { id: "sample_4", name: "Siyah Kaşe Kaban", category: "disGiyim", image: createSampleCardImage("🖤", "#f3e5f5") },
    { id: "sample_5", name: "Açık Mavi Mom Jean", category: "alt", image: createSampleCardImage("👖", "#e1f5fe") },
    { id: "sample_6", name: "Pileli Mini Etek", category: "alt", image: createSampleCardImage("👗", "#fff3e0") },
    { id: "sample_7", name: "Beyaz Sneaker", category: "ayakkabi", image: createSampleCardImage("👟", "#f1f8e9") },
    { id: "sample_8", name: "Siyah Deri Bot", category: "ayakkabi", image: createSampleCardImage("👢", "#ede7f6") }
  ];
  wardrobe = [...wardrobe, ...samples];
  saveAndRenderWardrobe();
  updateOutfitRecommendation();
});

clearWardrobeBtn.addEventListener("click", () => {
  if (wardrobe.length === 0) return;

  // confirm(): Kullanıcıdan onay alır; "Tamam" derse dolabı sıfırlar:
  if (confirm("Gardırobundaki tüm ürünleri silmek istediğine emin misin?")) {
    wardrobe = [];
    saveAndRenderWardrobe();
    updateOutfitRecommendation();
  }
});

// ==========================================
// 11. KULLANICI ETKİLEŞİMLERİ (EVENTS)
// ==========================================
itemPhotoInput.addEventListener("change", () => {
  if (itemPhotoInput.files.length > 0) {
    fileLabelText.textContent = `✅ ${itemPhotoInput.files[0].name}`;
  }
});

addItemForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const file = itemPhotoInput.files[0];
  const name = itemNameInput.value.trim();
  const category = itemCategorySelect.value;

  if (!file || !name) return;

  const compressedImage = await compressImage(file);
  const newItem = {
    id: "item_" + Date.now(),
    name,
    category,
    image: compressedImage
  };

  wardrobe.push(newItem);
  saveAndRenderWardrobe();
  updateOutfitRecommendation();

  addItemForm.reset();
  fileLabelText.textContent = "Fotoğraf Seç";
});

cityForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const city = cityInput.value.trim();
  if (city) {
    fetchWeather(city);
    cityInput.value = "";
  }
});

pillButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    pillButtons.forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    selectedOccasion = btn.dataset.occasion;
    updateOutfitRecommendation();
  });
});

refreshBtn.addEventListener("click", () => {
  updateOutfitRecommendation();
});

// "💖 Kombini Kaydet" butonuna tıklandığında:
saveOutfitBtn.addEventListener("click", () => {
  if (!latestWeather || currentDisplayedOutfit.length === 0) return;

  // Yeni favori kombin nesnesi oluştur (unshift ile en başa ekleriz):
  const newFavorite = {
    id: "fav_" + Date.now(),
    city: latestWeather.city,
    temp: latestWeather.temp,
    occasion: selectedOccasion,
    items: currentDisplayedOutfit.map(({ name, category, image }) => ({
      name,
      category,
      image
    }))
  };

  favoriteOutfits.unshift(newFavorite); // Dizinin (Array) en başına ekle
  saveAndRenderFavorites();
});

// ==========================================
// 12. BAŞLANGIÇ ÇALIŞTIRMASI
// ==========================================
saveAndRenderWardrobe();
saveAndRenderFavorites();
const savedCity = localStorage.getItem("savedCity") || "Eskişehir";
fetchWeather(savedCity);
