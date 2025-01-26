document.getElementById("checkWeather").addEventListener("click", function () {
    const location = document.getElementById("location").value.trim();
    const apiKey = "a7f2c4de49c24511a35173503252501";
  
    if (!location) {
      displayError("Please enter a location!");
      return;
    }
  
    const url = `http://api.weatherapi.com/v1/current.json?key=${apiKey}&q=${location}&aqi=yes`;
  
    fetch(url)
      .then(response => response.json())
      .then(data => {
        if (data.error) {
          displayError("Location not found! Please enter a valid location.");
        } else {
          displayWeather(data);
        }
      })
      .catch(() => displayError("Failed to fetch weather data. Please try again later."));
  });
  
  function displayWeather(data) {
    document.getElementById("errorMessage").classList.add("hidden");
    const result = document.getElementById("result");
    result.classList.remove("hidden");
  
    document.getElementById("locationName").textContent = data.location.name + ", " + data.location.country;
    document.getElementById("condition").textContent = data.current.condition.text;
    document.getElementById("temperature").textContent = data.current.temp_c;
    document.getElementById("humidity").textContent = data.current.humidity;
    document.getElementById("wind").textContent = data.current.wind_kph;
    document.getElementById("airQuality").textContent = data.current.air_quality.pm2_5.toFixed(2) + " PM2.5";
  }
  
  function displayError(message) {
    const error = document.getElementById("errorMessage");
    error.textContent = message;
    error.classList.remove("hidden");
  
    document.getElementById("result").classList.add("hidden");
  }
  
  function toggleTheme() {
    const body = document.body;
    const themeIcon = document.getElementById("themeIcon");
    const container = document.querySelector(".container");
    const inputs = document.querySelectorAll("input, button");
  
    body.classList.toggle("dark-mode");
    container.classList.toggle("dark-mode");
  
    inputs.forEach(input => {
      input.classList.toggle("dark-mode");
    });
  
    if (body.classList.contains("dark-mode")) {
      themeIcon.textContent = "☀️"; // Sun icon for dark mode
    } else {
      themeIcon.textContent = "🌙"; // Moon icon for light mode
    }
  }