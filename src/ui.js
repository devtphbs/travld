export class UIManager {
  constructor() {
    this.currentView = 'map';
    this.toastContainer = document.getElementById('toast-container');
    this.init();
  }

  init() {
    this.setupViewSwitching();
    this.setupEventListeners();
  }

  setupViewSwitching() {
    const statsBtn = document.getElementById('stats-btn');
    const backBtn = document.getElementById('back-btn');
    const mapView = document.getElementById('map-view');
    const statsView = document.getElementById('stats-view');

    if (statsBtn) {
      statsBtn.addEventListener('click', () => {
        this.showView('stats');
      });
    }

    if (backBtn) {
      backBtn.addEventListener('click', () => {
        this.showView('map');
      });
    }
  }

  setupEventListeners() {
    // Reset button
    const resetBtn = document.getElementById('reset-btn');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        this.showResetConfirmation();
      });
    }

    // Listen for country toggle events
    window.addEventListener('countryToggled', (e) => {
      this.showToast(e.detail);
    });

    // Login button
    const loginBtn = document.getElementById('login-btn');
    if (loginBtn) {
      loginBtn.addEventListener('click', () => {
        this.handleLogin();
      });
    }

    // AI processing button
    const aiProcessBtn = document.getElementById('ai-process');
    if (aiProcessBtn) {
      aiProcessBtn.addEventListener('click', () => {
        this.handleAIProcess();
      });
    }
  }

  showView(viewName) {
    const mapView = document.getElementById('map-view');
    const statsView = document.getElementById('stats-view');

    if (viewName === 'stats') {
      mapView.classList.remove('active');
      statsView.classList.add('active');
      this.currentView = 'stats';
      
      // Trigger stats update
      window.dispatchEvent(new CustomEvent('statsViewOpened'));
    } else {
      statsView.classList.remove('active');
      mapView.classList.add('active');
      this.currentView = 'map';
    }
  }

  showToast(detail) {
    const { country, wasAdded } = detail;
    const message = wasAdded 
      ? `${country.flag} ${country.name} — Added to visited!`
      : `${country.flag} ${country.name} — Removed from visited`;

    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = message;

    this.toastContainer.appendChild(toast);

    // Trigger animation
    requestAnimationFrame(() => {
      toast.classList.add('show');
    });

    // Auto-hide after 1.5 seconds
    setTimeout(() => {
      toast.classList.remove('show');
      toast.classList.add('hide');
      
      setTimeout(() => {
        if (toast.parentNode) {
          toast.parentNode.removeChild(toast);
        }
      }, 300);
    }, 1500);
  }

  showResetConfirmation() {
    const confirmed = confirm('Are you sure you want to reset all your travel data? This action cannot be undone.');
    
    if (confirmed) {
      // Clear localStorage
      localStorage.removeItem('travld_visited');
      
      // Reset the map
      window.dispatchEvent(new CustomEvent('resetAllData'));
      
      // Show confirmation toast
      const toast = document.createElement('div');
      toast.className = 'toast';
      toast.textContent = 'All data has been reset';
      
      this.toastContainer.appendChild(toast);
      
      requestAnimationFrame(() => {
        toast.classList.add('show');
      });
      
      setTimeout(() => {
        toast.classList.remove('show');
        toast.classList.add('hide');
        
        setTimeout(() => {
          if (toast.parentNode) {
            toast.parentNode.removeChild(toast);
          }
        }, 300);
      }, 1500);
      
      // Go back to map view
      this.showView('map');
    }
  }

  async handleLogin() {
    // This will be implemented with Supabase
    console.log('Login clicked - will be implemented with Supabase');
    this.showToast({ country: { flag: '🔐', name: 'Authentication' }, wasAdded: true });
  }

  async handleAIProcess() {
    const aiInput = document.getElementById('ai-input');
    const text = aiInput.value.trim();
    
    if (!text) {
      this.showToast({ country: { flag: '⚠️', name: 'Please enter some text' }, wasAdded: false });
      return;
    }

    const processBtn = document.getElementById('ai-process');
    const originalText = processBtn.textContent;
    
    // Show loading state
    processBtn.textContent = 'Processing...';
    processBtn.disabled = true;
    aiInput.disabled = true;

    try {
      // This will be implemented with Requesty AI
      const countries = await this.processAIText(text);
      
      if (countries.length > 0) {
        // Add countries to visited list
        window.dispatchEvent(new CustomEvent('addCountriesFromAI', {
          detail: { countries }
        }));
        
        this.showToast({ 
          country: { 
            flag: '🤖', 
            name: `Added ${countries.length} countries` 
          }, 
          wasAdded: true 
        });
        
        // Clear input
        aiInput.value = '';
      } else {
        this.showToast({ 
          country: { 
            flag: '🤷', 
            name: 'No countries found' 
          }, 
          wasAdded: false 
        });
      }
    } catch (error) {
      console.error('AI processing error:', error);
      this.showToast({ 
        country: { 
          flag: '❌', 
          name: 'AI processing failed' 
        }, 
        wasAdded: false 
      });
    } finally {
      // Reset button state
      processBtn.textContent = originalText;
      processBtn.disabled = false;
      aiInput.disabled = false;
    }
  }

  async processAIText(text) {
    // Use the app's Requesty AI processing
    if (window.travldApp && window.travldApp.processWithRequesty) {
      try {
        return await window.travldApp.processWithRequesty(text);
      } catch (error) {
        console.error('Requesty AI failed, falling back to simple matching:', error);
        // Fallback to simple matching
        return await this.simpleCountryMatching(text);
      }
    }
    
    // Fallback to simple implementation
    return await this.simpleCountryMatching(text);
  }

  async simpleCountryMatching(text) {
    // Simple country name matching as fallback
    const { COUNTRIES } = await import('./countries.js');
    
    const foundCountries = [];
    const words = text.toLowerCase().split(/\s+/);
    
    Object.entries(COUNTRIES).forEach(([isoCode, country]) => {
      const countryName = country.name.toLowerCase();
      
      // Check if country name is mentioned in the text
      if (words.some(word => countryName.includes(word) || word.includes(countryName))) {
        foundCountries.push(isoCode);
      }
    });
    
    return foundCountries;
  }

  showLoadingState(element, loading = true) {
    if (loading) {
      element.classList.add('loading');
    } else {
      element.classList.remove('loading');
    }
  }

  updateLoginButton(isLoggedIn) {
    const loginBtn = document.getElementById('login-btn');
    if (!loginBtn) return;

    if (isLoggedIn) {
      loginBtn.innerHTML = `
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
          <polyline points="16,17 21,12 16,7"/>
          <line x1="21" y1="12" x2="9" y2="12"/>
        </svg>
      `;
      loginBtn.setAttribute('aria-label', 'Logout');
    } else {
      loginBtn.innerHTML = `
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
          <circle cx="12" cy="7" r="4"/>
        </svg>
      `;
      loginBtn.setAttribute('aria-label', 'Login');
    }
  }

  // Utility methods
  debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
      const later = () => {
        clearTimeout(timeout);
        func(...args);
      };
      clearTimeout(timeout);
      timeout = setTimeout(later, wait);
    };
  }

  throttle(func, limit) {
    let inThrottle;
    return function() {
      const args = arguments;
      const context = this;
      if (!inThrottle) {
        func.apply(context, args);
        inThrottle = true;
        setTimeout(() => inThrottle = false, limit);
      }
    };
  }
}
