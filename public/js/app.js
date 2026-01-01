import { loadState, saveState, currentProblemId, tabs } from './state.js';
import { fetchRuntimes } from './api.js';
import { render } from './ui.js';
import { loadProblem } from './tabs.js';

// Debounce helper
function debounce(func, wait) {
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

// Initialize the application
async function init() {
  // Load saved state
  loadState();
  
  // Fetch available runtimes
  await fetchRuntimes();
  
  // Initial render
  render();
  
  // Load current problem if exists
  if (currentProblemId) {
    const problemTabExists = Object.values(tabs).flat().some(t => 
      t.type === 'problem' && t.problemId === currentProblemId
    );
    
    if (!problemTabExists) {
      await loadProblem(currentProblemId);
    }
  }
  
  // Setup window resize handler
  let resizeTimeout;
  let lastWidth = window.innerWidth;
  
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimeout);
    resizeTimeout = setTimeout(() => {
      const currentWidth = window.innerWidth;
      const wasMobile = lastWidth <= 768;
      const isMobile = currentWidth <= 768;
      
      // Only re-render if crossing the mobile/desktop boundary
      if (wasMobile !== isMobile) {
        render();
      }
      
      lastWidth = currentWidth;
    }, 200);
  });
  
  // Save state before unload
  window.addEventListener('beforeunload', saveState);
}

// Make render globally available for other modules
window.render = render;

// Start the application when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
