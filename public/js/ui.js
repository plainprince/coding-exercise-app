import { LANGUAGE_MAP } from './constants.js';
import { 
  tabs, 
  activeTab, 
  currentProblemId,
  saveState,
  panelSizes,
  setPanelSizes,
  getStoredSolutions
} from './state.js';
import { createMonacoEditor, updateLanguage } from './monaco.js';
import { runCode, fetchProblemDetails } from './api.js';
import { handleTabSelect, handleTabClose } from './tabs.js';

// Check if mobile
export function isMobile() {
  return window.innerWidth <= 768;
}

// Render header
export function renderHeader() {
  return `
    <div class="header-title">LeetCode Clone</div>
  `;
}

// Render tab bar
export function renderTabBar(boxId) {
  const boxTabs = tabs[boxId] || [];
  const hasRunButton = boxTabs.some(tab => tab.type === 'code');
  
  let html = '<div class="tab-list">';
  
  boxTabs.forEach(tab => {
    const isActive = activeTab[boxId] === tab.id;
    html += `
      <div class="tab ${isActive ? 'active' : ''}" 
           data-tab-id="${tab.id}"
           data-box-id="${boxId}">
        <span class="tab-title">${tab.title}</span>
      </div>
    `;
  });
  
  html += '</div>';
  
  if (hasRunButton) {
    html += '<button class="run-button" data-box-id="' + boxId + '">Run</button>';
  }
  
  return html;
}

// Setup result tab listeners
export function setupResultTabListeners(tabId) {
  const resultContent = document.querySelector(`[data-tab-content-id="${tabId}"]`);
  if (!resultContent) return;
  
  // Interactive test case tabs
  resultContent.querySelectorAll('.test-case-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const index = parseInt(btn.dataset.index);
      const tab = Object.values(tabs).flat().find(t => t.id === tabId);
      if (tab) {
        tab.selectedTestCase = index;
        updateResultView(tabId);
      }
    });
  });
}

export function updateResultView(tabId) {
  const container = document.querySelector(`[data-tab-content-id="${tabId}"]`);
  if (!container) return false;
  
  const tab = Object.values(tabs).flat().find(t => t.id === tabId);
  if (!tab) return false;
  
  const newHtml = renderResult(tab);
  container.outerHTML = newHtml;
  
  setupResultTabListeners(tabId);
  return true;
}

// Render tab content
export function renderTabContent(boxId) {
  const boxTabs = tabs[boxId] || [];
  const activeId = activeTab[boxId];
  const activeTabObj = boxTabs.find(t => t.id === activeId);
  
  if (!activeTabObj) {
    return '<div class="empty-container"><div class="empty-message">No tab selected</div></div>';
  }
  
  switch (activeTabObj.type) {
    case 'problem-list':
      return renderProblemList();
      
    case 'problem':
      return renderProblemDescription(activeTabObj);
      
    case 'code':
      return renderCodeEditor(activeTabObj);
      
    case 'solution-placeholder':
      return '<div class="empty-container"><div class="empty-message">No problem selected</div></div>';
      
    case 'result':
      return renderResult(activeTabObj);
      
    default:
      return '<div class="empty-container"><div class="empty-message">Unknown tab type</div></div>';
  }
}

// Render problem list
function renderProblemList() {
  return `
    <div class="problem-description">
      <div class="problem-content" id="problem-list-content">
        <h1>Loading problems...</h1>
      </div>
    </div>
  `;
}

// Render problem description
function renderProblemDescription(tab) {
  return `
    <div class="problem-description">
      <div class="problem-content" tabindex="0">
        ${tab.content || '<p>Loading problem...</p>'}
      </div>
    </div>
  `;
}

