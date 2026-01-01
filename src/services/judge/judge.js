/**
 * Main Judge System
 * Coordinates language-specific judges for code execution with test cases
 */

import { executeCode } from '../codeExecutor.js';
import { wrapJavaScriptCode } from './javascriptJudge.js';
import { wrapPythonCode } from './pythonJudge.js';
import { wrapRubyCode } from './rubyJudge.js';
import { wrapCCode } from './cJudge.js';
import { wrapCppCode } from './cppJudge.js';

/**
 * Detect if code contains a solution function
 */
function hasSolutionFunction(code, language) {
  if (language === 'javascript' || language === 'js' || language === 'typescript' || language === 'ts') {
    return /function\s+solution\s*\(|const\s+solution\s*=|let\s+solution\s*=|var\s+solution\s*=|solution\s*[:=]\s*function/.test(code);
  } else if (language === 'python' || language === 'python3') {
    return /def\s+solution\s*\(/.test(code);
  } else if (language === 'ruby') {
    return /def\s+solution/.test(code);
  } else if (language === 'c' || language === 'cpp' || language === 'c++') {
    return /(int|void|char|float|double|bool|long|short|unsigned|vector|string)\s*\*?\s*solution\s*\(/.test(code);
  }
  return false;
}

/**
 * Transform test cases for language-specific syntax
 */
function transformTestCases(testCases, language) {
  if (!testCases || testCases.length === 0) return testCases;
  
  // Python uses True/False instead of true/false
  if (language === 'python' || language === 'python3') {
    return testCases.map(tc => {
      let transformed = tc.replace(/\.toBe\(/g, '.to_be(')
                          .replace(/\.toEqual\(/g, '.to_equal(')
                          .replace(/\btrue\b/g, 'True')
                          .replace(/\bfalse\b/g, 'False')
                          .replace(/;$/, ''); // Remove trailing semicolon
      return transformed;
    });
  }
  
  // Ruby doesn't need semicolons
  if (language === 'ruby') {
    return testCases.map(tc => tc.replace(/;$/, ''));
  }
  
  // C and C++ keep the same format for now
  return testCases;
}

/**
 * Wrap user code with judge system that calls solution function
 */
function wrapCodeWithJudge(userCode, testCases, language) {
  const hasSolution = hasSolutionFunction(userCode, language);
  
  // If no solution function and no test cases, just return the code
  if (!hasSolution && (!testCases || testCases.length === 0)) {
    return userCode;
  }
  
  // Transform test cases for the specific language
  const transformedTestCases = transformTestCases(testCases, language);
  
  // Create test runner code based on language
  if (language === 'javascript' || language === 'js' || language === 'typescript' || language === 'ts') {
    return wrapJavaScriptCode(userCode, transformedTestCases, hasSolution);
  } else if (language === 'python' || language === 'python3') {
    return wrapPythonCode(userCode, transformedTestCases, hasSolution);
  } else if (language === 'ruby') {
    return wrapRubyCode(userCode, transformedTestCases, hasSolution);
  } else if (language === 'c') {
    // Extract return type for C
    const match = userCode.match(/(int|void|char|float|double|bool|long|short|unsigned)\s*\*?\s*solution\s*\(/);
    const returnType = match ? match[1] : 'void';
    
    let formatSpecifier = '';
    if (returnType === 'int' || returnType === 'bool' || returnType === 'long' || returnType === 'short') formatSpecifier = '%d';
    else if (returnType === 'float' || returnType === 'double') formatSpecifier = '%f';
    else if (returnType === 'char') formatSpecifier = '%c';
    else if (returnType === 'unsigned') formatSpecifier = '%u';
    
    return wrapCCode(userCode, transformedTestCases, hasSolution, returnType, formatSpecifier);
  } else if (language === 'cpp' || language === 'c++') {
    // Extract return type for C++
    const match = userCode.match(/(int|void|char|float|double|bool|long|short|unsigned|vector|string)\s*\*?\s*solution\s*\(/);
    const returnType = match ? match[1] : 'void';
    
    return wrapCppCode(userCode, transformedTestCases, hasSolution, returnType);
  }
  
  // Fallback: For C/C++ without test cases, ALWAYS wrap in main for WASM/WASI
  if ((language === 'c' || language === 'cpp' || language === 'c++') && 
      (!testCases || testCases.length === 0)) {
    if (!userCode.includes('int main')) {
      const isCpp = language === 'cpp' || language === 'c++';
      const headers = isCpp 
        ? '#include <iostream>\n#include <vector>\n#include <string>\nusing namespace std;\n\n'
        : '#include <stdio.h>\n#include <stdlib.h>\n#include <stdbool.h>\n#include <string.h>\n\n';
      return `${headers}${userCode}\n\nint main() {\n  return 0;\n}\n`;
    }
  }
  
  return userCode;
}

/**
 * Execute code with judge system
 */
export async function judgeCode({ language, code, testCases = [] }) {
  // Wrap code with judge system (will auto-detect solution function)
  const wrappedCode = wrapCodeWithJudge(code, testCases || [], language);
  
  // Execute wrapped code
  const result = await executeCode({ language, code: wrappedCode, stdin: '' });
  
  return result;
}
