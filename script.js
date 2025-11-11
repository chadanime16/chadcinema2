class ChadCinema {
  constructor() {
    this.apiUrl = "https://chadcinema.pythonanywhere.com" // For local development
    // or for production:
    // this.apiUrl = "https://your-flask-server.com"
    this.currentUser = null
    this.currentMovie = null
    this.weeklyRecommendations = {}
    this.moviesData = []
    this.heroAutoplayInterval = null;
    this.currentHeroIndex = 0;
    this.heroMovies = [];
    this.init()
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
  initializeSession() {
    // Check for existing session on page load
    this.checkAuthStatus()

    // Listen for storage changes (for cross-tab session sync)
    window.addEventListener("storage", (e) => {
      if (e.key === "chadcinema_token") {
        if (e.newValue) {
          this.checkAuthStatus()
        } else {
          this.handleLogout()
        }
      }
    })
  }

  updateNavbarForAllPages() {
    // Update navbar across all pages when user logs in/out
    const authSection = document.getElementById("auth-section")
    const userSection = document.getElementById("user-section")
    const usernameDisplay = document.getElementById("username-display")
    const userMenuIcon = document.getElementById("user-menu-icon")
    if (this.currentUser && authSection && userSection && usernameDisplay) {
      authSection.style.display = "none"
      userSection.style.display = "block"
      usernameDisplay.textContent = this.currentUser.username
      if (userMenuIcon && this.currentUser.profile_image) {
        userMenuIcon.src = this.currentUser.profile_image
        userMenuIcon.style.display = "inline-block"
      }
    } else if (authSection && userSection) {
      authSection.style.display = "block"
      userSection.style.display = "none"
      if (userMenuIcon) {
        userMenuIcon.src = "default-profile.png" // fallback image if needed
        userMenuIcon.style.display = "inline-block"
      }
    }
  }

  handleLogout() {
    this.currentUser = null
    this.updateNavbarForAllPages()
    // Hide user-specific sections if they exist
    const continueWatching = document.getElementById("continue-watching")
    const recommendationsSection = document.getElementById("recommendations-section")
    if (continueWatching) continueWatching.style.display = "none"
    if (recommendationsSection) recommendationsSection.style.display = "none"
    localStorage.removeItem('anya_dismissed') // Add this line
  }

  init() {
    this.setupEventListeners()
    this.initializeSession() // Add this line
    this.loadInitialContent()
    this.setupScrollEffects()
    this.renderProfileImageCatalogue() // Render the catalogue on init
    this.showAnyaWelcome()
  }

  setupEventListeners() {
    // Navigation
    document.getElementById("search-btn").addEventListener("click", () => this.toggleSearch())
    document.getElementById("search-close").addEventListener("click", () => this.toggleSearch())
    document.getElementById("search-input").addEventListener("input", (e) => this.handleSearch(e.target.value))
    document.getElementById("user-btn").addEventListener("click", () => this.toggleUserMenu())
    document.getElementById("hamburger").addEventListener("click", () => this.toggleMobileMenu())
// Anya welcome close button
document.getElementById('anya-close').addEventListener('click', () => this.hideAnyaWelcome())
    // Auth
    document.getElementById("login-btn").addEventListener("click", () => this.showModal("login-modal"))
    document.getElementById("signup-btn").addEventListener("click", () => this.showModal("signup-modal"))
    document.getElementById("logout-btn").addEventListener("click", () => this.logout())
    document.getElementById("login-form").addEventListener("submit", (e) => this.handleLogin(e))
    document.getElementById("signup-form").addEventListener("submit", (e) => this.handleSignup(e))

    // Weekly recommendations
    document.querySelectorAll(".day-btn").forEach((btn) => {
      btn.addEventListener("click", (e) => this.loadWeeklyRecommendations(e.target.dataset.day))
    })

   

    // Watchlist and history
    document.getElementById("watchlist-btn").addEventListener("click", () => this.showWatchlist())
    document.getElementById("add-to-watchlist").addEventListener("click", () => this.addToWatchlist())

    // Modal close
    document.querySelectorAll(".modal-close").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        const modal = e.target.closest(".modal")
        if (modal.id === "signup-modal" && modal.getAttribute("data-prevent-close") === "true") {
          e.preventDefault()
          e.stopPropagation()
          this.showNotification("Please save your passphrase before closing!", "error")
          return false
        }
        this.closeModal(modal)
      })
    })

    // Click outside modal to close - Updated to handle passphrase protection
    document.querySelectorAll(".modal").forEach((modal) => {
      modal.addEventListener("click", (e) => {
        if (e.target === modal) {
          if (modal.id === "signup-modal" && modal.getAttribute("data-prevent-close") === "true") {
            e.preventDefault()
            e.stopPropagation()
            this.showNotification("Please save your passphrase before closing!", "error")
            return false
          }
          this.closeModal(modal)
        }
      })
    })

    // Close search on escape - Updated to handle passphrase protection
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        const signupModal = document.getElementById("signup-modal")
        if (signupModal.classList.contains("show") && signupModal.getAttribute("data-prevent-close") === "true") {
          this.showNotification("Please save your passphrase before closing!", "error")
          return
        }
        this.closeSearch()
        this.closeAllModals()
      }
    })
  }