// Render code editor
function renderCodeEditor(tab) {
  const availableLanguages = tab.availableLanguages || ['javascript'];
  const currentLanguage = tab.language || availableLanguages[0];
  
  return `
    <div class="code-editor">
      <div class="editor-header">
        <select class="language-select" data-tab-id="${tab.id}">
          ${availableLanguages.map(lang => 
            `<option value="${lang}" ${lang === currentLanguage ? 'selected' : ''}>
              ${LANGUAGE_MAP[lang] || lang}
            </option>`
          ).join('')}
        </select>
      </div>
      <div class="monaco-wrapper">
        <div id="monaco-container-${tab.id}" class="monaco-container" style="height: 100%; width: 100%;"></div>
      </div>
    </div>
  `;
}

// Render result
function renderResult(tab) {
  // If no problem selected
  if (!currentProblemId) {
    return `
      <div class="empty-container">
        <div class="empty-message">No problem selected</div>
      </div>
    `;
  }

  // Interactive UI
  if (tab.isInteractive && tab.testResults) {
    return renderInteractiveResult(tab);
  }

  // Fallback
  const content = tab.isHtml ? tab.content : escapeHtml(tab.content || '');
  const className = tab.isError ? 'result-viewer error' : 'result-viewer';
  
  if (tab.isHtml) {
    return `
      <div class="${className} interactive" data-tab-content-id="${tab.id}" style="overflow-x: auto; max-width: 100%; box-sizing: border-box;">
        ${content}
      </div>
    `;
  } else {
    return `
      <div class="${className}">
        <pre class="result-content">${content}</pre>
      </div>
    `;
  }
}

function renderInteractiveResult(tab) {
  const { testResults, selectedTestCase = 0 } = tab;
  const currentCase = testResults[selectedTestCase] || {};
  const ansiUp = new AnsiUp();
  
  // Icons
  const icons = {
    passed: '<svg viewBox="0 0 24 24" width="14" height="14" stroke="#4caf50" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>',
    failed: '<svg viewBox="0 0 24 24" width="14" height="14" stroke="#f44336" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>',
    pending: '<svg viewBox="0 0 24 24" width="14" height="14" stroke="#666" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle></svg>'
  };

  // Tab bar
  let tabBarHtml = `<div class="test-case-tabs" style="display: flex; gap: 8px; overflow-x: auto; padding: 12px; border-bottom: 1px solid #3e3e42; margin-bottom: 12px;">`;
  
  testResults.forEach((result, index) => {
    let status = 'pending';
    if (result.passed === true) status = 'passed';
    else if (result.passed === false) status = 'failed';
    else if (result.status === 'pending') status = 'pending';
    
    const isActive = index === selectedTestCase;
    const bg = isActive ? '#37373d' : '#252526';
    const border = isActive ? '1px solid #007acc' : '1px solid transparent';
    
    tabBarHtml += `
      <button class="test-case-btn" data-index="${index}" style="
        display: flex; align-items: center; gap: 6px; padding: 6px 12px; 
        background: ${bg}; border: ${border}; border-radius: 4px; color: #ccc; 
        cursor: pointer; white-space: nowrap; font-size: 13px;">
        ${icons[status]}
        Case ${index + 1}
      </button>
    `;
  });
  tabBarHtml += `</div>`;

  // Content
  let contentHtml = `<div class="test-case-content" style="padding: 0 12px;">`;
  
  if (!currentCase.code && !currentCase.input && (!currentCase.status || currentCase.status === 'pending')) {
    contentHtml += `<div style="color: #888;">Not run yet</div>`;
  } else {
    // Runtime info
    if (currentCase.executionTimeMs !== undefined) {
      const runtime = currentCase.executionTimeMs < 0.1 ? '< 0.1' : currentCase.executionTimeMs.toFixed(2);
      contentHtml += `<div style="display: flex; gap: 16px; margin-bottom: 16px; font-size: 13px; color: #888;">`;
      contentHtml += `<div>Runtime: <span style="color: #d4d4d4;">${runtime} ms</span></div>`;
      
      if (tab.stats && tab.stats.memoryMB !== undefined) {
        contentHtml += `<div>Memory: <span style="color: #d4d4d4;">${tab.stats.memoryMB.toFixed(1)} MB</span></div>`;
      }
      
      contentHtml += `</div>`;
    }

    // Show input
    if (currentCase.code) {
       contentHtml += renderSection('Input', currentCase.code);
    } else if (currentCase.input !== undefined) {
       contentHtml += renderSection('Input', formatValue(currentCase.input));
    }

    // Show output/expected if available
    if (currentCase.actual !== undefined) {
      contentHtml += renderSection('Output', formatValue(currentCase.actual));
    } else if (currentCase.output !== undefined) {
      contentHtml += renderSection('Output', formatValue(currentCase.output));
    }
    
    if (currentCase.expected !== undefined) {
      contentHtml += renderSection('Expected', formatValue(currentCase.expected));
    }
    
    // Show console logs
    if (currentCase.logs) {
      const logsHtml = ansiUp.ansi_to_html(currentCase.logs);
      contentHtml += renderSection('Stdout', logsHtml, true);
    }
    
    // Show error
    if (currentCase.error) {
      contentHtml += `<div style="margin-bottom: 16px;">
        <div style="color: #f44336; font-size: 12px; margin-bottom: 4px;">Error</div>
        <pre style="background: #3a1e1e; padding: 8px; border-radius: 4px; overflow-x: auto; color: #f48771; font-family: 'Consolas', monospace;">${escapeHtml(currentCase.error)}</pre>
      </div>`;
    }
  }
  
  contentHtml += `</div>`;

  return `
    <div class="result-viewer interactive" data-tab-content-id="${tab.id}" style="display: flex; flex-direction: column; height: 100%;">
      ${tabBarHtml}
      <div style="flex: 1; overflow-y: auto;">
        ${contentHtml}
      </div>
    </div>
  `;
}

