import { COUNTRIES, CONTINENTS, TOTAL_COUNTRIES } from './countries.js';
import { storage } from './storage.js';

export class StatsCalculator {
  static getStats() {
    const visitedCountries = storage.getVisitedCountries();
    const visitedCount = visitedCountries.length;
    const percentage = Math.round((visitedCount / TOTAL_COUNTRIES) * 100);
    
    return {
      visitedCount,
      percentage,
      totalCountries: TOTAL_COUNTRIES,
      continentBreakdown: this.getContinentBreakdown(visitedCountries),
      visitedCountries: visitedCountries.map(isoCode => ({
        isoCode,
        ...COUNTRIES[isoCode]
      })).sort((a, b) => a.name.localeCompare(b.name))
    };
  }

  static getContinentBreakdown(visitedCountries) {
    const breakdown = {};
    
    // Initialize all continents with 0 visited
    Object.keys(CONTINENTS).forEach(continent => {
      breakdown[continent] = {
        visited: 0,
        total: CONTINENTS[continent].total,
        percentage: 0,
        color: CONTINENTS[continent].color
      };
    });
    
    // Count visited countries by continent
    visitedCountries.forEach(isoCode => {
      const country = COUNTRIES[isoCode];
      if (country && country.continent) {
        breakdown[country.continent].visited++;
      }
    });
    
    // Calculate percentages
    Object.keys(breakdown).forEach(continent => {
      const data = breakdown[continent];
      data.percentage = Math.round((data.visited / data.total) * 100);
    });
    
    return breakdown;
  }

  static updateStatsDisplay(stats) {
    // Update bottom stats on map view
    const visitedCountEl = document.getElementById('visited-count');
    const percentageEl = document.getElementById('percentage');
    const progressFillEl = document.getElementById('progress-fill');
    
    if (visitedCountEl) visitedCountEl.textContent = stats.visitedCount;
    if (percentageEl) percentageEl.textContent = stats.percentage;
    if (progressFillEl) progressFillEl.style.width = `${stats.percentage}%`;
    
    // Update stats view if active
    this.updateStatsView(stats);
  }

  static updateStatsView(stats) {
    // Update big numbers
    const bigVisitedEl = document.getElementById('big-visited');
    const bigPercentageEl = document.getElementById('big-percentage');
    
    if (bigVisitedEl) {
      this.animateNumber(bigVisitedEl, stats.visitedCount);
    }
    
    if (bigPercentageEl) {
      bigPercentageEl.textContent = `${stats.percentage}%`;
    }
    
    // Update continent breakdown
    this.updateContinentList(stats.continentBreakdown);
    
    // Update visited countries list
    this.updateCountriesList(stats.visitedCountries);
  }

  static animateNumber(element, targetNumber) {
    const startNumber = parseInt(element.textContent) || 0;
    const duration = 800;
    const startTime = performance.now();
    
    const animate = (currentTime) => {
      const elapsed = currentTime - startTime;
      const progress = Math.min(elapsed / duration, 1);
      
      // Easing function
      const easeOutQuart = 1 - Math.pow(1 - progress, 4);
      const currentNumber = Math.round(startNumber + (targetNumber - startNumber) * easeOutQuart);
      
      element.textContent = currentNumber;
      
      if (progress < 1) {
        requestAnimationFrame(animate);
      }
    };
    
    requestAnimationFrame(animate);
  }

  static updateContinentList(continentBreakdown) {
    const continentListEl = document.getElementById('continent-list');
    if (!continentListEl) return;
    
    continentListEl.innerHTML = '';
    
    Object.entries(continentBreakdown).forEach(([continent, data]) => {
      const item = document.createElement('div');
      item.className = 'continent-item';
      
      item.innerHTML = `
        <div class="continent-name">${continent}</div>
        <div class="continent-stats">
          <span class="continent-count">${data.visited}/${data.total}</span>
          <div class="continent-progress">
            <div class="continent-progress-fill" style="width: ${data.percentage}%; background: ${data.color}"></div>
          </div>
        </div>
      `;
      
      continentListEl.appendChild(item);
    });
  }

  static updateCountriesList(visitedCountries) {
    const countriesGridEl = document.getElementById('countries-grid');
    if (!countriesGridEl) return;
    
    countriesGridEl.innerHTML = '';
    
    if (visitedCountries.length === 0) {
      countriesGridEl.innerHTML = '<p style="text-align: center; color: var(--text-muted);">No countries visited yet</p>';
      return;
    }
    
    visitedCountries.forEach(country => {
      const item = document.createElement('div');
      item.className = 'country-item';
      
      item.innerHTML = `
        <span class="country-flag">${country.flag}</span>
        <span class="country-name">${country.name}</span>
      `;
      
      countriesGridEl.appendChild(item);
    });
  }

  static searchCountries(query) {
    const visitedCountries = storage.getVisitedCountries();
    const queryLower = query.toLowerCase().trim();
    
    if (!queryLower) return [];
    
    return visitedCountries
      .map(isoCode => ({ isoCode, ...COUNTRIES[isoCode] }))
      .filter(country => 
        country.name.toLowerCase().includes(queryLower) ||
        country.isoCode.toLowerCase().includes(queryLower)
      )
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  static getCountryStats(isoCode) {
    const country = COUNTRIES[isoCode];
    if (!country) return null;
    
    const isVisited = storage.isCountryVisited(isoCode);
    const continentData = CONTINENTS[country.continent];
    
    return {
      ...country,
      isVisited,
      continent: country.continent,
      continentTotal: continentData?.total || 0,
      continentColor: continentData?.color || '#e02020'
    };
  }

  static exportStats() {
    const stats = this.getStats();
    return {
      ...stats,
      exportDate: new Date().toISOString(),
      version: '1.0.0'
    };
  }

  static importStats(importData) {
    try {
      if (importData.visitedCountries && Array.isArray(importData.visitedCountries)) {
        const isoCodes = importData.visitedCountries.map(c => 
          typeof c === 'string' ? c : c.isoCode
        ).filter(Boolean);
        
        storage.importCountries(isoCodes);
        return true;
      }
    } catch (error) {
      console.error('Error importing stats:', error);
    }
    return false;
  }
}
