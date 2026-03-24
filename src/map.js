import { COUNTRIES } from './countries.js';
import { storage } from './storage.js';

export class WorldMap {
  constructor(svgElement) {
    this.svg = svgElement;
    this.viewBox = { x: 0, y: 0, width: 1000, height: 500 };
    this.scale = 1;
    this.isDragging = false;
    this.startPoint = { x: 0, y: 0 };
    this.lastPoint = { x: 0, y: 0 };
    
    this.init();
  }

  init() {
    // Load the world map SVG
    this.svg.innerHTML = document.querySelector('#countries').innerHTML;
    
    // Set up event listeners
    this.setupEventListeners();
    
    // Initialize visited countries
    this.updateVisitedCountries();
  }

  setupEventListeners() {
    // Country click/touch events
    this.svg.addEventListener('click', (e) => {
      const country = e.target.closest('.country');
      if (country && !this.isDragging) {
        this.handleCountryClick(country);
      }
    });

    this.svg.addEventListener('touchstart', (e) => {
      const touch = e.touches[0];
      this.startPoint = { x: touch.clientX, y: touch.clientY };
      this.lastPoint = { x: touch.clientX, y: touch.clientY };
      this.isDragging = false;
    }, { passive: true });

    this.svg.addEventListener('touchmove', (e) => {
      if (e.touches.length === 1) {
        const touch = e.touches[0];
        const deltaX = touch.clientX - this.lastPoint.x;
        const deltaY = touch.clientY - this.lastPoint.y;
        
        // Check if it's a drag or just a small movement
        const distance = Math.sqrt(deltaX * deltaX + deltaY * deltaY);
        if (distance > 5) {
          this.isDragging = true;
          this.pan(deltaX, deltaY);
          this.lastPoint = { x: touch.clientX, y: touch.clientY };
        }
      }
    }, { passive: true });

    this.svg.addEventListener('touchend', (e) => {
      if (!this.isDragging) {
        const touch = e.changedTouches[0];
        const element = document.elementFromPoint(touch.clientX, touch.clientY);
        const country = element?.closest('.country');
        if (country) {
          this.handleCountryClick(country);
        }
      }
      this.isDragging = false;
    });

    // Mouse events for desktop
    this.svg.addEventListener('mousedown', (e) => {
      if (e.target.closest('.country')) return;
      
      this.isDragging = true;
      this.startPoint = { x: e.clientX, y: e.clientY };
      this.lastPoint = { x: e.clientX, y: e.clientY };
      this.svg.classList.add('dragging');
    });

    this.svg.addEventListener('mousemove', (e) => {
      if (!this.isDragging) return;
      
      const deltaX = e.clientX - this.lastPoint.x;
      const deltaY = e.clientY - this.lastPoint.y;
      
      this.pan(deltaX, deltaY);
      this.lastPoint = { x: e.clientX, y: e.clientY };
    });

    this.svg.addEventListener('mouseup', () => {
      this.isDragging = false;
      this.svg.classList.remove('dragging');
    });

    this.svg.addEventListener('mouseleave', () => {
      this.isDragging = false;
      this.svg.classList.remove('dragging');
    });

    // Zoom events
    this.svg.addEventListener('wheel', (e) => {
      e.preventDefault();
      const delta = e.deltaY > 0 ? 0.9 : 1.1;
      this.zoom(delta, e.clientX, e.clientY);
    });

    // Pinch zoom for touch devices
    let initialPinchDistance = 0;
    
    this.svg.addEventListener('touchstart', (e) => {
      if (e.touches.length === 2) {
        initialPinchDistance = this.getPinchDistance(e.touches);
        this.isDragging = false;
      }
    }, { passive: true });

    this.svg.addEventListener('touchmove', (e) => {
      if (e.touches.length === 2) {
        e.preventDefault();
        const currentDistance = this.getPinchDistance(e.touches);
        const scale = currentDistance / initialPinchDistance;
        this.zoom(scale, 
          (e.touches[0].clientX + e.touches[1].clientX) / 2,
          (e.touches[0].clientY + e.touches[1].clientY) / 2
        );
        initialPinchDistance = currentDistance;
      }
    });
  }

  getPinchDistance(touches) {
    const dx = touches[0].clientX - touches[1].clientX;
    const dy = touches[0].clientY - touches[1].clientY;
    return Math.sqrt(dx * dx + dy * dy);
  }

  handleCountryClick(countryElement) {
    const isoCode = countryElement.dataset.iso;
    if (!isoCode) return;

    const wasAdded = storage.toggleVisitedCountry(isoCode);
    this.updateCountryDisplay(countryElement, wasAdded);
    
    // Dispatch custom event for UI updates
    window.dispatchEvent(new CustomEvent('countryToggled', {
      detail: { isoCode, wasAdded, country: COUNTRIES[isoCode] }
    }));
  }

  updateCountryDisplay(countryElement, wasAdded) {
    if (wasAdded) {
      countryElement.classList.add('visited');
      countryElement.classList.add('pulse');
      setTimeout(() => countryElement.classList.remove('pulse'), 600);
    } else {
      countryElement.classList.remove('visited');
    }
  }

