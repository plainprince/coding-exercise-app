/**
 * JavaScript/TypeScript Judge
 */

export function wrapJavaScriptCode(userCode, testCases, hasSolution) {
  // If solution function exists but no test cases, just call it
  if (hasSolution && (!testCases || testCases.length === 0)) {
    return `
${userCode}

// Auto-call solution function
if (typeof solution === 'function') {
  const result = solution();
  console.log('___SOLUTION_RESULT___', result);
}
`;
  }

  if (!testCases || testCases.length === 0) {
    return userCode;
  }
  
  return `
${userCode}

// Judge test runner
(function() {
  const results = [];
  const originalLog = console.log;
  let currentLogs = [];
  
  // Polyfill performance.now() for sub-millisecond precision
  // This creates a synthetic high-resolution timer based on Date.now()
  if (typeof performance === 'undefined') {
    globalThis.performance = {};
  }
  if (typeof performance.now === 'undefined') {
    const loadTime = Date.now();
    performance.now = function() {
      return Date.now() - loadTime;
    };
  }
  
  // Override console.log to capture output per test case
  console.log = (...args) => {
    currentLogs.push(args.map(a => 
      typeof a === 'object' ? JSON.stringify(a) : String(a)
    ).join(' '));
  };

  const expect = (actual) => {
    return {
      toBe: (expected) => {
        const passed = actual === expected;
        return { passed, actual, expected, type: 'toBe' };
      },
      toEqual: (expected) => {
        const passed = JSON.stringify(actual) === JSON.stringify(expected);
        return { passed, actual, expected, type: 'toEqual' };
      },
      toBeTruthy: () => {
        const passed = !!actual;
        return { passed, actual, expected: 'truthy', type: 'toBeTruthy' };
      },
      toBeFalsy: () => {
        const passed = !actual;
        return { passed, actual, expected: 'falsy', type: 'toBeFalsy' };
      },
      toContain: (expected) => {
        const passed = Array.isArray(actual) && actual.includes(expected);
        return { passed, actual, expected, type: 'toContain' };
      },
      toBeGreaterThan: (expected) => {
        const passed = actual > expected;
        return { passed, actual, expected, type: 'toBeGreaterThan' };
      },
      toBeLessThan: (expected) => {
        const passed = actual < expected;
        return { passed, actual, expected, type: 'toBeLessThan' };
      }
    };
  };
  
  // Always use performance.now() now that we've polyfilled it
  const getTimeMs = () => performance.now();
  
  const testCases = [
    ${testCases.map(tc => JSON.stringify(tc)).join(',\n    ')}
  ];

  try {
    ${testCases.map((testCase, index) => `
    // Test case ${index + 1}
    {
      currentLogs = [];
      var startTime = getTimeMs();
      try {
        var result = ${testCase.replace(/;$/, '')};
        var endTime = getTimeMs();
        results.push({
          id: ${index + 1},
          code: ${JSON.stringify(testCase)},
          logs: currentLogs.join('\\n'),
          passed: result.passed,
          actual: result.actual,
          expected: result.expected,
          type: result.type,
          executionTimeMs: endTime - startTime
        });
      } catch (e) {
        var errorEndTime = getTimeMs();
        results.push({
          id: ${index + 1},
          code: ${JSON.stringify(testCase)},
          logs: currentLogs.join('\\n'),
          passed: false,
          error: e.message,
          actual: null,
          expected: null,
          executionTimeMs: errorEndTime - startTime
        });
      }
    }
    `).join('\n')}
    
    // Output results as JSON
    originalLog('___TEST_RESULTS___' + JSON.stringify(results));
    
    // Summary
    const passedCount = results.filter(r => r.passed).length;
    originalLog('\\n' + passedCount + '/' + results.length + ' tests passed');
    
  } catch (e) {
    originalLog('Test execution error: ' + e.message);
  }
})();
`;
}