showAnyaWelcome() {
  // Only show if user is not logged in and hasn't dismissed Anya before
  if (!this.currentUser && !localStorage.getItem('anya_dismissed')) {
    setTimeout(() => {
      const anyaWelcome = document.getElementById('anya-welcome')
      if (anyaWelcome) {
        anyaWelcome.classList.add('show')
      }
    }, 1500) // Show after 1.5 seconds
  }
}

hideAnyaWelcome() {
  const anyaWelcome = document.getElementById('anya-welcome')
  if (anyaWelcome) {
    anyaWelcome.classList.remove('show')
    // Remember that user dismissed Anya (for this session)
    localStorage.setItem('anya_dismissed', 'true')
  }
}
  setupScrollEffects() {
    window.addEventListener("scroll", () => {
      const navbar = document.querySelector(".navbar")
      if (window.scrollY > 100) {
        navbar.classList.add("scrolled")
      } else {
        navbar.classList.remove("scrolled")
      }
    })
  }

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
    this.updateNavbarForAllPages()

    // Show user-specific sections if they exist
    const continueWatching = document.getElementById("continue-watching")
    const recommendationsSection = document.getElementById("recommendations-section")
    if (continueWatching) continueWatching.style.display = "block"
    if (recommendationsSection) recommendationsSection.style.display = "block"
    this.hideAnyaWelcome() // Add this line
    this.loadUserContent()
  }

  async loadInitialContent() {
    try {
      // Load movies from genre/industry files
      const movieFiles = [
        "json/bollywood.json",
        "json/hollywood.json",
        "json/gujarati.json",
        "json/south.json",
        "json/korean.json",
        "json/animated.json",
        "json/horror.json",
        "json/romance.json"
      ];
      const seriesAndCartoonFiles = ["series-data.json", "cartoon-data.json", "anime.json"];
      const allFiles = [...movieFiles, ...seriesAndCartoonFiles];
      const responses = await Promise.all(allFiles.map(file => fetch(file)));
      const dataArrays = await Promise.all(responses.map(res => res.json()));
      // Normalize: extract .movies if present, otherwise use the array directly
      const allItems = dataArrays.flatMap(data => Array.isArray(data) ? data : (data.movies || []));
      this.moviesData = allItems;

      // Store anime data separately in localStorage for consistency
      const animeIndex = allFiles.indexOf("anime.json");
      if (animeIndex !== -1 && Array.isArray(dataArrays[animeIndex])) {
        localStorage.setItem('chadcinema_animeData', JSON.stringify(dataArrays[animeIndex]));
      }
      // Store series data separately in localStorage for consistency
      const seriesIndex = allFiles.indexOf("series-data.json");
      if (seriesIndex !== -1 && Array.isArray(dataArrays[seriesIndex])) {
        localStorage.setItem('chadcinema_seriesData', JSON.stringify(dataArrays[seriesIndex]));
      }

      // Set hero content with first item
      this.setupHeroCarousel();

      // Load content by industry
      this.loadContentByIndustry("bollywood-movies", "Bollywood");
      this.loadContentByIndustry("south-indian-movies", "South Indian");
      this.loadContentByIndustry("hollywood-movies", "Hollywood");

      // Load content by type
      this.loadContentByType("popular-series", "series");
      //this.loadContentByType("popular-cartoons", "cartoon");
      this.loadContentByType("popular-anime", "anime");

      // Load content by genre
      this.loadContentByGenre("action-movies", "Action");
      this.loadContentByGenre("comedy-movies", "Comedy");
      this.loadContentByGenre("romance-movies", "Romance");
      this.loadContentByGenre("horror-movies", "Horror");

      // Hollywood Romance
      this.loadContentRow(
        "hollywood-romance-movies",
        this.moviesData.filter(
          m => m.type === "movie" && m.industry === "Hollywood" && Array.isArray(m.genres) && m.genres.includes("Romance")
        ).slice(0, 15)
      );

      this.loadContentRow(
        "Gujarati-movies",
        this.moviesData.filter(
          m => m.type === "movie" && Array.isArray(m.genres) && m.industry === "Gujarati"
        ).slice(0, 15)
      );

      // Bollywood Romance
      this.loadContentRow(
        "bollywood-romance-movies",
        this.moviesData.filter(
          m => m.type === "movie" && m.industry === "Bollywood" && Array.isArray(m.genres) && m.genres.includes("Romance")
        ).slice(0, 15)
      );

      // Bollywood Thriller
      this.loadContentRow(
        "bollywood-thriller-movies",
        this.moviesData.filter(
          m => m.type === "movie" && m.industry === "Bollywood" && Array.isArray(m.genres) && m.genres.includes("Thriller")
        ).slice(0, 15)
      );

this.loadContentRow(
        "hollywood-horror-movies",
        this.moviesData.filter(
          m => m.type === "movie" && m.industry === "Hollywood" && Array.isArray(m.genres) && m.genres.includes("Horror")
        ).slice(0, 15)
      );
      // Bollywood Horror
      this.loadContentRow(
        "bollywood-horror-movies",
        this.moviesData.filter(
          m => m.type === "movie" && m.industry === "Bollywood" && Array.isArray(m.genres) && m.genres.includes("Horror")
        ).slice(0, 15)
      );

      //Cartoon
      this.loadContentRow(
        "cartoons",
        this.moviesData.filter(
          m => m.type === "cartoon" || (Array.isArray(m.genres) && m.genres.includes("Cartoon"))
        ).slice(0, 15)
      );

      // Animation
      this.loadContentRow(
        "animation-movies",
        this.moviesData.filter(
          m => m.type === "movie" && m.industry === "Animation" && Array.isArray(m.genres)
        ).slice(0, 15)
      );

      

      // Korean movies
      this.loadContentRow(
        "korean",
        this.moviesData.filter(
          m => m.type === "movie" && m.industry === "Korean"
        ).slice(0, 15)
      );

      this.loadContentRow(
        "k-drama",
        this.moviesData.filter(
          m => m.type === "series" &&  m.industry === "Korean"
        ).slice(0, 15)
      );

      // Thriller Series
      this.loadContentRow(
        "thriller-series",
        this.moviesData.filter(
          m => m.type === "series" && Array.isArray(m.genres) && m.genres.includes("Thriller")
        ).slice(0, 15)
      );

      // Romance Series
      this.loadContentRow(
        "romance-series",
        this.moviesData.filter(
          m => m.type === "series" && Array.isArray(m.genres) && m.genres.includes("Romance")
        ).slice(0, 15)
      );

      // Mystery Movies
      this.loadContentRow(
        "mystery-movies",
        this.moviesData.filter(
          m => m.type === "movie" && Array.isArray(m.genres) && m.genres.includes("Mystery")
        ).slice(0, 15)
      );

      // All Movies
      this.loadContentRow(
        "all-movies",
        this.moviesData.filter(m => m.type === "movie").slice(0, 15)
      );

      // Load trending (highest rated)
      const trending = this.moviesData
        .sort((a, b) => Number.parseFloat(b.rating) - Number.parseFloat(a.rating))
        .slice(0, 15);
      this.loadContentRow("trending-content", trending);

      // Setup scroll functionality
      this.setupScrollButtons();
    } catch (error) {
      console.error("Failed to load initial content:", error);
    }
  }

  loadContentByIndustry(containerId, industry) {
    // Only show movies in industry sections
    const content = this.moviesData.filter((item) => item.type === 'movie' && item.industry === industry).slice(0, 15);
    this.loadContentRow(containerId, content);
  }

  loadContentByType(containerId, type) {
    // Only show items of the given type in their respective sections
    const content = this.moviesData.filter((item) => item.type === type).slice(0, 15);
    this.loadContentRow(containerId, content);
  }

  loadContentByGenre(containerId, genre) {
    // Only show movies in genre sections
    const content = this.moviesData.filter((item) => item.type === 'movie' && item.genres && item.genres.includes(genre)).slice(0, 15);
    this.loadContentRow(containerId, content);
  }

  setupScrollButtons() {
    document.querySelectorAll(".scroll-button").forEach((button) => {
      button.addEventListener("click", () => {
        const direction = button.dataset.direction
        const container = button.closest(".movie-row-container")
        const contentRow = container.querySelector(".content-row")
        const scrollAmount = 320 // Width of card + gap

        if (direction === "left") {
          contentRow.scrollBy({ left: -scrollAmount, behavior: "smooth" })
        } else {
          contentRow.scrollBy({ left: scrollAmount, behavior: "smooth" })
        }
      })
    })
  }

  async loadUserContent() {
    if (!this.currentUser) return

    try {
      // Load continue watching
      const continueWatching = await this.fetchContent("/user/continue-watching")
      this.loadContentRow("continue-watching-row", continueWatching)
      const continueWatchingSection = document.getElementById("continue-watching")
      if (continueWatching && continueWatching.length > 0) {
        continueWatchingSection.style.display = "block"
      } else {
        continueWatchingSection.style.display = "none"
      }

      // Load recommendations
      const recommendations = await this.fetchContent("/user/recommendations")
      this.loadContentRow("recommendations", recommendations)
      const recommendationsSection = document.getElementById("recommendations-section")
      if (recommendations && recommendations.length > 0) {
        recommendationsSection.style.display = "block"
      } else {
        recommendationsSection.style.display = "none"
      }
    } catch (error) {
      console.error("Failed to load user content:", error)
    }
  }

  async fetchContent(endpoint) {
    const headers = {}
    if (this.currentUser) {
      headers["Authorization"] = `Bearer ${localStorage.getItem("chadcinema_token")}`
    }

    const response = await fetch(`${this.apiUrl}${endpoint}`, { headers })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    return response.json()
  }

  setupHeroCarousel() {
    // Define which movie IDs to show in the carousel
    const heroMovieIds = ['tt34683290','tt29429860','tt13451410','tt13623632,','tt219751002','tt107956583','tt9603208', 'tt34365591']; // You can change these IDs
    
    // Find movies from loaded data
    this.heroMovies = heroMovieIds.map(id => 
        this.moviesData.find(movie => movie.id === id)
    ).filter(movie => movie); // Filter out any undefined movies
    
    if (this.heroMovies.length === 0) {
        // Fallback: use first 5 movies if specific IDs not found
        this.heroMovies = this.moviesData.slice(0, 5);
    }
    
    this.currentHeroIndex = 0;
    this.renderHeroCarousel();
    this.startHeroAutoplay();
    this.setupHeroNavigation();
}

