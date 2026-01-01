import { getDefaultCode, MONACO_LANGUAGE_MAP } from './constants.js';
import { 
  monacoEditor, 
  monacoInstance, 
  setMonacoEditor, 
  setMonacoInstance,
  saveStoredSolution,
  getStoredSolutions,
  currentProblemId,
  tabs,
  saveState
} from './state.js';
import { fetchProblemDetails } from './api.js';

let monacoLoading = false;

export function initMonaco() {
  if (monacoInstance) return Promise.resolve(monacoInstance);
  if (monacoLoading) {
    // Wait for existing load
    return new Promise((resolve) => {
      const checkInterval = setInterval(() => {
        if (monacoInstance) {
          clearInterval(checkInterval);
          resolve(monacoInstance);
        }
      }, 100);
    });
  }
  
  return new Promise((resolve) => {
    if (window.monaco && window.monaco.editor) {
      setMonacoInstance(window.monaco);
      configureMonaco();
      resolve(monacoInstance);
      return;
    }
    
    monacoLoading = true;
    
    // Load require.js first
    const requireScript = document.createElement('script');
    requireScript.src = 'https://cdn.jsdelivr.net/npm/requirejs@2.3.6/require.js';
    requireScript.onload = () => {
      // Configure and load Monaco
      window.require.config({ paths: { vs: 'https://cdn.jsdelivr.net/npm/monaco-editor@0.55.1/min/vs' } });
      window.require(['vs/editor/editor.main'], () => {
        setMonacoInstance(window.monaco);
        configureMonaco();
        monacoLoading = false;
        resolve(window.monaco);
      });
    };
    document.head.appendChild(requireScript);
  });
}