function renderSection(label, content, isHtml = false) {
  const inner = isHtml ? content : escapeHtml(String(content));
  return `
    <div style="margin-bottom: 16px;">
      <div style="color: #888; font-size: 12px; margin-bottom: 4px;">${label}</div>
      <pre style="background: #252526; padding: 8px; border-radius: 4px; overflow-x: auto; font-family: 'Consolas', monospace; color: #d4d4d4;">${inner}</pre>
    </div>
  `;
}

function formatValue(value) {
  if (typeof value === 'object') {
    try {
      return JSON.stringify(value, null, 2);
    } catch {
      return String(value);
    }
  }
  return String(value);
}

// Escape HTML
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// Render tab container
export function renderTabContainer(boxId) {
  const boxTabs = tabs[boxId] || [];
  const isEmpty = boxTabs.length === 0;
  
  if (isEmpty) {
    return `
      <div class="tab-container empty" id="tab-container-${boxId}">
        <div class="empty-container">
          <div class="empty-message">No tabs open</div>
        </div>
      </div>
    `;
  }
  
  return `
    <div class="tab-container" id="tab-container-${boxId}">
      <div class="tab-bar">
        ${renderTabBar(boxId)}
      </div>
      <div class="tab-content">
        ${renderTabContent(boxId)}
      </div>
    </div>
  `;
}

// Render resizable container
export function renderResizableContainer(container, direction, children) {
  const panels = [];
  
  children.forEach((child, index) => {
    const isLast = index === children.length - 1;
    const sizeStyle = direction === 'horizontal' 
      ? `width: ${child.width}%` 
      : `height: ${child.height}%`;
    
    panels.push(`
      <div class="resizable-panel" style="${sizeStyle}; flex: ${child.flex || '1'}">
        ${child.content}
      </div>
    `);
    
    if (!isLast && !isMobile()) {
      panels.push(`
        <div class="resizer ${direction}" 
             data-direction="${direction}"
             data-panel-index="${index}"></div>
      `);
    }
  });
  
  return `
    <div class="resizable-container ${direction}" 
         data-container-id="${container}">
      ${panels.join('')}
    </div>
  `;
}