renderHeroCarousel() {
    const carousel = document.getElementById('hero-carousel');
    const indicators = document.getElementById('hero-indicators');
    
    if (!carousel || !indicators) return;
    
    // Clear existing content
    carousel.innerHTML = '';
    indicators.innerHTML = '';
    
    // Create slides
    this.heroMovies.forEach((movie, index) => {
        // Create slide
        const slide = document.createElement('div');
        slide.className = 'hero-slide';
        slide.style.backgroundImage = `url(${movie.image})`;
        
        slide.innerHTML = `
            <div class="hero-content">
                <div class="hero-info">
                    <h1 class="hero-title">${movie.title}</h1>
                    <p class="hero-description">${movie.description || `Experience ${movie.title} - ${movie.genres ? movie.genres.join(", ") : "Great Entertainment"}`}</p>
                    <div class="hero-meta">
                        ${movie.rating ? `
                            <div class="hero-rating">
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="#ffd700">
                                    <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>
                                </svg>
                                ${movie.rating}
                            </div>
                        ` : ''}
                        ${movie.year ? `<div class="hero-year">${movie.year}</div>` : ''}
                        ${movie.genres ? `<div class="hero-genres">${movie.genres.slice(0, 3).join(", ")}</div>` : ''}
                    </div>
                    <div class="hero-actions">
                        <button class="btn btn-primary hero-play-btn" data-movie-id="${movie.id}">
                            <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
                                <polygon points="5,3 19,12 5,21"></polygon>
                            </svg>
                            Play
                        </button>
                        <button class="btn btn-secondary hero-info-btn" data-movie-id="${movie.id}">
                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <circle cx="12" cy="12" r="10"></circle>
                                <line x1="12" y1="16" x2="12" y2="12"></line>
                                <line x1="12" y1="8" x2="12.01" y2="8"></line>
                            </svg>
                            More Info
                        </button>
                    </div>
                </div>
            </div>
        `;
        
        carousel.appendChild(slide);
        
        // Create indicator
        const indicator = document.createElement('div');
        indicator.className = `hero-indicator ${index === 0 ? 'active' : ''}`;
        indicator.addEventListener('click', () => this.goToHeroSlide(index));
        indicators.appendChild(indicator);
    });
    
    // Add event listeners to play/info buttons
    // Add event listeners to play/info buttons
carousel.querySelectorAll('.hero-play-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
        const movieId = e.target.closest('.hero-play-btn').dataset.movieId;
        const movie = this.heroMovies.find(m => m.id === movieId);
        this.navigateToContent(movie);
    });
});

