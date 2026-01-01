/**
 * Ruby Judge
 */

export function wrapRubyCode(userCode, testCases, hasSolution) {
  // If solution function exists but no test cases, just call it
  if (hasSolution && (!testCases || testCases.length === 0)) {
    return `${userCode}\n\n# Auto-call solution function\nif defined?(solution)\n  result = solution\n  puts "___SOLUTION_RESULT___#{result}"\nend\n`;
  }

  if (!testCases || testCases.length === 0) {
    return userCode;
  }

  return `${userCode}

# Ruby test runner
require 'json'

results = []
current_logs = []

# Override puts to capture output
original_puts = method(:puts)
define_method(:puts) do |*args|
  current_logs << args.join(' ')
end

class Expect
  def initialize(actual)
    @actual = actual
  end
  
  def toBe(expected)
    passed = @actual == expected
    { passed: passed, actual: @actual.to_s, expected: expected.to_s, type: 'toBe' }
  end
  
  def toEqual(expected)
    passed = @actual.to_json == expected.to_json
    { passed: passed, actual: @actual.to_s, expected: expected.to_s, type: 'toEqual' }
  end
end

def expect(actual)
  Expect.new(actual)
end

begin
${testCases.map((testCase, index) => {
  // Remove semicolon if present at the end
  const cleanTestCase = testCase.replace(/;$/, '');
  
  return `  # Test case ${index + 1}
  current_logs = []
  start_time = Time.now
  begin
    res = ${cleanTestCase}
    end_time = Time.now
    execution_time_ms = ((end_time - start_time) * 1000).round(3)
    
    results << {
      id: ${index + 1},
      code: ${JSON.stringify(testCase)},
      logs: current_logs.join("\\n"),
      passed: res[:passed],
      actual: res[:actual],
      expected: res[:expected],
      type: res[:type],
      executionTimeMs: execution_time_ms
    }
  rescue => e
    end_time = Time.now
    execution_time_ms = ((end_time - start_time) * 1000).round(3)
    
    results << {
      id: ${index + 1},
      code: ${JSON.stringify(testCase)},
      logs: current_logs.join("\\n"),
      passed: false,
      actual: nil,
      expected: nil,
      error: e.message,
      executionTimeMs: execution_time_ms
    }
  end
`;
}).join('\n')}
  
  # Output results as JSON
  original_puts.call("___TEST_RESULTS___" + results.to_json)
  
  # Summary
  passed_count = results.count { |r| r[:passed] }
  original_puts.call("")
  original_puts.call("\#{passed_count}/\#{results.length} tests passed")
  
rescue => e
  original_puts.call("Test execution error: " + e.message.to_s)
  raise
end
`;
}
