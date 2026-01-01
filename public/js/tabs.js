import { 
  tabs, 
  activeTab, 
  setActiveTab,
  saveState,
  setCurrentProblemId,
  getStoredSolutions
} from './state.js';
import { fetchProblemDetails } from './api.js';
import { render } from './ui.js';

// Handle tab close
export function handleTabClose(boxId, tabId) {
  const index = tabs[boxId].findIndex(t => t.id === tabId);
  if (index === -1) return;
  
  tabs[boxId].splice(index, 1);
  
  // Update active tab if needed
  if (activeTab[boxId] === tabId) {
    activeTab[boxId] = tabs[boxId].length > 0 ? tabs[boxId][0].id : null;
  }
  
  saveState();
  render();
}

// Handle tab update
export function handleTabUpdate(boxId, tabId, updates) {
  const tab = tabs[boxId].find(t => t.id === tabId);
  if (!tab) return;
  
  Object.assign(tab, updates);
  saveState();
  render();
}

// Handle tab select
export function handleTabSelect(boxId, tabId) {
  // Check if this is the problem-list tab
  const tab = tabs[boxId].find(t => t.id === tabId);
  if (tab && tab.id === 'problem-list') {
    // If problem-list tab already exists in another box, remove it
    Object.keys(tabs).forEach(otherBoxId => {
      if (otherBoxId !== boxId) {
        const existingIndex = tabs[otherBoxId].findIndex(t => t.id === 'problem-list');
        if (existingIndex !== -1) {
          tabs[otherBoxId].splice(existingIndex, 1);
          if (activeTab[otherBoxId] === 'problem-list') {
            activeTab[otherBoxId] = tabs[otherBoxId].length > 0 ? tabs[otherBoxId][0].id : null;
          }
        }
      }
    });
    
    // Clear current problem ID
    setCurrentProblemId(null);
    
    // Reset tabs in other boxes
    Object.keys(tabs).forEach(otherBoxId => {
      // Remove problem description tabs
      tabs[otherBoxId] = tabs[otherBoxId].filter(t => t.type !== 'problem');
      
      // Convert code tabs to placeholder
      tabs[otherBoxId].forEach(t => {
        if (t.type === 'code') {
          t.type = 'solution-placeholder';
          t.title = 'Solution';
          t.content = 'No problem selected';
          delete t.editor; // Remove editor reference
        }
      });
      
      // Reset result tabs
      tabs[otherBoxId].forEach(t => {
        if (t.type === 'result') {
          t.testResults = null;
          t.content = 'No problem selected';
          t.isInteractive = false;
        }
      });

      // Update active tab if needed
      if (tabs[otherBoxId].length > 0 && !tabs[otherBoxId].find(t => t.id === activeTab[otherBoxId])) {
        activeTab[otherBoxId] = tabs[otherBoxId][0].id;
      } else if (tabs[otherBoxId].length === 0) {
        activeTab[otherBoxId] = null;
      }
    });
  }
  
  activeTab[boxId] = tabId;
  saveState();
  render();
}

// Load problem
export async function loadProblem(id) {
  // Check if problem tab already exists
  const existingTab = Object.values(tabs).flat().find(t => 
    t.type === 'problem' && t.problemId === id
  );
  
  if (existingTab) {
    // Just activate the existing tab
    const boxId = Object.keys(tabs).find(boxId => 
      tabs[boxId].includes(existingTab)
    );
    if (boxId) {
      activeTab[boxId] = existingTab.id;
      saveState();
      render();
      return;
    }
  }
  
  const problem = await fetchProblemDetails(id);
  if (!problem) return;
  
  setCurrentProblemId(id);
  
  // Parse and render markdown description
  const descriptionHtml = marked.parse(problem.description || '');
  
  // Remove any existing problem tabs in box1
  tabs.box1 = tabs.box1.filter(t => t.type !== 'problem');
  
  // Create problem description tab
  const problemTab = {
    id: `problem-${id}`,
    type: 'problem',
    title: problem.title,
    problemId: id,
    content: descriptionHtml
  };
  
  tabs.box1.push(problemTab);
  activeTab.box1 = problemTab.id;
  
  // Check if we already have a code tab for this problem
  const existingCodeTab = Object.values(tabs).flat().find(t => 
    t.type === 'code' && t.problemId === id
  );
  
  let codeTab;
  if (existingCodeTab) {
    // Use existing code tab (preserves current code)
    codeTab = existingCodeTab;
    // Update available languages from problem
    codeTab.availableLanguages = problem.supportedLanguages || ['javascript'];
  } else {
    // Create new code editor tab with the selected language's starter code
    const availableLanguages = problem.supportedLanguages || ['javascript'];
    const defaultLanguage = availableLanguages[0];
    const storedSolutions = getStoredSolutions();
    const savedCode = storedSolutions[id]?.[defaultLanguage];
    const starterCode = savedCode || problem.starterCode?.[defaultLanguage] || '';
    
    codeTab = {
      id: `code-${id}`,
      type: 'code',
      title: 'Solution',
      problemId: id,
      language: defaultLanguage,
      availableLanguages: availableLanguages,
      code: starterCode
    };
  }
  
  // Remove any existing code tabs in box2 (unless it's the same tab)
  tabs.box2 = tabs.box2.filter(t => t.id === codeTab.id || (t.type !== 'code' && t.type !== 'solution-placeholder'));
  
  // Add the code tab if it's not already there
  if (!tabs.box2.find(t => t.id === codeTab.id)) {
    tabs.box2.push(codeTab);
  }
  activeTab.box2 = codeTab.id;
  
  // Initialize result tab
  let resultTab = Object.values(tabs).flat().find(t => t.type === 'result');
  const testCaseCount = problem.testCases ? problem.testCases.length : 0;
  
  if (!resultTab) {
    resultTab = {
      id: `result-1`,
      type: 'result',
      title: 'Output',
      codeTabId: codeTab.id,
      content: '',
      isError: false,
      isInteractive: true,
      testResults: Array(testCaseCount).fill({ status: 'pending' }),
      selectedTestCase: 0
    };
    tabs.box3.push(resultTab);
  } else {
    resultTab.codeTabId = codeTab.id;
    resultTab.testResults = Array(testCaseCount).fill({ status: 'pending' });
    resultTab.selectedTestCase = 0;
    resultTab.isInteractive = true;
    resultTab.content = '';
    resultTab.isError = false;
  }
  
  // Ensure result tab is visible if in box3
  if (tabs.box3.includes(resultTab)) {
    activeTab.box3 = resultTab.id;
  }
  
  saveState();
  render();
}

// Make loadProblem available globally for onclick handlers
window.loadProblem = loadProblem;