  updateVisitedCountries() {
    const visitedCountries = storage.getVisitedCountries();
    
    // Update all country elements
    this.svg.querySelectorAll('.country').forEach(country => {
      const isoCode = country.dataset.iso;
      if (visitedCountries.includes(isoCode)) {
        country.classList.add('visited');
      } else {
        country.classList.remove('visited');
      }
    });
  }

  pan(deltaX, deltaY) {
    const svgRect = this.svg.getBoundingClientRect();
    const svgWidth = svgRect.width;
    const svgHeight = svgRect.height;
    
    // Convert screen coordinates to SVG coordinates
    const svgDeltaX = (deltaX / svgWidth) * this.viewBox.width;
    const svgDeltaY = (deltaY / svgHeight) * this.viewBox.height;
    
    this.viewBox.x -= svgDeltaX;
    this.viewBox.y -= svgDeltaY;
    
    // Constrain panning
    this.constrainViewBox();
    this.updateViewBox();
  }

  zoom(scaleFactor, centerX, centerY) {
    const svgRect = this.svg.getBoundingClientRect();
    const svgWidth = svgRect.width;
    const svgHeight = svgRect.height;
    
    // Convert screen coordinates to SVG coordinates
    const svgCenterX = ((centerX - svgRect.left) / svgWidth) * this.viewBox.width + this.viewBox.x;
    const svgCenterY = ((centerY - svgRect.top) / svgHeight) * this.viewBox.height + this.viewBox.y;
    
    // Calculate new scale
    const newScale = this.scale * scaleFactor;
    
    // Limit zoom range
    if (newScale < 0.5 || newScale > 5) return;
    
    this.scale = newScale;
    
    // Calculate new viewBox to keep the center point fixed
    const newWidth = 1000 / this.scale;
    const newHeight = 500 / this.scale;
    
    this.viewBox.width = newWidth;
    this.viewBox.height = newHeight;
    this.viewBox.x = svgCenterX - (svgCenterX - this.viewBox.x) * scaleFactor;
    this.viewBox.y = svgCenterY - (svgCenterY - this.viewBox.y) * scaleFactor;
    
    this.constrainViewBox();
    this.updateViewBox();
  }

  constrainViewBox() {
    // Prevent panning outside the map bounds
    const minX = -100;
    const maxX = 1000 - this.viewBox.width + 100;
    const minY = -50;
    const maxY = 500 - this.viewBox.height + 50;
    
    this.viewBox.x = Math.max(minX, Math.min(maxX, this.viewBox.x));
    this.viewBox.y = Math.max(minY, Math.min(maxY, this.viewBox.y));
  }

  updateViewBox() {
    this.svg.setAttribute('viewBox', 
      `${this.viewBox.x} ${this.viewBox.y} ${this.viewBox.width} ${this.viewBox.height}`
    );
  }

  resetView() {
    this.scale = 1;
    this.viewBox = { x: 0, y: 0, width: 1000, height: 500 };
    this.updateViewBox();
  }

  // Find country by name (for AI feature)
  findCountryByName(name) {
    const normalizedName = name.toLowerCase().trim();
    
    for (const [isoCode, country] of Object.entries(COUNTRIES)) {
      if (country.name.toLowerCase() === normalizedName) {
        return isoCode;
      }
    }
    
    return null;
  }

  // Add multiple countries at once
  addCountries(isoCodes) {
    const addedCountries = [];
    
    isoCodes.forEach(isoCode => {
      if (storage.addVisitedCountry(isoCode)) {
        addedCountries.push(isoCode);
        
        // Update the map display
        const countryElement = this.svg.querySelector(`[data-iso="${isoCode}"]`);
        if (countryElement) {
          this.updateCountryDisplay(countryElement, true);
        }
      }
    });
    
    return addedCountries;
  }

  // Focus on a specific country
  focusOnCountry(isoCode) {
    const countryElement = this.svg.querySelector(`[data-iso="${isoCode}"]`);
    if (!countryElement) return;
    
    const bbox = countryElement.getBBox();
    const padding = 50;
    
    this.viewBox.x = bbox.x - padding;
    this.viewBox.y = bbox.y - padding;
    this.viewBox.width = bbox.width + (padding * 2);
    this.viewBox.height = bbox.height + (padding * 2);
    
    // Calculate scale to fit the country
    const svgRect = this.svg.getBoundingClientRect();
    const scaleX = svgRect.width / this.viewBox.width;
    const scaleY = svgRect.height / this.viewBox.height;
    this.scale = Math.min(scaleX, scaleY, 3); // Max zoom 3x
    
    // Adjust viewBox to maintain aspect ratio
    this.viewBox.width = 1000 / this.scale;
    this.viewBox.height = 500 / this.scale;
    
    // Center the country
    this.viewBox.x = bbox.x + (bbox.width / 2) - (this.viewBox.width / 2);
    this.viewBox.y = bbox.y + (bbox.height / 2) - (this.viewBox.height / 2);
    
    this.constrainViewBox();
    this.updateViewBox();
  }
}