carousel.querySelectorAll('.hero-info-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
        const movieId = e.target.closest('.hero-info-btn').dataset.movieId;
        const movie = this.heroMovies.find(m => m.id === movieId);
        this.navigateToContent(movie);
    });
});
    
    // Set initial position
    this.updateHeroCarousel();
}

setupHeroNavigation() {
    const prevBtn = document.getElementById('hero-prev');
    const nextBtn = document.getElementById('hero-next');
    
    if (prevBtn) {
        prevBtn.addEventListener('click', () => this.previousHeroSlide());
    }
    
    if (nextBtn) {
        nextBtn.addEventListener('click', () => this.nextHeroSlide());
    }
}

startHeroAutoplay() {
    // Clear any existing interval
    if (this.heroAutoplayInterval) {
        clearInterval(this.heroAutoplayInterval);
    }
    
    // Start autoplay
    this.heroAutoplayInterval = setInterval(() => {
        this.nextHeroSlide();
    }, 5000); // Change slide every 5 seconds
    
    // Pause autoplay on hover
    const heroSection = document.getElementById('hero');
    if (heroSection) {
        heroSection.addEventListener('mouseenter', () => {
            clearInterval(this.heroAutoplayInterval);
        });
        
        heroSection.addEventListener('mouseleave', () => {
            this.startHeroAutoplay();
        });
    }
}