function configureMonaco() {
  const monaco = window.monaco;
  if (!monaco) return;
  
  // Configure JavaScript/TypeScript with ES2022 libs for modern features
  const compilerOptions = {
    target: monaco.languages.typescript.ScriptTarget.ES2022,
    allowNonTsExtensions: true,
    moduleResolution: monaco.languages.typescript.ModuleResolutionKind.NodeJs,
    module: monaco.languages.typescript.ModuleKind.ESNext,
    lib: ['ES2022', 'DOM'],
    strict: false,
    strictNullChecks: false,
    strictFunctionTypes: false,
    strictBindCallApply: false,
    strictPropertyInitialization: false,
    noImplicitAny: false,
    noImplicitThis: false,
    alwaysStrict: false
  };

  monaco.languages.typescript.javascriptDefaults.setCompilerOptions(compilerOptions);
  monaco.languages.typescript.typescriptDefaults.setCompilerOptions(compilerOptions);

  // Enable semantic validation but suppress specific warnings
  const diagnosticOptions = {
    noSemanticValidation: false,
    noSyntaxValidation: false,
    diagnosticCodesToIgnore: [
      80001, 80004, 7044, 6133, 6192, 6196, 6198, 6199, 6138,
      1375, 1378, 2552, 2304, 2339, 2551, 2769, 2403
    ]
  };

  monaco.languages.typescript.javascriptDefaults.setDiagnosticsOptions(diagnosticOptions);
  monaco.languages.typescript.typescriptDefaults.setDiagnosticsOptions(diagnosticOptions);

  // Add type definitions for built-in JavaScript objects
  const builtInLibs = `
declare var console: {
  log(...data: any[]): void;
  error(...data: any[]): void;
  warn(...data: any[]): void;
  info(...data: any[]): void;
  debug(...data: any[]): void;
  trace(...data: any[]): void;
  dir(obj: any, options?: any): void;
  time(label?: string): void;
  timeEnd(label?: string): void;
  assert(condition?: boolean, ...data: any[]): void;
  clear(): void;
  count(label?: string): void;
  countReset(label?: string): void;
  group(...label: any[]): void;
  groupEnd(): void;
  table(tabularData: any, properties?: string[]): void;
};

declare var Date: {
  new(): Date;
  new(value: number | string): Date;
  new(year: number, month: number, date?: number, hours?: number, minutes?: number, seconds?: number, ms?: number): Date;
  (): string;
  readonly prototype: Date;
  parse(s: string): number;
  UTC(year: number, month: number, date?: number, hours?: number, minutes?: number, seconds?: number, ms?: number): number;
  now(): number;
};

interface Date {
  toString(): string;
  toDateString(): string;
  toTimeString(): string;
  toLocaleString(): string;
  toLocaleDateString(): string;
  toLocaleTimeString(): string;
  valueOf(): number;
  getTime(): number;
  getFullYear(): number;
  getUTCFullYear(): number;
  getMonth(): number;
  getUTCMonth(): number;
  getDate(): number;
  getUTCDate(): number;
  getDay(): number;
  getUTCDay(): number;
  getHours(): number;
  getUTCHours(): number;
  getMinutes(): number;
  getUTCMinutes(): number;
  getSeconds(): number;
  getUTCSeconds(): number;
  getMilliseconds(): number;
  getUTCMilliseconds(): number;
  getTimezoneOffset(): number;
  setTime(time: number): number;
  setMilliseconds(ms: number): number;
  setUTCMilliseconds(ms: number): number;
  setSeconds(sec: number, ms?: number): number;
  setUTCSeconds(sec: number, ms?: number): number;
  setMinutes(min: number, sec?: number, ms?: number): number;
  setUTCMinutes(min: number, sec?: number, ms?: number): number;
  setHours(hours: number, min?: number, sec?: number, ms?: number): number;
  setUTCHours(hours: number, min?: number, sec?: number, ms?: number): number;
  setDate(date: number): number;
  setUTCDate(date: number): number;
  setMonth(month: number, date?: number): number;
  setUTCMonth(month: number, date?: number): number;
  setFullYear(year: number, month?: number, date?: number): number;
  setUTCFullYear(year: number, month?: number, date?: number): number;
  toUTCString(): string;
  toISOString(): string;
  toJSON(key?: any): string;
}

declare namespace performance {
  function now(): number;
}

declare var performance: {
  now(): number;
};

declare var Math: {
  readonly E: number;
  readonly LN10: number;
  readonly LN2: number;
  readonly LOG2E: number;
  readonly LOG10E: number;
  readonly PI: number;
  readonly SQRT1_2: number;
  readonly SQRT2: number;
  abs(x: number): number;
  acos(x: number): number;
  asin(x: number): number;
  atan(x: number): number;
  atan2(y: number, x: number): number;
  ceil(x: number): number;
  cos(x: number): number;
  exp(x: number): number;
  floor(x: number): number;
  log(x: number): number;
  max(...values: number[]): number;
  min(...values: number[]): number;
  pow(x: number, y: number): number;
  random(): number;
  round(x: number): number;
  sin(x: number): number;
  sqrt(x: number): number;
  tan(x: number): number;
};`;
  
  monaco.languages.typescript.javascriptDefaults.setExtraLibs([
    { content: builtInLibs, filePath: 'file:///builtins.d.ts' }
  ]);
  monaco.languages.typescript.typescriptDefaults.setExtraLibs([
    { content: builtInLibs, filePath: 'file:///builtins.d.ts' }
  ]);
}

