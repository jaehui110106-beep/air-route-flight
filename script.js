const departureInput = document.getElementById("departure");
const destinationInput = document.getElementById("destination");
const result = document.getElementById("result");

const weatherLocation = document.getElementById("weatherLocation");
const weatherInfo = document.getElementById("weatherInfo");
const weatherDetails = document.getElementById("weatherDetails");
const weatherForecast = document.getElementById("weatherForecast");
const airQualityInfo = document.getElementById("airQualityInfo");
const locationText = document.getElementById("location");
const travelGuide = document.getElementById("travelGuide");
const map = document.getElementById("map");

let currentLatitude = null;
let currentLongitude = null;

function weatherName(code) {
  if (code === 0) return "맑음 ☀️";
  if ([1, 2].includes(code)) return "구름 조금 🌤️";
  if (code === 3) return "흐림 ☁️";
  if ([45, 48].includes(code)) return "안개 🌫️";
  if ([51, 53, 55, 56, 57].includes(code)) return "이슬비 🌦️";
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return "비 🌧️";
  if ([71, 73, 75, 77, 85, 86].includes(code)) return "눈 ❄️";
  if ([95, 96, 99].includes(code)) return "뇌우 ⛈️";
  return "날씨 정보";
}

function airLevel(aqi) {
  if (aqi === null || aqi === undefined) {
    return { name: "정보 없음", className: "" };
  }

  if (aqi <= 20) return { name: "좋음", className: "good" };
  if (aqi <= 40) return { name: "보통", className: "fair" };
  if (aqi <= 60) return { name: "다소 나쁨", className: "moderate" };
  if (aqi <= 80) return { name: "나쁨", className: "poor" };
  return { name: "매우 나쁨", className: "poor" };
}

function showMap(lat, lon) {
  const delta = 0.025;

  const bbox = [
    lon - delta,
    lat - delta,
    lon + delta,
    lat + delta
  ].join(",");

  map.innerHTML = `
    <iframe
      title="여행지 지도"
      src="https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat},${lon}">
    </iframe>
  `;
}

async function searchCity(city) {
  const url =
    "https://geocoding-api.open-meteo.com/v1/search?name=" +
    encodeURIComponent(city) +
    "&count=5&language=ko&format=json";

  const response = await fetch(url);

  if (!response.ok) {
    throw new Error("여행지 검색에 실패했습니다.");
  }

  const data = await response.json();

  if (!data.results || data.results.length === 0) {
    throw new Error("해당 여행지를 찾을 수 없습니다.");
  }

  // 입력한 장소와 가장 잘 맞는 첫 번째 검색 결과 사용
  return data.results[0];
}