nextHeroSlide() {
    this.currentHeroIndex = (this.currentHeroIndex + 1) % this.heroMovies.length;
    this.updateHeroCarousel();
}

previousHeroSlide() {
    this.currentHeroIndex = (this.currentHeroIndex - 1 + this.heroMovies.length) % this.heroMovies.length;
    this.updateHeroCarousel();
}

goToHeroSlide(index) {
    this.currentHeroIndex = index;
    this.updateHeroCarousel();
}

updateHeroCarousel() {
    const carousel = document.getElementById('hero-carousel');
    const indicators = document.querySelectorAll('.hero-indicator');
    
    if (carousel) {
        carousel.style.transform = `translateX(-${this.currentHeroIndex * 100}%)`;
    }
    
    // Update indicators
    indicators.forEach((indicator, index) => {
        indicator.classList.toggle('active', index === this.currentHeroIndex);
    });
    
    // Update current movie reference
    this.currentMovie = this.heroMovies[this.currentHeroIndex];
}

  async loadWeeklyRecommendations(day) {
    // Update active day button
    document.querySelectorAll(".day-btn").forEach((btn) => btn.classList.remove("active"));
    document.querySelector(`[data-day="${day}"]`).classList.add("active");

    try {
      const response = await fetch(`${this.apiUrl}/content/weekly/${day}`);
      if (!response.ok) {
        throw new Error("Failed to fetch weekly recommendations");
      }

      // Backend returns list of IDs, map to full objects from loaded JSONs
      const ids = await response.json();
      const recommendations = this.moviesData.filter(m => ids.includes(m.id));
      this.loadContentRow("weekly-recommendations", recommendations);
    } catch (error) {
      console.error("Error loading weekly recommendations:", error);
    }
  }

  async handleSearch(query) {
  if (query.length < 2) {
    document.getElementById("search-results").innerHTML = ""
    return
  }

  const results = this.moviesData.filter(item => {
    if (!item.title) return false;
    
    // Check title match
    const titleMatch = item.title.toLowerCase().includes(query.toLowerCase());
    
    // Check genre match
    const genreMatch = item.genres && 
                      Array.isArray(item.genres) && 
                      item.genres.some(genre => 
                          genre && typeof genre === 'string' && 
                          genre.toLowerCase().includes(query.toLowerCase())
                      );
    
    // Check cast/actor match
    const castMatch = item.cast && 
                     Array.isArray(item.cast) && 
                     item.cast.some(actor => 
                         actor && typeof actor === 'string' && 
                         actor.toLowerCase().includes(query.toLowerCase())
                     );
    
    return titleMatch || genreMatch || castMatch;
  }).slice(0, 20);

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

  

  

  

  

  


  
  

  

  

  

  logout() {
    localStorage.removeItem("chadcinema_token")
    this.currentUser = null
    document.getElementById("auth-section").style.display = "block"
    document.getElementById("user-section").style.display = "none"
    document.getElementById("continue-watching").style.display = "none"
    document.getElementById("recommendations-section").style.display = "none"
    this.toggleUserMenu()
    this.showNotification("Logged out successfully", "success")
  }

  async showMovieInfo(movie) {
    this.navigateToStreaming(movie.id)
  }

  getVideoSource(movie) {
    // If movie has a direct link, use it
    if (movie.link) {
      // Convert relative link to streaming URL
      const baseStreamingUrl = "https://your-streaming-domain.com/"
      return `${baseStreamingUrl}${movie.link}`
    }

    // Fallback to multiple streaming sources using movie ID
    const sources = [
      `https://vidsrc.to/embed/movie/${movie.id}`,
      `https://vidcloud1.com/streaming.php?id=${movie.id}`,
      `https://vidsrc.me/embed/movie?imdb=${movie.id}`,
    ]
    return sources[0]
  }
// Add these methods to your ChadCinema class

loadContentRow(containerId, content) {
  const container = document.getElementById(containerId);
  if (!container) {
    console.warn(`Container with ID "${containerId}" not found`);
    return;
  }

  // Clear existing content
  container.innerHTML = "";

  // Check if content is valid
  if (!content || !Array.isArray(content) || content.length === 0) {
    container.innerHTML = '<p class="no-content">No content available</p>';
    return;
  }

  // Create content cards
  content.forEach(item => {
    const card = this.createContentCard(item);
    container.appendChild(card);
  });
}


createContentCard(item) {
  const card = document.createElement("div");
  card.className = "content-card";
  
  // Handle missing properties gracefully
  const title = item.title || "Unknown Title";
  const image = item.image || item.poster || "placeholder-image.jpg";
  const year = item.year || "N/A";
  const rating = item.rating || "N/A";
  const genres = Array.isArray(item.genres) ? item.genres.slice(0, 2).join(", ") : "Unknown";

  card.innerHTML = `
    <div class="content-card-image">
      <img src="${image}" alt="${title}" loading="lazy" onerror="this.src='placeholder-image.jpg'">
    </div>
    <div class="content-card-info">
      <div class="content-card-title">${title}</div>
      <div class="content-card-meta">
        <span class="year">${year}</span>
        ${rating !== "N/A" ? `<span class="rating">★ ${rating}</span>` : ""}
      </div>
      <div class="content-card-genres">${genres}</div>
    </div>
  `;

  // Add click event listener based on content type
  // Add click event listener based on content type
  card.addEventListener("click", () => {
    if (item.type === 'movie') {
      window.location.href = `streaming.html?id=${item.id}`;
    } else if (item.type === 'series' || item.type === 'cartoon' || item.type === 'anime') {
      window.location.href = `series-streaming.html?id=${item.id}`;
    }
  });

  return card;
}

navigateToContent(item) {
    if (!item) return;
    
    if (item.type === 'movie') {
        window.location.href = `streaming.html?id=${item.id}`;
    } else if (item.type === 'series' || item.type === 'cartoon' || item.type === 'anime') {
        window.location.href = `series-streaming.html?id=${item.id}`;
    } else {
        // Fallback to movie streaming for unknown types
        window.location.href = `streaming.html?id=${item.id}`;
    }
}

  navigateToStreaming(movieId) {
    window.location.href = `streaming.html?id=${movieId}`
  }

  async playHeroMovie() {
    if (this.currentMovie) {
        this.navigateToContent(this.currentMovie)
    }
}

  async addToWatchlist() {
    if (!this.currentUser || !this.currentMovie) return

    try {
      const response = await fetch(`${this.apiUrl}/user/watchlist`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("chadcinema_token")}`,
        },
        body: JSON.stringify({ movieId: this.currentMovie.id }),
      })

      if (response.ok) {
        this.showNotification("Added to watchlist!", "success")
      } else {
        this.showNotification("Failed to add to watchlist", "error")
      }
    } catch (error) {
      console.error("Watchlist error:", error)
      this.showNotification("Failed to add to watchlist", "error")
    }
  }

  async trackView(movieId) {
    try {
      await fetch(`${this.apiUrl}/user/track-view`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("chadcinema_token")}`,
        },
        body: JSON.stringify({ movieId, timestamp: Date.now() }),
      })
    } catch (error) {
      console.error("Failed to track view:", error)
    }
  }

  async showWatchlist() {
    try {
      // Get list of IDs from backend
      const watchlistIds = await this.fetchContent("/user/watchlist")
      // Load all movies from loaded JSONs (already in this.moviesData)
      const watchlistMovies = this.moviesData.filter((movie) => watchlistIds.includes(movie.id))
      this.displayUserContent("Your Watchlist", watchlistMovies)
    } catch (error) {
      console.error("Failed to load watchlist:", error)
    }
  }

  async showHistory() {
    try {
      const history = await this.fetchContent("/user/history")
      this.displayUserContent("Watch History", history)
    } catch (error) {
      console.error("Failed to load history:", error)
    }
  }

  displayUserContent(title, content) {
    // Create a temporary modal to display user content
    const modal = document.createElement("div")
    modal.className = "modal show"
    modal.innerHTML = `
            <div class="modal-content">
                <div class="modal-header">
                    <h2>${title}</h2>
                    <button class="modal-close">&times;</button>
                </div>
                <div class="modal-body">
                    <div class="content-row" style="flex-wrap: wrap; gap: 1rem;">
                        ${content
                          .map(
                            (item) => `
                            <div class="content-card" style="flex: 0 0 200px;">
                                <img src="${item.image}" alt="${item.title}">
                                <div class="content-card-info">
                                    <div class="content-card-title">${item.title}</div>
                                    <div class="content-card-meta">${item.year} • ${item.genres}</div>
                                </div>
                            </div>
                        `,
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
      card.addEventListener("click", () => this.showMovieInfo(content[index]))
    })
  }

  toggleSearch() {
  const overlay = document.getElementById("search-overlay")
  overlay.classList.toggle("show")
  if (overlay.classList.contains("show")) {
    document.body.style.overflow = "hidden"
    document.getElementById("search-input").focus()
  } else {
    document.body.style.overflow = ""
  }
}

  closeSearch() {
  document.getElementById("search-overlay").classList.remove("show")
  document.body.style.overflow = ""
}

  toggleUserMenu() {
    document.getElementById("user-dropdown").classList.toggle("show")
  }

  toggleMobileMenu() {
    const navMenu = document.querySelector(".nav-menu")
    navMenu.classList.toggle("show")
  }

  showModal(modalId) {
    document.getElementById(modalId).classList.add("show")
  }

  closeModal(modal) {
    modal.classList.remove("show")
  }

  closeAllModals() {
    document.querySelectorAll(".modal").forEach((modal) => {
      modal.classList.remove("show")
    })
  }

  showNotification(message, type = "info") {
    // Create notification element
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

    // Remove after 3 seconds
    setTimeout(() => {
      notification.style.animation = "slideOut 0.3s ease-out"
      setTimeout(() => {
        if (notification.parentNode) {
          document.body.removeChild(notification)
        }
      }, 300)
    }, 3000)
  }

  extractYear(title) {
    const yearMatch = title.match(/$$(\d{4})$$/)
    return yearMatch ? yearMatch[1] : null
  }

  

  renderProfileImageCatalogue() {
    const container = document.getElementById("profile-image-catalogue")
    if (!container) return
    container.innerHTML = ""
    ChadCinema.PROFILE_IMAGES.forEach((url, idx) => {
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
      document.getElementById("signup-profile-image").value = ChadCinema.PROFILE_IMAGES[0]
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
`
document.head.appendChild(style)

// Initialize the application
// Initialize the application
document.addEventListener("DOMContentLoaded", () => {
  window.chadCinemaInstance = new ChadCinema()
  
  // Set active day and load weekly recommendations
  const days = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "series"];
  const today = new Date().getDay();
  const activeDay = days[today];
  document.querySelectorAll(".day-btn").forEach((btn) => btn.classList.remove("active"));
  const activeDayBtn = document.querySelector(`[data-day="${activeDay}"]`);
  if (activeDayBtn) {
    activeDayBtn.classList.add("active");
    // Load recommendations for the active day
    window.chadCinemaInstance.loadWeeklyRecommendations(activeDay);
  }
})



// Expose loadWeeklyRecommendations to the global scope
window.loadWeeklyRecommendations = (day) => {
  const cinema = new ChadCinema();
  cinema.loadWeeklyRecommendations(day);

  
};