// Main render function
export function render() {
  const app = document.getElementById('app');
  if (!app) return;
  
  const mobile = isMobile();
  
  if (mobile) {
    // Mobile layout - vertical stack
    app.innerHTML = `
      <div class="header">${renderHeader()}</div>
      <div class="container-layout" style="flex-direction: column;">
        <div class="mobile-panel" id="mobile-panel-1">
          ${renderTabContainer('box1')}
        </div>
        <div class="mobile-panel" id="mobile-panel-2">
          ${renderTabContainer('box2')}
        </div>
        <div class="mobile-panel" id="mobile-panel-3">
          ${renderTabContainer('box3')}
        </div>
      </div>
    `;
  } else {
    // Desktop layout - resizable panels
    const horizontalLayout = renderResizableContainer('main', 'horizontal', [
      {
        width: panelSizes.box1.width,
        content: renderTabContainer('box1')
      },
      {
        width: 100 - panelSizes.box1.width,
        content: renderResizableContainer('right', 'vertical', [
          {
            height: panelSizes.box2.height,
            content: renderTabContainer('box2')
          },
          {
            height: panelSizes.box3.height,
            content: renderTabContainer('box3')
          }
        ])
      }
    ]);
    
    app.innerHTML = `
      <div class="header">${renderHeader()}</div>
      <div class="container-layout">
        ${horizontalLayout}
      </div>
    `;
    
    // Setup resize handlers for desktop
    setupResizeHandlers();
  }
  
  // Setup event listeners
  setupEventListeners();
  
  // Initialize Monaco editors for code tabs
  Object.values(tabs).flat().forEach(async tab => {
    if (tab.type === 'code' && activeTab[Object.keys(tabs).find(boxId => tabs[boxId].includes(tab))] === tab.id) {
      const container = document.getElementById(`monaco-container-${tab.id}`);
      if (container) {
        // Check if editor exists and its DOM is still valid
        if (tab.editor && tab.editor.getDomNode && !document.contains(tab.editor.getDomNode())) {
          // Editor exists but DOM is gone, dispose it
          tab.editor.dispose();
          tab.editor = null;
        }
        
        if (!tab.editor) {
          // Use the code from the tab (which was restored from localStorage)
          // This ensures code persists across page reloads
          const codeToUse = tab.code || '';
          const editor = await createMonacoEditor(container, tab.language, codeToUse, tab.id);
          // createMonacoEditor sets tab.editor internally, but let's ensure it's set
          if (editor) {
            tab.editor = editor;
          }
        }
      }
    }
  });
  
  // Setup result tab listeners
  Object.values(tabs).flat().forEach(tab => {
    if (tab.type === 'result' && tab.isHtml) {
      setupResultTabListeners(tab.id);
    }
  });
  
  // Load problem list if needed
  const problemListContent = document.getElementById('problem-list-content');
  if (problemListContent) {
    loadProblemList();
  }
}

// Setup event listeners
function setupEventListeners() {
  // Tab clicks
  document.querySelectorAll('.tab').forEach(tab => {
    tab.addEventListener('click', () => {
      const tabId = tab.dataset.tabId;
      const boxId = tab.dataset.boxId;
      handleTabSelect(boxId, tabId);
    });
  });
  
  // Run buttons
  document.querySelectorAll('.run-button').forEach(button => {
    button.addEventListener('click', async () => {
      console.log('___DEBUG: Run button clicked');
      const boxId = button.dataset.boxId;
      console.log(`___DEBUG: boxId=${boxId}`);
      
      const codeTab = tabs[boxId].find(t => t.type === 'code');
      console.log('___DEBUG: Found code tab:', codeTab);
      
      if (codeTab) {
        console.log(`___DEBUG: Calling runCode for tabId=${codeTab.id}`);
        await runCode(codeTab.id, tabs);
      } else {
        console.error('___DEBUG: No code tab found in this box!');
      }
    });
  });
  
  // Language selects
  document.querySelectorAll('.language-select').forEach(select => {
    select.addEventListener('change', (e) => {
      const tabId = e.target.dataset.tabId;
      updateLanguage(tabId, e.target.value);
    });
  });
}

