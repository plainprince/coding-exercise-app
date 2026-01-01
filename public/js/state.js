import { STORAGE_KEY, PANEL_SIZE_KEY, SOLUTIONS_KEY, CURRENT_PROBLEM_KEY, ACTIVE_TAB_KEY } from './constants.js';

// Application state
export let tabs = {
  box1: [],
  box2: [],
  box3: []
};

export let panelSizes = {
  box1: { width: 33, height: 50 },
  box2: { width: 34, height: 50 },
  box3: { width: 33, height: 50 }
};

export let activeTab = {
  box1: null,
  box2: null,
  box3: null
};

export let currentProblemId = null;
export let monacoEditor = null;
export let monacoInstance = null;
export let availableRuntimes = [];

// State setters (needed for module exports)
export function setTabs(newTabs) {
  tabs = newTabs;
}

export function setPanelSizes(newSizes) {
  panelSizes = newSizes;
}

export function setActiveTab(newActiveTab) {
  activeTab = newActiveTab;
}

export function setCurrentProblemId(id) {
  currentProblemId = id;
}

export function setMonacoEditor(editor) {
  monacoEditor = editor;
}

export function setMonacoInstance(instance) {
  monacoInstance = instance;
}

export function setAvailableRuntimes(runtimes) {
  availableRuntimes = runtimes;
}

// Load state from localStorage
export function loadState() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      
      // Clean up any duplicate tabs
      Object.keys(parsed).forEach(boxId => {
        if (Array.isArray(parsed[boxId])) {
          const seen = new Set();
          parsed[boxId] = parsed[boxId].filter(tab => {
            const key = `${tab.type}-${tab.problemId || tab.id}`;
            if (seen.has(key)) {
              return false;
            }
            seen.add(key);
            return true;
          });
        }
      });
      
      tabs = parsed;
      
      // Ensure activeTab is set correctly
      Object.keys(tabs).forEach(boxId => {
        if (tabs[boxId].length > 0 && !activeTab[boxId]) {
          activeTab[boxId] = tabs[boxId][0].id;
        }
      });
    }
    
    const savedSizes = localStorage.getItem(PANEL_SIZE_KEY);
    if (savedSizes) {
      const parsed = JSON.parse(savedSizes);
      // Ensure all required properties exist
      panelSizes = {
        box1: parsed.box1 || { width: 33, height: 50 },
        box2: parsed.box2 || { width: 34, height: 50 },
        box3: parsed.box3 || { width: 33, height: 50 }
      };
    }
    
    const savedActiveTab = localStorage.getItem(ACTIVE_TAB_KEY);
    if (savedActiveTab) {
      activeTab = JSON.parse(savedActiveTab);
    }
    
    const savedProblemId = localStorage.getItem(CURRENT_PROBLEM_KEY);
    if (savedProblemId) {
      currentProblemId = savedProblemId;
    }
    
    // Check if problem-list tab exists in any box
    let problemListExists = false;
    Object.keys(tabs).forEach(boxId => {
      if (tabs[boxId].some(tab => tab.id === 'problem-list')) {
        problemListExists = true;
      }
    });
    
    // If it doesn't exist, add it to box1
    if (!problemListExists) {
      tabs.box1.unshift({
        id: 'problem-list',
        type: 'problem-list',
        title: 'Problems',
        content: ''
      });
      
      if (!activeTab.box1) {
        activeTab.box1 = 'problem-list';
      }
    }
  } catch (error) {
    console.error('Error loading state:', error);
  }
}

// Save state to localStorage
export function saveState() {
  // Create a clean copy of tabs without circular references (editor instances)
  const cleanTabs = {};
  Object.keys(tabs).forEach(boxId => {
    cleanTabs[boxId] = tabs[boxId].map(tab => {
      // Destructure to exclude editor
      const { editor, ...rest } = tab;
      return rest;
    });
  });

  localStorage.setItem(STORAGE_KEY, JSON.stringify(cleanTabs));
  localStorage.setItem(PANEL_SIZE_KEY, JSON.stringify(panelSizes));
  localStorage.setItem(ACTIVE_TAB_KEY, JSON.stringify(activeTab));
  if (currentProblemId) {
    localStorage.setItem(CURRENT_PROBLEM_KEY, currentProblemId);
  }
}

// Solution storage
export function getStoredSolutions() {
  const stored = localStorage.getItem(SOLUTIONS_KEY);
  return stored ? JSON.parse(stored) : {};
}

export function saveStoredSolution(problemId, language, code) {
  const solutions = getStoredSolutions();
  if (!solutions[problemId]) {
    solutions[problemId] = {};
  }
  solutions[problemId][language] = code;
  localStorage.setItem(SOLUTIONS_KEY, JSON.stringify(solutions));
}
