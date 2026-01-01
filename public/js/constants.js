// Default code templates for each language
export const DEFAULT_CODE = {
  javascript: 'function solution() {\n  // Write your code here\n}',
  typescript: 'function solution(): void {\n  // Write your code here\n}',
  python: 'def solution():\n    # Write your code here\n    pass',
  python3: 'def solution():\n    # Write your code here\n    pass',
  ruby: 'def solution\n  # Write your code here\nend',
  c: '#include <stdio.h>\n\nvoid solution() {\n    // Write your code here\n}',
  cpp: '#include <iostream>\nusing namespace std;\n\nvoid solution() {\n    // Write your code here\n}'
};

export function getDefaultCode(language) {
  return DEFAULT_CODE[language] || DEFAULT_CODE.javascript;
}

// Language display names
export const LANGUAGE_MAP = {
  javascript: 'JavaScript',
  typescript: 'TypeScript',
  python: 'Python',
  python3: 'Python3',
  ruby: 'Ruby',
  c: 'C',
  cpp: 'C++'
};

// Language to Monaco language mapping
export const MONACO_LANGUAGE_MAP = {
  javascript: 'javascript',
  typescript: 'typescript',
  python: 'python',
  python3: 'python',
  ruby: 'ruby',
  c: 'c',
  cpp: 'cpp'
};

// Storage keys
export const STORAGE_KEY = 'leetcode-tab-arrangement';
export const PANEL_SIZE_KEY = 'leetcode-panel-sizes';
export const SOLUTIONS_KEY = 'leetcode-solutions';
export const CURRENT_PROBLEM_KEY = 'leetcode-current-problem';
export const ACTIVE_TAB_KEY = 'leetcode-active-tab';
