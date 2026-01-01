import { setAvailableRuntimes, availableRuntimes, activeTab } from './state.js';
import { updateResultView } from './ui.js';

// Fetch available runtimes
export async function fetchRuntimes() {
  try {
    const response = await fetch('/api/runtimes');
    const data = await response.json();
    if (data.languages) {
      setAvailableRuntimes(data.languages);
    }
  } catch (error) {
    console.error('Error fetching runtimes:', error);
    // Fallback to default languages if API fails
    setAvailableRuntimes(['javascript', 'typescript', 'python', 'python3', 'ruby', 'c', 'cpp']);
  }
}

// Fetch problems list
export async function fetchProblems() {
  try {
    const response = await fetch('/api/problems');
    return await response.json();
  } catch (error) {
    console.error('Error fetching problems:', error);
    return [];
  }
}

// Fetch problem details
export async function fetchProblemDetails(id) {
  try {
    const response = await fetch(`/api/problems/${id}`);
    const problem = await response.json();
    return problem;
  } catch (error) {
    console.error('Error fetching problem details:', error);
    return null;
  }
}

// Run code
export async function runCode(tabId, tabs) {
  console.log(`___DEBUG: runCode called for tabId=${tabId}`);
  const tab = Object.values(tabs).flat().find(t => t.id === tabId);
  
  if (!tab || tab.type !== 'code') {
    console.error('___DEBUG: Tab not found or not a code tab');
    return;
  }
  
  // ALWAYS get the latest code from the editor if it exists
  let code = '';
  if (tab.editor && typeof tab.editor.getValue === 'function') {
    code = tab.editor.getValue();
    console.log('___DEBUG: Got code from editor instance');
    tab.code = code; // Update the tab's code in memory
    
    // Also save to localStorage for persistence
    const { saveStoredSolution, currentProblemId } = await import('./state.js');
    if (currentProblemId && tab.language) {
      saveStoredSolution(currentProblemId, tab.language, code);
    }
  } else {
    console.warn('___DEBUG: Editor instance not found or invalid, using stored code');
    // Fallback to stored code if editor is not available
    code = tab.code || '';
  }
  
  if (!code) {
    console.error('___DEBUG: No code to run');
    return;
  }
  
  const language = tab.language || 'javascript';
  const problemId = tab.problemId;
  
  console.log(`___DEBUG: Preparing to send request. Language: ${language}, ProblemId: ${problemId}`);

  // Create or find result tab
  let resultTab = Object.values(tabs).flat().find(t => t.type === 'result');
  
  // ... (keeping existing resultTab creation logic, but omitting from search_replace to save space if it matches) ...
  // Wait, I need to include the surrounding code to match.
  
  if (!resultTab) {
    // Create new result tab in box3 if none exists
    resultTab = {
      id: `result-1`,
      type: 'result',
      title: 'Output',
      codeTabId: tabId,
      content: 'Running...',
      isError: false
    };
    tabs.box3.push(resultTab);
    
    // Ensure it's active if in box3
    if (!activeTab.box3) {
      activeTab.box3 = resultTab.id;
    }
  } else {
    // Reuse existing result tab
    resultTab.codeTabId = tabId;
    resultTab.content = 'Running...';
    resultTab.isError = false;
    
    // Reset test results to pending
    if (resultTab.testResults) {
      resultTab.testResults = resultTab.testResults.map((r, i) => ({ 
        status: 'pending', 
        passed: undefined,
        // Keep ID if exists, or use index
        id: r.id || (i + 1)
      }));
    }
    
    // Make sure the tab is active in its container
    const boxId = Object.keys(tabs).find(box => tabs[box].includes(resultTab));
    if (boxId) {
      activeTab[boxId] = resultTab.id;
    }
  }
  
  // Re-render to show "Running..." state
  if (!updateResultView(resultTab.id)) {
    if (window.render) window.render();
  }
  
  try {
    const requestBody = {
      language,
      code,
      useJudge: !!problemId
    };
    
    if (problemId) {
      requestBody.problemId = problemId;
    }

    console.log('___DEBUG: Sending fetch request to /api/execute', requestBody);
    
    const response = await fetch('/api/execute', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(requestBody)
    });
    
    console.log(`___DEBUG: Response status: ${response.status}`);
    const result = await response.json();
    console.log('___DEBUG: Response data:', result);
    
    // Parse raw output for test results
    if (!result.testResults && (result.tty || result.stdout)) {
      const output = result.tty || result.stdout || '';
      const match = output.match(/___TEST_RESULTS___(.*)/);
      if (match && match[1]) {
        try {
          result.testResults = JSON.parse(match[1]);
        } catch (e) {
          console.error('Failed to parse test results', e);
        }
      }
    }
    
    if (result.error) {
      resultTab.content = result.error;
      resultTab.isError = true;
      resultTab.isInteractive = false;
    } else if (result.testResults) {
      resultTab.testResults = result.testResults;
      resultTab.stats = {
        memoryMB: result.memoryMB,
        cpuTimeMs: result.cpuTimeMs
      };
      resultTab.isInteractive = true;
      resultTab.isError = false;
      // Keep selected test case if it exists, otherwise default to 0
      if (typeof resultTab.selectedTestCase === 'undefined') {
        resultTab.selectedTestCase = 0;
      }
    } else if (result.tty) {
      // Convert ANSI colors to HTML
      const ansiUp = new AnsiUp();
      const html = ansiUp.ansi_to_html(result.tty);
      resultTab.content = html;
      resultTab.isHtml = true;
      resultTab.isError = result.exitCode !== 0;
    } else {
      resultTab.content = 'No output';
      resultTab.isError = false;
    }
  } catch (error) {
    console.error('___DEBUG: Fetch error:', error);
    resultTab.content = `Error: ${error.message}`;
    resultTab.isError = true;
  }
  
  // Re-render to show results
  if (!updateResultView(resultTab.id)) {
    if (window.render) window.render();
  }
}