// Setup resize handlers
function setupResizeHandlers() {
  document.querySelectorAll('.resizer').forEach(resizer => {
    let isResizing = false;
    let startPos = 0;
    let startSize1 = 0;
    let startSize2 = 0;
    let panel1, panel2;
    
    resizer.addEventListener('mousedown', (e) => {
      isResizing = true;
      const direction = resizer.dataset.direction;
      const index = parseInt(resizer.dataset.panelIndex);
      
      panel1 = resizer.previousElementSibling;
      panel2 = resizer.nextElementSibling;
      
      if (direction === 'horizontal') {
        startPos = e.clientX;
        startSize1 = panel1.offsetWidth;
        startSize2 = panel2.offsetWidth;
      } else {
        startPos = e.clientY;
        startSize1 = panel1.offsetHeight;
        startSize2 = panel2.offsetHeight;
      }
      
      document.body.style.cursor = direction === 'horizontal' ? 'ew-resize' : 'ns-resize';
      e.preventDefault();
    });
    
    document.addEventListener('mousemove', (e) => {
      if (!isResizing) return;
      
      const direction = resizer.dataset.direction;
      const containerEl = resizer.parentElement;
      
      if (direction === 'horizontal') {
        const dx = e.clientX - startPos;
        const containerWidth = containerEl.offsetWidth;
        const newSize1 = ((startSize1 + dx) / containerWidth) * 100;
        const newSize2 = ((startSize2 - dx) / containerWidth) * 100;
        
        if (newSize1 > 20 && newSize2 > 20) {
          panel1.style.width = newSize1 + '%';
          panel2.style.width = newSize2 + '%';
          
          // Update state
          panelSizes.box1.width = newSize1;
        }
      } else {
        const dy = e.clientY - startPos;
        const containerHeight = containerEl.offsetHeight;
        const newSize1 = ((startSize1 + dy) / containerHeight) * 100;
        const newSize2 = ((startSize2 - dy) / containerHeight) * 100;
        
        if (newSize1 > 20 && newSize2 > 20) {
          panel1.style.height = newSize1 + '%';
          panel2.style.height = newSize2 + '%';
          
          // Update state
          panelSizes.box2.height = newSize1;
          panelSizes.box3.height = newSize2;
        }
      }
      
      saveState();
    });
    
    document.addEventListener('mouseup', () => {
      if (isResizing) {
        isResizing = false;
        document.body.style.cursor = '';
      }
    });
  });
}

// Load problem list
async function loadProblemList() {
  const { fetchProblems } = await import('./api.js');
  const problems = await fetchProblems();
  const content = document.getElementById('problem-list-content');
  
  if (!content) return;
  
  if (problems.length === 0) {
    content.innerHTML = '<h1>No problems available</h1>';
    return;
  }
  
  let html = '<h1>Problems</h1><div style="margin-top: 20px;">';
  
  problems.forEach(problem => {
    html += `
      <div class="problem-item" style="padding: 12px; margin-bottom: 8px; background: #252526; border-radius: 4px; cursor: pointer; transition: background 0.2s;"
           onclick="window.loadProblem(${problem.id})">
        <div style="font-weight: bold;">${problem.id}. ${problem.title}</div>
      </div>
    `;
  });
  
  html += '</div>';
  content.innerHTML = html;
  
  // Add hover effect
  content.querySelectorAll('.problem-item').forEach(item => {
    item.addEventListener('mouseenter', () => {
      item.style.background = '#37373d';
    });
    item.addEventListener('mouseleave', () => {
      item.style.background = '#252526';
    });
  });
}