async function getWeather(lat, lon, placeName) {
  weatherLocation.textContent = placeName + " 날씨를 불러오는 중...";
  weatherInfo.textContent = "날씨 정보를 불러오는 중...";
  weatherDetails.innerHTML = "";
  weatherForecast.textContent = "예보를 불러오는 중...";
  airQualityInfo.textContent = "미세먼지 정보를 불러오는 중...";
  travelGuide.textContent = "여행 안내를 만드는 중...";

  const weatherUrl = new URL("https://api.open-meteo.com/v1/forecast");

  weatherUrl.search = new URLSearchParams({
    latitude: lat,
    longitude: lon,
    current: [
      "temperature_2m",
      "relative_humidity_2m",
      "apparent_temperature",
      "precipitation",
      "weather_code",
      "wind_speed_10m",
      "wind_direction_10m"
    ].join(","),
    daily: [
      "weather_code",
      "temperature_2m_max",
      "temperature_2m_min",
      "precipitation_probability_max"
    ].join(","),
    timezone: "auto",
    forecast_days: "7"
  });

  const airUrl = new URL(
    "https://air-quality-api.open-meteo.com/v1/air-quality"
  );

  airUrl.search = new URLSearchParams({
    latitude: lat,
    longitude: lon,
    current: "pm10,pm2_5,european_aqi",
    timezone: "auto"
  });

  const [weatherResponse, airResponse] = await Promise.all([
    fetch(weatherUrl),
    fetch(airUrl)
  ]);

  if (!weatherResponse.ok) {
    throw new Error("날씨 데이터를 가져오지 못했습니다.");
  }

  if (!airResponse.ok) {
    throw new Error("미세먼지 데이터를 가져오지 못했습니다.");
  }

  const weatherData = await weatherResponse.json();
  const airData = await airResponse.json();

  const current = weatherData.current;
  const daily = weatherData.daily;
  const air = airData.current;

  // 현재 날씨
  weatherLocation.textContent = "📍 " + placeName;

  weatherInfo.innerHTML = `
    <div class="weather-main">
      ${weatherName(current.weather_code)}
    </div>
    <div class="weather-main">
      ${current.temperature_2m}°C
    </div>
  `;

  weatherDetails.innerHTML = `
    <div class="detail-grid">
      <div class="info-card">
        <strong>체감 온도</strong>
        ${current.apparent_temperature}°C
      </div>
      <div class="info-card">
        <strong>습도</strong>
        ${current.relative_humidity_2m}%
      </div>
      <div class="info-card">
        <strong>풍속</strong>
        ${current.wind_speed_10m} km/h
      </div>
      <div class="info-card">
        <strong>강수량</strong>
        ${current.precipitation} mm
      </div>
    </div>
  `;

  // 7일 날씨 예보
  weatherForecast.innerHTML = `
    <div class="forecast-grid">
      ${daily.time.map((date, index) => `
        <div class="forecast-card">
          <strong>${date.slice(5)}</strong>
          <p>${weatherName(daily.weather_code[index])}</p>
          <p>
            최고 ${daily.temperature_2m_max[index]}°C
          </p>
          <p>
            최저 ${daily.temperature_2m_min[index]}°C
          </p>
          <p>
            강수확률 ${daily.precipitation_probability_max[index] ?? "정보 없음"}%
          </p>
        </div>
      `).join("")}
    </div>
  `;

  // 미세먼지와 초미세먼지
  const pm10 = air.pm10;
  const pm25 = air.pm2_5;
  const aqi = air.european_aqi;
  const level = airLevel(aqi);

  airQualityInfo.innerHTML = `
    <div class="air-card">
      <strong>대기질 종합 등급 (유럽 AQI)</strong>
      <div class="air-status ${level.className}">
        ${level.name}
      </div>
      <p>AQI: ${aqi ?? "정보 없음"}</p>
    </div>

    <div class="detail-grid">
      <div class="air-card">
        <strong>미세먼지 PM10</strong>
        ${pm10 ?? "정보 없음"} μg/m³
      </div>
      <div class="air-card">
        <strong>초미세먼지 PM2.5</strong>
        ${pm25 ?? "정보 없음"} μg/m³
      </div>
    </div>
  `;

  // 여행 가이드
  let guide = [];

  if (current.weather_code === 0 ||
      current.weather_code === 1 ||
      current.weather_code === 2) {
    guide.push("☀️ 날씨가 비교적 맑아요. 야외 관광을 계획해 보세요.");
  }

  if ([3, 45, 48].includes(current.weather_code)) {
    guide.push("☁️ 흐리거나 안개가 있을 수 있어요. 이동할 때 주변을 잘 살펴보세요.");
  }

  if ([51, 53, 55, 61, 63, 65, 80, 81, 82].includes(current.weather_code)) {
    guide.push("🌧️ 비가 예상돼요. 우산이나 우비를 준비하세요.");
  }

  if ([71, 73, 75, 77, 85, 86].includes(current.weather_code)) {
    guide.push("❄️ 눈이 예상돼요. 미끄러운 길을 조심하세요.");
  }

  if (pm10 !== null && pm10 !== undefined) {
    guide.push(
      "🌫️ 미세먼지 PM10 예측값은 " + pm10 + " μg/m³입니다."
    );
  }

  if (pm25 !== null && pm25 !== undefined) {
    guide.push(
      "🫧 초미세먼지 PM2.5 예측값은 " + pm25 + " μg/m³입니다."
    );
  }

  if (level.name === "나쁨" || level.name === "매우 나쁨") {
    guide.push("😷 대기질이 좋지 않을 수 있으니 야외 활동을 줄이고 공식 대기질 안내도 확인하세요.");
  } else if (level.name === "좋음") {
    guide.push("🌿 대기질 예측이 좋음 수준이에요.");
  } else if (level.name === "보통") {
    guide.push("🍃 대기질 예측이 보통 수준이에요.");
  }

  guide.push("※ 날씨와 대기질은 예측 자료이므로 실제 현장 상황과 다를 수 있어요.");

  travelGuide.textContent = guide.join("\n");

  // 지도 표시
  showMap(lat, lon);
}

// 여행 정보 검색 버튼
document.getElementById("startBtn").addEventListener("click", async () => {
  const departure = departureInput.value.trim();
  const destination = destinationInput.value.trim();

  if (!departure || !destination) {
    result.textContent = "출발지와 목적지를 모두 입력해 주세요.";
    return;
  }

  try {
    result.textContent = "여행지 정보를 검색하고 있어요...";

    const place = await searchCity(destination);

    currentLatitude = place.latitude;
    currentLongitude = place.longitude;

    result.textContent =
      departure + " → " + destination + " 여행 정보를 불러왔어요!";

    await getWeather(
      currentLatitude,
      currentLongitude,
      place.name
    );

  } catch (error) {
    result.textContent = error.message;
    weatherInfo.textContent = "정보를 불러오지 못했습니다.";
    airQualityInfo.textContent = "미세먼지 정보를 불러오지 못했습니다.";
  }
});

// 현재 위치 버튼
document.getElementById("gpsBtn").addEventListener("click", () => {
  if (!navigator.geolocation) {
    locationText.textContent = "이 브라우저는 위치 확인을 지원하지 않아요.";
    return;
  }

  locationText.textContent = "현재 위치를 확인하고 있어요...";

  navigator.geolocation.getCurrentPosition(
    async (position) => {
      try {
        const lat = position.coords.latitude;
        const lon = position.coords.longitude;

        currentLatitude = lat;
        currentLongitude = lon;

        locationText.textContent =
          "위도: " + lat.toFixed(4) +
          ", 경도: " + lon.toFixed(4);

        await getWeather(lat, lon, "현재 위치");

      } catch (error) {
        locationText.textContent = error.message;
      }
    },
    () => {
      locationText.textContent =
        "위치 권한을 허용하고 다시 눌러 주세요.";
    }
  );
});