// Create Monaco Editor
export function createMonacoEditor(container, language, code, tabId = null) {
  // Ensure we have valid code
  const codeToUse = code || getDefaultCode(language) || '';
  const monacoLanguage = MONACO_LANGUAGE_MAP[language] || 'javascript';
  
  return initMonaco().then(() => {
    // Don't dispose the global monacoEditor here as it might be used by other tabs
    // Each tab should manage its own editor lifecycle
    
    const isMobile = window.innerWidth <= 768;
    
    const editor = window.monaco.editor.create(container, {
      value: codeToUse,
      language: monacoLanguage,
      theme: 'vs-dark',
      automaticLayout: true,
      minimap: { enabled: false },
      fontSize: isMobile ? 13 : 14,
      lineHeight: isMobile ? 18 : 20,
      wordWrap: 'on',
      scrollBeyondLastLine: false,
      renderWhitespace: 'selection',
      suggestOnTriggerCharacters: true,
      quickSuggestions: {
        other: true,
        comments: false,
        strings: false
      },
      parameterHints: {
        enabled: true
      },
      folding: true,
      bracketPairColorization: {
        enabled: true
      },
      formatOnType: true,
      formatOnPaste: false,
      tabSize: 4,
      insertSpaces: true,
      detectIndentation: false,
      trimAutoWhitespace: true,
      scrollbar: {
        alwaysConsumeMouseWheel: false,
        vertical: 'auto',
        horizontal: 'auto',
        verticalScrollbarSize: 10,
        horizontalScrollbarSize: 10
      },
      // Mobile-specific options
      ...(isMobile && {
        dragAndDrop: false,
        cursorSurroundingLines: 2,
        cursorBlinking: 'smooth'
      })
    });
    
    setMonacoEditor(editor);
    
    // If tabId is provided, find and update the tab
    if (tabId) {
      const tab = Object.values(tabs).flat().find(t => t.id === tabId);
      if (tab) {
        tab.editor = editor;
      }
    }
    
    // Add change listener to save code
    editor.onDidChangeModelContent(() => {
      const currentTab = Object.values(tabs).flat().find(t => 
        t.type === 'code' && t.editor === editor
      );
      
      if (currentTab) {
        currentTab.code = editor.getValue();
        if (currentProblemId && currentTab.language) {
          saveStoredSolution(currentProblemId, currentTab.language, editor.getValue());
        }
        // Save state to persist the code
        saveState();
      }
    });
    
    // Format on save (Ctrl/Cmd+S)
    editor.addAction({
      id: 'format-on-save',
      label: 'Format Document',
      keybindings: [
        window.monaco.KeyMod.CtrlCmd | window.monaco.KeyCode.KeyS
      ],
      run: function(ed) {
        ed.getAction('editor.action.formatDocument').run();
        // Save the current code
        const currentTab = Object.values(tabs).flat().find(t => 
          t.type === 'code' && t.editor === ed
        );
        
        if (currentTab) {
          currentTab.code = ed.getValue();
          if (currentProblemId && currentTab.language) {
            saveStoredSolution(currentProblemId, currentTab.language, ed.getValue());
          }
          // Save state to persist the code
          saveState();
        }
        return null;
      }
    });
    
    return editor;
  });
}

export function updateCodeContent(tabId, content) {
  const tab = Object.values(tabs).flat().find(t => t.id === tabId);
  if (!tab || tab.type !== 'code') return;
  
  tab.code = content;
  if (tab.editor) {
    tab.editor.setValue(content);
  }
  
  if (currentProblemId && tab.language) {
    saveStoredSolution(currentProblemId, tab.language, content);
  }
}

export function updateLanguage(tabId, language) {
  const tab = Object.values(tabs).flat().find(t => t.id === tabId);
  if (!tab || tab.type !== 'code') return;
  
  const oldLanguage = tab.language;
  
  // Save current code for the old language
  if (currentProblemId && oldLanguage && tab.editor) {
    saveStoredSolution(currentProblemId, oldLanguage, tab.editor.getValue());
  }
  
  tab.language = language;
  
  // Load saved code for the new language
  if (currentProblemId) {
    const storedSolutions = getStoredSolutions();
    const savedCode = storedSolutions[currentProblemId]?.[language];
    
    // If we have saved code for this language, use it
    if (savedCode !== undefined) {
      tab.code = savedCode;
      if (tab.editor) {
        tab.editor.setValue(savedCode);
      }
    } else {
      // Otherwise, get the starter code for this language
      fetchProblemDetails(currentProblemId).then(problem => {
        if (problem && problem.starterCode) {
          const starterCode = problem.starterCode[language] || '';
          tab.code = starterCode;
          if (tab.editor) {
            tab.editor.setValue(starterCode);
          }
        }
      });
    }
  }
  
  // Update the editor language
  if (tab.editor) {
    const monacoLanguage = MONACO_LANGUAGE_MAP[language] || 'javascript';
    window.monaco.editor.setModelLanguage(tab.editor.getModel(), monacoLanguage);
  }
  
  // Save state to persist the language change
  saveState();
}
