import { WorldMap } from './map.js';
import { StatsCalculator } from './stats.js';
import { UIManager } from './ui.js';
import { storage } from './storage.js';

class TravldApp {
  constructor() {
    this.map = null;
    this.ui = null;
    this.init();
  }

  async init() {
    // Register service worker
    this.registerServiceWorker();
    
    // Initialize UI
    this.ui = new UIManager();
    
    // Initialize map
    const mapElement = document.getElementById('world-map');
    if (mapElement) {
      this.map = new WorldMap(mapElement);
    }
    
    // Set up event listeners
    this.setupEventListeners();
    
    // Load initial stats
    this.updateStats();
    
    // Initialize Supabase if available
    await this.initializeSupabase();
    
    console.log('Travld app initialized');
  }

  registerServiceWorker() {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/service-worker.js')
        .then(registration => {
          console.log('Service Worker registered successfully:', registration);
        })
        .catch(error => {
          console.log('Service Worker registration failed:', error);
        });
    }
  }

  setupEventListeners() {
    // Listen for country toggle events
    window.addEventListener('countryToggled', () => {
      this.updateStats();
    });

    // Listen for stats view opening
    window.addEventListener('statsViewOpened', () => {
      const stats = StatsCalculator.getStats();
      StatsCalculator.updateStatsView(stats);
    });

    // Listen for reset all data
    window.addEventListener('resetAllData', () => {
      if (this.map) {
        this.map.updateVisitedCountries();
      }
      this.updateStats();
    });

    // Listen for AI country additions
    window.addEventListener('addCountriesFromAI', (e) => {
      if (this.map) {
        const addedCountries = this.map.addCountries(e.detail.countries);
        this.updateStats();
        
        // Show success message with count
        console.log(`Added ${addedCountries.length} countries from AI`);
      }
    });

    // Listen for online/offline events
    window.addEventListener('online', () => {
      console.log('App is online');
      this.ui?.showToast({ 
        country: { flag: '🌐', name: 'Back online' }, 
        wasAdded: true 
      });
    });

    window.addEventListener('offline', () => {
      console.log('App is offline');
      this.ui?.showToast({ 
        country: { flag: '📴', name: 'Offline mode' }, 
        wasAdded: false 
      });
    });

    // Handle visibility change (app switching)
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) {
        // App became visible again, refresh data
        this.updateStats();
      }
    });

    // Handle resize events
    window.addEventListener('resize', this.ui?.throttle(() => {
      // Adjust map if needed
      if (this.map) {
        // Map will handle its own resizing
      }
    }, 250));
  }

  updateStats() {
    const stats = StatsCalculator.getStats();
    StatsCalculator.updateStatsDisplay(stats);
  }

  async initializeSupabase() {
    try {
      // Check if Supabase credentials are available
      const supabaseUrl = import.meta.env?.VITE_SUPABASE_URL || 
                        'https://zsnzfbphhomncutpbegw.supabase.co';
      const supabaseKey = import.meta.env?.VITE_SUPABASE_ANON_KEY || 
                         'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InpzbnpmYnBoaG9tbmN1dHBiZWd3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzM2Njk2MDAsImV4cCI6MjA4OTI0NTYwMH0.P6biybUkJ1apbzi8KoRjeN4jbkyxIGQmEBhge25XIK8';

      if (!supabaseUrl || !supabaseKey) {
        console.log('Supabase credentials not found, running in local mode');
        return;
      }

      // Dynamic import of Supabase
      const { createClient } = await import('@supabase/supabase-js');
      
      this.supabase = createClient(supabaseUrl, supabaseKey);
      
      // Check for existing session
      const { data: { session } } = await this.supabase.auth.getSession();
      
      if (session) {
        this.handleAuthStateChange(session);
      }

      // Listen for auth changes
      this.supabase.auth.onAuthStateChange((event, session) => {
        this.handleAuthStateChange(session);
      });

      console.log('Supabase initialized successfully');
    } catch (error) {
      console.error('Failed to initialize Supabase:', error);
    }
  }

  handleAuthStateChange(session) {
    if (session) {
      console.log('User is authenticated:', session.user.email);
      this.ui?.updateLoginButton(true);
      this.syncWithSupabase();
    } else {
      console.log('User is not authenticated');
      this.ui?.updateLoginButton(false);
    }
  }

  async syncWithSupabase() {
    if (!this.supabase) return;

    try {
      const user = this.supabase.auth.user();
      if (!user) return;

      // Get current local data
      const visitedCountries = storage.getVisitedCountries();
      
      // Save to Supabase
      const { error } = await this.supabase
        .from('user_travels')
        .upsert({
          user_id: user.id,
          visited_countries: visitedCountries,
          updated_at: new Date().toISOString()
        });

      if (error) throw error;

      console.log('Data synced with Supabase');
    } catch (error) {
      console.error('Failed to sync with Supabase:', error);
    }
  }

  async loadFromSupabase() {
    if (!this.supabase) return;

    try {
      const user = this.supabase.auth.user();
      if (!user) return;

      const { data, error } = await this.supabase
        .from('user_travels')
        .select('visited_countries')
        .eq('user_id', user.id)
        .single();

      if (error && error.code !== 'PGRST116') { // Not found error
        throw error;
      }

      if (data && data.visited_countries) {
        storage.importCountries(data.visited_countries);
        if (this.map) {
          this.map.updateVisitedCountries();
        }
        this.updateStats();
        
        console.log('Data loaded from Supabase');
      }
    } catch (error) {
      console.error('Failed to load from Supabase:', error);
    }
  }

  async handleLogin() {
    if (!this.supabase) {
      console.log('Supabase not available');
      return;
    }

    try {
      const { error } = await this.supabase.auth.signInWithOAuth({
        provider: 'google', // or other providers
        options: {
          redirectTo: window.location.origin
        }
      });

      if (error) throw error;
    } catch (error) {
      console.error('Login failed:', error);
      this.ui?.showToast({ 
        country: { flag: '❌', name: 'Login failed' }, 
        wasAdded: false 
      });
    }
  }

  async handleLogout() {
    if (!this.supabase) return;

    try {
      const { error } = await this.supabase.auth.signOut();
      if (error) throw error;

      console.log('User logged out');
    } catch (error) {
      console.error('Logout failed:', error);
    }
  }

  // AI processing with Requesty
  async processWithRequesty(text) {
    try {
      const apiKey = import.meta.env?.VITE_REQUESTY_API_KEY || 
                    'rqsty-sk-J6BzVXvkS1+AedjFw37p/pHr/R0KJJTNUCxH47NOzXg64bv36SAAtChT9FFUAtlGwwbZANzCUyB5Q8mNscmrzi+YpbLHiLw4K4eQK8LlOQw=';

      if (!apiKey) {
        throw new Error('Requesty API key not found');
      }

      const response = await fetch('https://api.requesty.ai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`
        },
        body: JSON.stringify({
          model: 'gpt-3.5-turbo',
          messages: [
            {
              role: 'system',
              content: `Extract country names from the user's text and return them as a JSON array of ISO 3166-1 alpha-2 codes. Only include valid countries. Example: ["US", "FR", "JP"]`
            },
            {
              role: 'user',
              content: text
            }
          ],
          temperature: 0.1
        })
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      const content = data.choices?.[0]?.message?.content;
      
      if (!content) {
        throw new Error('No content in AI response');
      }

      // Parse the JSON response
      const countries = JSON.parse(content);
      
      if (!Array.isArray(countries)) {
        throw new Error('Invalid response format');
      }

      return countries;
    } catch (error) {
      console.error('Requesty AI processing failed:', error);
      throw error;
    }
  }
}

// Initialize the app when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
  window.travldApp = new TravldApp();
});

// Export for testing
export { TravldApp };
