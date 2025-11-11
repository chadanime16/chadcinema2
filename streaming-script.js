class StreamingPage {
  constructor() {
    this.currentMovie = null
    this.moviesData = []
    this.currentSource = null
    this.currentUser = null
    this.apiUrl = "http://127.0.0.1:5000"
    this.init()
    // Setup login/signup modals and logic
    document.addEventListener("DOMContentLoaded", () => this.setupAuthModals())
    // Cleanup on page unload
    window.addEventListener("beforeunload", () => {
      this.stopWatchHistoryTimer()
    })
  }
  static PROFILE_IMAGES = [
    "https://i.ibb.co/Hf9zGtKc/kazehaya.png",
    "https://i.ibb.co/3y401jk3/sawako2.png",
    "https://i.ibb.co/N2FqbtZ5/sawako1.png",
    "https://i.ibb.co/B53M7p5D/mahiru.png",
    "https://i.ibb.co/xq7Fghbt/babu1.jpg",
    "https://i.ibb.co/35xK579S/berserk1.png",
    "https://i.ibb.co/FqdsYZqr/kirito1.png",
    "https://i.ibb.co/TDt0zXmY/rin2.png",
    "https://i.ibb.co/fVtJMX8j/rin1.png",
    "https://i.ibb.co/jkrpM6kk/anya2.jpg",
    "https://i.ibb.co/tp6pJt0S/anaya1.jpg",
    "https://i.ibb.co/p6qYzvbR/rinn.png",
    "https://i.ibb.co/N6XDHdTQ/yato.png",
    "https://i.ibb.co/YBP6Ccrs/love2.jpg",
    "https://i.ibb.co/QFw4T3Bb/lovechunibyo.jpg",
    "https://i.ibb.co/RTJWSB0c/kaze2.png",
    "https://i.ibb.co/hJDF4hhK/hanko-pfp.png",
  ];
  // Session Management
  async checkAuthStatus() {
    const token = localStorage.getItem("chadcinema_token")
    if (token) {
      try {
        const response = await fetch(`${this.apiUrl}/auth/verify`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        if (response.ok) {
          const user = await response.json()
          this.setCurrentUser(user)
        } else {
          console.error("Auth check failed:", error)
        }
      } catch (error) {
        console.error("Auth check failed:", error)
        
      }
    }
  }

  setCurrentUser(user) {
    this.currentUser = user
    document.getElementById("auth-section").style.display = "none"
    document.getElementById("user-section").style.display = "block"
    document.getElementById("username-display").textContent = user.username
    const userMenuIcon = document.getElementById("user-menu-icon")
    if (userMenuIcon && user.profile_image) {
      userMenuIcon.src = user.profile_image
      userMenuIcon.style.display = "inline-block"
    }
  }

  logout() {
    localStorage.removeItem("chadcinema_token")
    this.currentUser = null
    document.getElementById("auth-section").style.display = "block"
    document.getElementById("user-section").style.display = "none"
    this.showNotification("Logged out successfully", "success")
    const userMenuIcon = document.getElementById("user-menu-icon")
    if (userMenuIcon) {
      userMenuIcon.src = "default-profile.png"
      userMenuIcon.style.display = "inline-block"
    }
    window.location.href = "index.html"
  }
navigateToStreaming(movieId) {
    window.location.href = `streaming.html?id=${movieId}`
  }

  async playHeroMovie() {
    if (this.currentMovie) {
      this.navigateToStreaming(this.currentMovie.id)
    }
  }
  // Watch History Tracking
  startWatchHistoryTimer() {
    this.watchStartTime = Date.now()
    this.watchHistoryTimer = setTimeout(
      () => {
        this.addToWatchHistory()
      },
      5 * 60 * 1000,
    ) // 5 minutes
  }

  stopWatchHistoryTimer() {
    if (this.watchHistoryTimer) {
      clearTimeout(this.watchHistoryTimer)
      this.watchHistoryTimer = null
    }
  }

  async addToWatchHistory() {
    if (!this.currentMovie) return

    const token = localStorage.getItem("chadcinema_token")
    if (!token) return

    try {
      await fetch("http://127.0.0.1:5000/user/track-view", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          movieId: this.currentMovie.id,
          timestamp: Date.now(),
        }),
      })
      console.log("Added to watch history")
    } catch (error) {
      console.error("Failed to add to watch history:", error)
    }
  }

  // Watchlist Management
  async checkWatchlistStatus() {
    const token = localStorage.getItem("chadcinema_token")
    if (!token || !this.currentMovie) {
      // Hide both buttons if not logged in
      document.getElementById("add-to-watchlist-streaming").style.display = "none"
      document.getElementById("remove-from-watchlist-streaming").style.display = "none"
      return
    }

    try {
      const response = await fetch(`${this.apiUrl}/user/watchlist`, {
        headers: { Authorization: `Bearer ${token}` },
      })

      if (response.ok) {
        // Now backend returns array of IDs
        const watchlistIds = await response.json()
        console.log("Watchlist IDs response:", watchlistIds) // Debug log
        console.log("Current movie ID:", this.currentMovie.id) // Debug log
        // Check if current movie is in watchlist
        const isInWatchlist = watchlistIds.includes(this.currentMovie.id)
        console.log("Is in watchlist:", isInWatchlist) // Debug log
        this.updateWatchlistButton(isInWatchlist)
      } else {
        console.error("Failed to fetch watchlist:", response.status)
        // Show add button by default if we can't check status
        this.updateWatchlistButton(false)
      }
    } catch (error) {
      console.error("Failed to check watchlist status:", error)
      // Show add button by default if we can't check status
      this.updateWatchlistButton(false)
    }
  }

  updateWatchlistButton(isInWatchlist) {
    const addBtn = document.getElementById("add-to-watchlist-streaming")
    const removeBtn = document.getElementById("remove-from-watchlist-streaming")

    console.log("Updating button state. Is in watchlist:", isInWatchlist) // Debug log

    if (isInWatchlist) {
      addBtn.style.display = "none"
      removeBtn.style.display = "inline-flex"
    } else {
      addBtn.style.display = "inline-flex"
      removeBtn.style.display = "none"
    }
  }

  async toggleWatchlist(action) {
    const token = localStorage.getItem("chadcinema_token")
    if (!token) {
      this.showNotification("Please login to manage watchlist", "error")
      return
    }

    if (!this.currentMovie) return

    try {
      const endpoint = "/user/watchlist"
      let method = "POST"

      if (action === "remove") {
        method = "DELETE"
      }

      console.log(`${action} movie ${this.currentMovie.id} to/from watchlist`) // Debug log

      const response = await fetch(`${this.apiUrl}${endpoint}`, {
        method: method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ movieId: this.currentMovie.id }),
      })

      if (response.ok) {
        const result = await response.json()
        console.log("Watchlist update result:", result) // Debug log

        const message = action === "add" ? "Added to watchlist!" : "Removed from watchlist!"
        this.showNotification(message, "success")

        // Update button state immediately
        this.updateWatchlistButton(action === "add")

        // Also refresh the watchlist status to be sure
        setTimeout(() => {
          this.checkWatchlistStatus()
        }, 500)
      } else {
        const error = await response.json()
        console.error("Watchlist update failed:", error)
        this.showNotification("Failed to update watchlist", "error")
      }
    } catch (error) {
      console.error("Watchlist error:", error)
      this.showNotification("Failed to update watchlist", "error")
    }
  }

  async showWatchlist() {
    const token = localStorage.getItem("chadcinema_token")
    if (!token) {
      this.showNotification("Please login to view watchlist", "error")
      return
    }
    try {
      const response = await fetch(`${this.apiUrl}/user/watchlist`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (response.ok) {
        const watchlist = await response.json()
        if (watchlist.length === 0) {
          this.showNotification("Your watchlist is empty", "info")
          return
        }
        this.displayWatchlistModal(watchlist)
      } else {
        this.showNotification("Failed to load watchlist", "error")
      }
    } catch (error) {
      console.error("Failed to load watchlist:", error)
      this.showNotification("Failed to load watchlist", "error")
    }
  }

  displayWatchlistModal(watchlist) {
    // watchlist is now array of IDs, get movie objects from moviesData (from localStorage if needed)
    let moviesData = this.moviesData || [];
    if (!moviesData.length) {
      const cached = localStorage.getItem("chadcinema_moviesData");
      if (cached) moviesData = JSON.parse(cached);
    }
    const watchlistMovies = moviesData.filter((movie) => watchlist.includes(movie.id));
    const modal = document.createElement("div");
    modal.className = "modal show";
    modal.innerHTML = `
      <div class="modal-content">
        <div class="modal-header">
          <h2>Your Watchlist</h2>
          <button class="modal-close">&times;</button>
        </div>
        <div class="modal-body">
          <div class="content-row" style="flex-wrap: wrap; gap: 1rem;">
            ${watchlistMovies
              .map(
                (item) => `
                  <div class="content-card" style="flex: 0 0 200px; cursor: pointer;">
                    <img src="${item.image}" alt="${item.title}">
                    <div class="content-card-info">
                      <div class="content-card-title">${item.title}</div>
                      <div class="content-card-meta">${item.year} • ${item.genres ? item.genres.join(", ") : "Unknown"}</div>
                    </div>
                  </div>
                `
              )
              .join("")}
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
    modal.querySelector(".modal-close").addEventListener("click", () => {
      document.body.removeChild(modal);
    });
    // Add click handlers for content cards
    modal.querySelectorAll(".content-card").forEach((card, index) => {
      card.addEventListener("click", () => {
        window.location.href = `streaming.html?id=${watchlistMovies[index].id}`;
      });
    });
  }

  displayHistoryModal(history) {
    // Use the same modal structure as index.html's displayUserContent
    const modal = document.createElement("div")
    modal.className = "modal show"
    modal.innerHTML = `
      <div class="modal-content">
        <div class="modal-header">
          <h2>Watch History</h2>
          <button class="modal-close">&times;</button>
        </div>
        <div class="modal-body">
          <div class="content-row" style="flex-wrap: wrap; gap: 1rem;">
            ${history
              .map(
                (item) => `
                  <div class="content-card" style="flex: 0 0 200px; cursor: pointer;">
                    <img src="${item.image}" alt="${item.title}">
                    <div class="content-card-info">
                      <div class="content-card-title">${item.title}</div>
                      <div class="content-card-meta">${item.year} • ${item.genres}</div>
                    </div>
                  </div>
                `
              )
              .join("")}
          </div>
        </div>
      </div>
    `
    document.body.appendChild(modal)
    modal.querySelector(".modal-close").addEventListener("click", () => {
      document.body.removeChild(modal)
    })
    // Add click handlers for content cards
    modal.querySelectorAll(".content-card").forEach((card, index) => {
      card.addEventListener("click", () => {
        window.location.href = `streaming.html?id=${history[index].id}`
      })
    })
  }

  async showHistory() {
    const token = localStorage.getItem("chadcinema_token")
    if (!token) {
      this.showNotification("Please login to view watch history", "error")
      return
    }
    try {
      const response = await fetch(`${this.apiUrl}/user/history`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (response.ok) {
        const history = await response.json()
        if (history.length === 0) {
          this.showNotification("Your watch history is empty", "info")
          return
        }
        this.displayHistoryModal(history)
      } else {
        this.showNotification("Failed to load watch history", "error")
      }
    } catch (error) {
      console.error("Failed to load history:", error)
      this.showNotification("Failed to load watch history", "error")
    }
  }

  setupScrollButtons() {
  document.querySelectorAll(".scroll-button").forEach((button) => {
    button.addEventListener("click", () => {
      const direction = button.dataset.direction
      const container = button.closest(".movie-row-container")
      const contentRow = container.querySelector(".similar-movies-row") || container.querySelector(".content-row")
      const scrollAmount = 320 // Width of card + gap

      if (direction === "left") {
        contentRow.scrollBy({ left: -scrollAmount, behavior: "smooth" })
      } else {
        contentRow.scrollBy({ left: scrollAmount, behavior: "smooth" })
      }
    })
  })
}

// Update your loadSimilarMovies method to include scroll setup
loadSimilarMovies(currentMovie) {
  const similarMoviesContainer = document.getElementById("similar-movies")
  similarMoviesContainer.innerHTML = ""

  // Find movies with similar genres
  const similarMovies = this.moviesData
    .filter(
      (movie) => movie.id !== currentMovie.id && movie.genres.some((genre) => currentMovie.genres.includes(genre)),
    )
    .slice(0, 10)

  if (similarMovies.length === 0) {
    // If no similar movies, show random movies
    const randomMovies = this.moviesData
      .filter((movie) => movie.id !== currentMovie.id)
      .sort(() => 0.5 - Math.random())
      .slice(0, 10)

    randomMovies.forEach((movie) => {
      const card = this.createSimilarMovieCard(movie)
      similarMoviesContainer.appendChild(card)
    })
  } else {
    similarMovies.forEach((movie) => {
      const card = this.createSimilarMovieCard(movie)
      similarMoviesContainer.appendChild(card)
    })
  }

  // Setup scroll functionality after content is loaded
  this.setupScrollButtons()
}
  init() {
    this.setupEventListeners()
    this.checkAuthStatus()
    this.loadMovieData()
    this.setupMobileMenu()
    this.setupAuthModals()
    this.setupScrollButtons()
  }

  setupEventListeners() {
    // Mobile menu toggle
    document.getElementById("hamburger").addEventListener("click", () => this.toggleMobileMenu())
    document.getElementById("search-btn").addEventListener("click", () => this.toggleSearch())
    document.getElementById("search-close").addEventListener("click", () => this.toggleSearch())
    document.getElementById("search-input").addEventListener("input", (e) => this.handleSearch(e.target.value))
    // User menu
    document.getElementById("user-btn").addEventListener("click", () => this.toggleUserMenu())
    document.getElementById("logout-btn").addEventListener("click", () => this.logout())
 
    // Add watchlist button event listener
    const watchlistBtn = document.getElementById("watchlist-btn")
    if (watchlistBtn) {
      watchlistBtn.addEventListener("click", () => this.showWatchlist())
    }

    // Set copyright year
    document.getElementById("copyright-year").textContent = new Date().getFullYear()

    // Watchlist buttons
    document.getElementById("add-to-watchlist-streaming").addEventListener("click", () => this.toggleWatchlist("add"))
    document
      .getElementById("remove-from-watchlist-streaming")
      .addEventListener("click", () => this.toggleWatchlist("remove"))
  }

  setupMobileMenu() {
    const hamburger = document.getElementById("hamburger")
    const navMenu = document.getElementById("nav-menu")

    hamburger.addEventListener("click", () => {
      navMenu.classList.toggle("show")
    })
  }

  toggleMobileMenu() {
    const navMenu = document.getElementById("nav-menu")
    navMenu.classList.toggle("show")
  }

  toggleUserMenu() {
    document.getElementById("user-dropdown").classList.toggle("show")
  }

  async loadMovieData() {
    try {
      const movieFiles = [
        "json/bollywood.json",
        "json/hollywood.json",
        "json/gujarati.json",
        "json/south.json",
        "json/korean.json",
        "json/animated.json",
        "json/horror.json",
        "cartoon-data.json",
        "json/romance.json"
      ];
      const allData = await Promise.all(
        movieFiles.map(file => fetch(file).then(r => r.ok ? r.json() : []))
      );
      this.moviesData = allData.flatMap(data => Array.isArray(data) ? data : (data.movies || []));

      // Get movie ID from URL parameters
      const urlParams = new URLSearchParams(window.location.search)
      const movieId = urlParams.get("id")

      if (movieId) {
        this.loadMovie(movieId)
      } else {
        this.showError("No movie ID provided")
      }
    } catch (error) {
      console.error("Failed to load movie data:", error)
      this.showError("Failed to load movie data")
    }
  }

  loadMovie(movieId) {
    const movie = this.moviesData.find((m) => m.id === movieId)

    if (!movie) {
      this.showError("Movie not found")
      return
    }

    this.currentMovie = movie
    this.displayMovieInfo(movie)
    this.setupSourceButtons(movie)
    this.setupDownloadButtons(movie)
    this.loadSimilarMovies(movie)

    // Load first available source
    this.loadFirstSource(movie)

    // Check watchlist status and start watch timer
    this.checkWatchlistStatus()
    this.startWatchHistoryTimer()
  }

  displayMovieInfo(movie) {
    document.title = `${movie.title} (${movie.year}) | ChadCinema`
    document.getElementById("movie-title").textContent = `${movie.title} (${movie.year})`
    document.getElementById("movie-poster").src = movie.image
    document.getElementById("movie-poster").alt = movie.title
    document.getElementById("movie-year").textContent = movie.year
    document.getElementById("movie-duration").textContent = movie.duration || "N/A"
    document.getElementById("movie-rating").textContent = `⭐ ${movie.rating || "N/A"}`
    document.getElementById("movie-synopsis").textContent = movie.description || "No description available."
    document.getElementById("movie-cast-list").textContent = movie.cast ? movie.cast.join(", ") : "N/A"
    document.getElementById("movie-director-name").textContent = movie.director || "N/A"

    // Display genres
    const genresContainer = document.getElementById("movie-genres")
    genresContainer.innerHTML = ""
    if (movie.genres && movie.genres.length > 0) {
      movie.genres.forEach((genre) => {
        const genreTag = document.createElement("span")
        genreTag.className = "genre-tag"
        genreTag.textContent = genre
        genresContainer.appendChild(genreTag)
      })
    }
  }

  setupSourceButtons(movie) {
    const sourceButtonsContainer = document.getElementById("source-buttons")
    sourceButtonsContainer.innerHTML = ""

    if (movie.urls) {
      Object.entries(movie.urls).forEach(([sourceName, sourceUrl]) => {
        const button = document.createElement("button")
        button.className = "source-btn"
        button.textContent = sourceName.toUpperCase()
        button.addEventListener("click", () => this.loadSource(sourceUrl, button))
        sourceButtonsContainer.appendChild(button)
      })
    }
  }

  setupDownloadButtons(movie) {
    const downloadButtonsContainer = document.getElementById("download-buttons")
    downloadButtonsContainer.innerHTML = ""

    if (movie.download_links) {
      Object.entries(movie.download_links).forEach(([linkName, linkUrl]) => {
        const button = document.createElement("a")
        button.className = "download-btn"
        button.textContent = linkName.replace("_", " ").toUpperCase()
        button.href = linkUrl
        button.target = "_blank"
        button.rel = "noopener noreferrer"
        downloadButtonsContainer.appendChild(button)
      })
    }
  }

  loadFirstSource(movie) {
    if (movie.urls) {
      const firstSource = Object.values(movie.urls)[0]
      const firstButton = document.querySelector(".source-btn")
      if (firstSource && firstButton) {
        this.loadSource(firstSource, firstButton)
      }
    }
  }

  loadSource(sourceUrl, buttonElement) {
    const videoPlayer = document.getElementById("video-player")
    const loadingOverlay = document.getElementById("loading-overlay")

    // Show loading
    loadingOverlay.classList.remove("hidden")

    // Update active button
    document.querySelectorAll(".source-btn").forEach((btn) => btn.classList.remove("active"))
    buttonElement.classList.add("active")

    // Load new source
    videoPlayer.src = sourceUrl
    this.currentSource = sourceUrl

    // Hide loading after a delay
    setTimeout(() => {
      loadingOverlay.classList.add("hidden")
    }, 2000)

    // Track source change
    this.trackSourceChange(buttonElement.textContent, sourceUrl)
  }

  loadSimilarMovies(currentMovie) {
    const similarMoviesContainer = document.getElementById("similar-movies")
    similarMoviesContainer.innerHTML = ""

    // Find movies with similar genres
    const similarMovies = this.moviesData
      .filter(
        (movie) => movie.id !== currentMovie.id && movie.genres.some((genre) => currentMovie.genres.includes(genre)),
      )
      .slice(0, 10)

    if (similarMovies.length === 0) {
      // If no similar movies, show random movies
      const randomMovies = this.moviesData
        .filter((movie) => movie.id !== currentMovie.id)
        .sort(() => 0.5 - Math.random())
        .slice(0, 10)

      randomMovies.forEach((movie) => {
        const card = this.createSimilarMovieCard(movie)
        similarMoviesContainer.appendChild(card)
      })
    } else {
      similarMovies.forEach((movie) => {
        const card = this.createSimilarMovieCard(movie)
        similarMoviesContainer.appendChild(card)
      })
    }
  }

   createContentCard(item) {
    const card = document.createElement("div")
    card.className = "content-card"
    card.addEventListener("click", () => this.navigateToStreaming(item.id))

    const progressBar = item.progress ? `<div class="progress-bar" style="width: ${item.progress}%"></div>` : ""

    card.innerHTML = `
      <img src="${item.image}" alt="${item.title}" loading="lazy">
      <div class="content-card-info">
          <div class="content-card-title">${item.title}</div>
          <div class="content-card-meta">${item.genres ? item.genres.join(", ") : "Unknown"}</div>
      </div>
      ${progressBar}
    `

    return card
  }
  
 async handleSearch(query) {
    if (query.length < 2) {
      document.getElementById("search-results").innerHTML = ""
      return
    }

    const results = this.moviesData
      .filter(
        (movie) =>
          movie.title.toLowerCase().includes(query.toLowerCase()) ||
          movie.genres.some((genre) => genre.toLowerCase().includes(query.toLowerCase())),
      )
      .slice(0, 20)

    this.displaySearchResults(results)
  }

  displaySearchResults(results) {
    const container = document.getElementById("search-results")
    container.innerHTML = ""

    results.forEach((item) => {
      const card = this.createContentCard(item)
      container.appendChild(card)
    })
  }
   toggleSearch() {
    const overlay = document.getElementById("search-overlay")
    overlay.classList.toggle("show")
    if (overlay.classList.contains("show")) {
      document.getElementById("search-input").focus()
      document.body.classList.add("search-open") // Add this line
    } else {
      document.body.classList.remove("search-open") // Add this line
    }
  }

  closeSearch() {
    document.getElementById("search-overlay").classList.remove("show")
  }
  createSimilarMovieCard(movie) {
    const card = document.createElement("div")
    card.className = "similar-movie-card"
    card.addEventListener("click", () => this.navigateToMovie(movie.id))

    card.innerHTML = `
      <img src="${movie.image}" alt="${movie.title}" loading="lazy">
      <div class="similar-movie-info">
        <div class="similar-movie-title">${movie.title}</div>
        <div class="similar-movie-meta">${movie.year} • ${movie.genres ? movie.genres.slice(0, 2).join(", ") : "N/A"}</div>
      </div>
    `

    return card
  }

  navigateToMovie(movieId) {
    window.location.href = `streaming.html?id=${movieId}`
  }

  trackSourceChange(sourceName, sourceUrl) {
    // Track analytics or user preferences
    console.log(`Source changed to: ${sourceName} - ${sourceUrl}`)

    // You can implement analytics tracking here
    // Example: gtag('event', 'source_change', { source_name: sourceName })
  }

  showError(message) {
    const mainContent = document.querySelector(".main-content")
    mainContent.innerHTML = `
      <div style="display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 60vh; text-align: center; padding: 2rem;">
        <h1 style="color: var(--primary-color); margin-bottom: 1rem;">Error</h1>
        <p style="color: var(--text-secondary); margin-bottom: 2rem;">${message}</p>
        <a href="index.html" style="background: var(--primary-color); color: white; padding: 0.75rem 1.5rem; border-radius: 0.5rem; text-decoration: none; font-weight: 600;">Go Back Home</a>
      </div>
    `
  }

  showNotification(message, type = "info") {
    const notification = document.createElement("div")
    notification.className = `notification notification-${type}`
    notification.textContent = message
    notification.style.cssText = `
      position: fixed;
      top: 100px;
      right: 20px;
      background: ${type === "success" ? "#10b981" : type === "error" ? "#ef4444" : "#3b82f6"};
      color: white;
      padding: 1rem 1.5rem;
      border-radius: 0.5rem;
      z-index: 4000;
      animation: slideIn 0.3s ease-out;
    `

    document.body.appendChild(notification)

    setTimeout(() => {
      notification.style.animation = "slideOut 0.3s ease-out"
      setTimeout(() => {
        if (notification.parentNode) {
          document.body.removeChild(notification)
        }
      }, 300)
    }, 3000)
  }

  setupAuthModals() {
    // Modal open/close logic
    document.getElementById("login-btn").addEventListener("click", () => this.showModal("login-modal"))
    document.getElementById("signup-btn").addEventListener("click", () => this.showModal("signup-modal"))
    document.getElementById("logout-btn").addEventListener("click", () => this.logout())
    document.getElementById("login-form").addEventListener("submit", (e) => this.handleLogin(e))
    document.getElementById("signup-form").addEventListener("submit", (e) => this.handleSignup(e))
    this.renderProfileImageCatalogue()
    // Modal close logic
    document.querySelectorAll(".modal-close").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        const modal = e.target.closest(".modal")
        this.closeModal(modal)
      })
    })
    document.querySelectorAll(".modal").forEach((modal) => {
      modal.addEventListener("click", (e) => {
        if (e.target === modal) {
          this.closeModal(modal)
        }
      })
    })
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        this.closeAllModals()
      }
    })
  }

  showModal(modalId) {
    const modal = document.getElementById(modalId)
    if (modal) modal.classList.add("show")
  }
  closeModal(modal) {
    if (modal) modal.classList.remove("show")
  }
  closeAllModals() {
    document.querySelectorAll(".modal").forEach((modal) => modal.classList.remove("show"))
  }
  // Profile image catalogue logic
  renderProfileImageCatalogue() {
    const container = document.getElementById("profile-image-catalogue")
    if (!container) return
    container.innerHTML = ""
    StreamingPage.PROFILE_IMAGES.forEach((url, idx) => {
      const img = document.createElement("img")
      img.src = url
      img.alt = `Profile ${idx + 1}`
      img.classList.add("profile-image-option")
      img.addEventListener("click", () => {
        document.querySelectorAll(".profile-image-catalogue img").forEach(i => i.classList.remove("selected"))
        img.classList.add("selected")
        document.getElementById("signup-profile-image").value = url
      })
      container.appendChild(img)
    })
    // Select the first image by default
    const firstImg = container.querySelector("img")
    if (firstImg) {
      firstImg.classList.add("selected")
      document.getElementById("signup-profile-image").value = StreamingPage.PROFILE_IMAGES[0]
    }
  }
  // Signup logic
  async handleSignup(e) {
    e.preventDefault()
    e.stopPropagation() // Prevent any form submission behavior

    const email = document.getElementById("signup-email").value
    const username = document.getElementById("signup-username").value
    const pin = document.getElementById("signup-pin").value
    const profile_image = document.getElementById("signup-profile-image").value

    try {
      const response = await fetch(`${this.apiUrl}/auth/signup`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, username, pin, profile_image }),
      })

      if (response.ok) {
        this.showNotification(`Account created! Please login.`, "success")
        this.closeModal(document.getElementById("signup-modal"))
      } else {
        const error = await response.json()
        this.showNotification(error.error || "Signup failed", "error")
      }
    } catch (error) {
      console.error("Signup error:", error)
      this.showNotification("Signup failed. Please try again.", "error")
    }

    return false // Prevent any default form behavior
  }
  displayGeneratedPassphrase(passphrase) {
    document.getElementById("signup-form").style.display = "none"
    document.getElementById("passphrase-result").style.display = "block"
    document.getElementById("generated-passphrase").textContent = passphrase
    this.generatedPassphrase = passphrase
    document.getElementById("passphrase-saved-checkbox").checked = false
    document.getElementById("close-passphrase-modal").disabled = true
    const modal = document.getElementById("signup-modal")
    modal.setAttribute("data-prevent-close", "true")
    this.showModal("signup-modal")
  }
  downloadPassphrase() {
    if (!this.generatedPassphrase) return
    const content = `ChadCinema Account Passphrase\n\n⚠️  IMPORTANT: Keep this passphrase safe and secure!\n\nYour 12-word passphrase:\n${this.generatedPassphrase}\n\nInstructions:\n- Use this passphrase to login to your ChadCinema account\n- Do not share this with anyone\n- Store this file in a secure location\n- You can upload this file during login for convenience\n\nGenerated on: ${new Date().toLocaleString()}\nAccount: ${document.getElementById("signup-username").value}\nEmail: ${document.getElementById("signup-email").value}`
    const blob = new Blob([content], { type: "text/plain" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = "chad-pass.txt"
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
    this.showNotification("Passphrase downloaded as chad-pass.txt", "success")
  }
  copyPassphrase() {
    if (!this.generatedPassphrase) return
    navigator.clipboard
      .writeText(this.generatedPassphrase)
      .then(() => {
        this.showNotification("Passphrase copied to clipboard!", "success")
      })
      .catch(() => {
        const textArea = document.createElement("textarea")
        textArea.value = this.generatedPassphrase
        document.body.appendChild(textArea)
        textArea.select()
        document.execCommand("copy")
        document.body.removeChild(textArea)
        this.showNotification("Passphrase copied to clipboard!", "success")
      })
  }
  toggleCloseButton(e) {
    const closeButton = document.getElementById("close-passphrase-modal")
    closeButton.disabled = !e.target.checked
  }
  closePassphraseModal() {
    localStorage.removeItem("chadcinema_passphrase_pending")
    localStorage.removeItem("chadcinema_passphrase_value")
    const modal = document.getElementById("signup-modal")
    modal.removeAttribute("data-prevent-close")
    this.closeModal(modal)
    // After closing, reload to stay on the same streaming page
    window.location.reload()
  }
  handleSignupModalClose(e) {
    const modal = document.getElementById("signup-modal")
    if (modal.getAttribute("data-prevent-close") === "true") {
      e.preventDefault()
      e.stopPropagation()
      this.showNotification("Please save your passphrase before closing!", "error")
      return false
    }
    this.closeModal(modal)
  }
  triggerFileUpload() {
    document.getElementById("passphrase-file").click()
  }
  handleFileUpload(e) {
    const file = e.target.files[0]
    const fileNameDisplay = document.getElementById("file-name-display")
    if (!file) {
      fileNameDisplay.textContent = ""
      fileNameDisplay.classList.remove("file-selected")
      return
    }
    if (file.type !== "text/plain" && !file.name.endsWith(".txt")) {
      this.showNotification("Please select a .txt file", "error")
      e.target.value = ""
      return
    }
    const reader = new FileReader()
    reader.onload = (event) => {
      const content = event.target.result
      const passphrase = this.extractPassphraseFromFile(content)
      if (passphrase) {
        document.getElementById("login-passphrase").value = passphrase
        fileNameDisplay.textContent = `✓ ${file.name}`
        fileNameDisplay.classList.add("file-selected")
        this.showNotification("Passphrase loaded from file!", "success")
      } else {
        this.showNotification("Could not find valid passphrase in file", "error")
        fileNameDisplay.textContent = ""
        fileNameDisplay.classList.remove("file-selected")
      }
    }
    reader.onerror = () => {
      this.showNotification("Error reading file", "error")
      fileNameDisplay.textContent = ""
      fileNameDisplay.classList.remove("file-selected")
    }
    reader.readAsText(file)
  }
  extractPassphraseFromFile(content) {
    const lines = content.split("\n")
    for (let line of lines) {
      line = line.trim()
      if (!line || line.startsWith("ChadCinema") || line.startsWith("⚠️") || line.startsWith("Your 12-word") || line.startsWith("Instructions:") || line.startsWith("-") || line.startsWith("Generated on:") || line.startsWith("Account:") || line.startsWith("Email:") || line.includes("IMPORTANT") || line.includes("passphrase:")) {
        continue
      }
      const words = line.split(/\s+/).filter((word) => word.length > 0)
      if (words.length === 12) {
        return line
      }
    }
    return null
  }
  // Login logic
  async handleLogin(e) {
    e.preventDefault()
    const email = document.getElementById("login-email").value.trim()
    const pin = document.getElementById("login-pin").value.trim()

    try {
      const response = await fetch(`${this.apiUrl}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, pin }),
      })

      if (response.ok) {
        const { user, token } = await response.json()
        localStorage.setItem("chadcinema_token", token)
        this.setCurrentUser(user)
        this.closeModal(document.getElementById("login-modal"))
        this.showNotification("Login successful!", "success")
      } else {
        const error = await response.json()
        this.showNotification(error.message || "Login failed", "error")
      }
    } catch (error) {
      console.error("Login error:", error)
      this.showNotification("Login failed. Please try again.", "error")
    }
  }
}

// Add notification animations
const style = document.createElement("style")
style.textContent = `
  @keyframes slideIn {
    from { transform: translateX(100%); opacity: 0; }
    to { transform: translateX(0); opacity: 1; }
  }
  @keyframes slideOut {
    from { transform: translateX(0); opacity: 1; }
    to { transform: translateX(100%); opacity: 0; }
  }
  
  .nav-menu.show {
    display: flex;
    position: absolute;
    top: 100%;
    left: 0;
    right: 0;
    background: var(--surface-color);
    flex-direction: column;
    padding: 1rem 2rem;
    border-top: 1px solid var(--border-color);
  }
  
  @media (max-width: 768px) {
    .nav-menu {
      display: none;
    }
  }
`
document.head.appendChild(style)

// Initialize the streaming page
document.addEventListener("DOMContentLoaded", () => {
  new StreamingPage()
})
