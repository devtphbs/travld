// localStorage management for visited countries
const STORAGE_KEY = 'travld_visited';

export const storage = {
  // Get visited countries from localStorage
  getVisitedCountries() {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      return stored ? JSON.parse(stored) : [];
    } catch (error) {
      console.error('Error reading from localStorage:', error);
      return [];
    }
  },

  // Save visited countries to localStorage
  saveVisitedCountries(countries) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(countries));
      return true;
    } catch (error) {
      console.error('Error writing to localStorage:', error);
      return false;
    }
  },

  // Add a country to visited list
  addVisitedCountry(isoCode) {
    const visited = this.getVisitedCountries();
    if (!visited.includes(isoCode)) {
      visited.push(isoCode);
      this.saveVisitedCountries(visited);
      return true;
    }
    return false;
  },

  // Remove a country from visited list
  removeVisitedCountry(isoCode) {
    const visited = this.getVisitedCountries();
    const index = visited.indexOf(isoCode);
    if (index > -1) {
      visited.splice(index, 1);
      this.saveVisitedCountries(visited);
      return true;
    }
    return false;
  },

  // Toggle country visited status
  toggleVisitedCountry(isoCode) {
    const visited = this.getVisitedCountries();
    if (visited.includes(isoCode)) {
      this.removeVisitedCountry(isoCode);
      return false; // Removed
    } else {
      this.addVisitedCountry(isoCode);
      return true; // Added
    }
  },

  // Check if a country is visited
  isCountryVisited(isoCode) {
    return this.getVisitedCountries().includes(isoCode);
  },

  // Clear all visited countries
  clearAllVisited() {
    try {
      localStorage.removeItem(STORAGE_KEY);
      return true;
    } catch (error) {
      console.error('Error clearing localStorage:', error);
      return false;
    }
  },

  // Get visited countries count
  getVisitedCount() {
    return this.getVisitedCountries().length;
  },

  // Import countries from array
  importCountries(countries) {
    if (Array.isArray(countries)) {
      this.saveVisitedCountries(countries);
      return true;
    }
    return false;
  },

  // Export countries as JSON
  exportCountries() {
    return JSON.stringify(this.getVisitedCountries());
  }
};
