/**
 * Python Judge
 */

export function wrapPythonCode(userCode, testCases, hasSolution) {
  // If solution function exists but no test cases, just call it
  if (hasSolution && (!testCases || testCases.length === 0)) {
    return `
${userCode}

# Auto-call solution function
if 'solution' in globals() and callable(solution):
    result = solution()
    print('___SOLUTION_RESULT___', result)
`;
  }

  if (!testCases || testCases.length === 0) {
    return userCode;
  }
  
  return `
${userCode}

# Judge test runner
import json
import sys

results = []
current_logs = []

# Override print to capture output
original_print = print
def captured_print(*args, **kwargs):
    sep = kwargs.get('sep', ' ')
    output = sep.join(map(str, args))
    current_logs.append(output)
    # original_print(*args, **kwargs) # Optional: still print to stdout?

print = captured_print

class Expect:
    def __init__(self, actual):
        self.actual = actual
    
    def to_be(self, expected):
        passed = self.actual == expected
        return { 'passed': passed, 'actual': str(self.actual), 'expected': str(expected), 'type': 'toBe' }
    
    def toBe(self, expected):
        return self.to_be(expected)
    
    def to_equal(self, expected):
        passed = json.dumps(self.actual) == json.dumps(expected)
        return { 'passed': passed, 'actual': str(self.actual), 'expected': str(expected), 'type': 'toEqual' }
    
    def toEqual(self, expected):
        return self.to_equal(expected)

def expect(actual):
    return Expect(actual)

try:
${testCases.map((testCase, index) => `    # Test case ${index + 1}
    current_logs = []
    test_result = { 'passed': False, 'actual': None, 'expected': None }
    import time
    start_time = time.perf_counter()
    try:
        # We need to capture the result of the expression like 'expect(...).toBe(...)'
        # In Python, we can't easily assign the result of an expression statement if it's written as a statement.
        # But the test cases are strings like "expect(solution(1)).toBe(True)"
        # We can eval it? Or assume it returns a dict.
        # Let's wrap it in a variable assignment.
        res = ${testCase}
        if isinstance(res, dict):
            test_result = res
        else:
            test_result['passed'] = True # Assume passed if no return?
            
    except Exception as e:
        test_result['passed'] = False
        test_result['error'] = str(e)
    
    end_time = time.perf_counter()
    execution_time_ms = (end_time - start_time) * 1000
        
    results.append({
        'id': ${index + 1},
        'code': ${JSON.stringify(testCase)},
        'logs': '\\n'.join(current_logs),
        'passed': test_result.get('passed', False),
        'actual': test_result.get('actual'),
        'expected': test_result.get('expected'),
        'error': test_result.get('error'),
        'executionTimeMs': execution_time_ms
    })
`).join('\n')}
    
    # Output results as JSON
    original_print('___TEST_RESULTS___' + json.dumps(results))
    
    # Summary
    passed_count = sum(1 for r in results if r['passed'])
    original_print('\\n=== Test Results ===')
    for r in results:
        icon = '✓' if r['passed'] else '✗'
        original_print(f"{icon} Test {r['id']}")
    original_print(f"\\n{passed_count}/{len(results)} tests passed")

except Exception as e:
    original_print(f'Test execution error: {str(e)}')
    raise
`;
}
