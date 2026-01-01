/**
 * C++ Judge
 */

export function wrapCppCode(userCode, testCases, hasSolution, returnType) {
  const cppHeaders = '#include <iostream>\n#include <string>\n#include <vector>\n#include <algorithm>';
  
  // If solution function exists but no test cases, just call it
  if (hasSolution && (!testCases || testCases.length === 0)) {
    const fullHeaders = `${cppHeaders}\nusing namespace std;`;
    if (returnType === 'void') {
      return `${fullHeaders}\n\n${userCode}\n\nint main() {\n  solution();\n  return 0;\n}`;
    } else {
      const outputCode = returnType === 'bool' 
        ? `cout << "\\n___SOLUTION_RESULT___" << (result ? "true" : "false") << endl;`
        : `cout << "\\n___SOLUTION_RESULT___" << result << endl;`;
      return `${fullHeaders}\n\n${userCode}\n\nint main() {\n  ${returnType} result = solution();\n  ${outputCode}\n  return 0;\n}`;
    }
  }

  if (!testCases || testCases.length === 0) {
    // Fallback: wrap in main if not already present
    if (!userCode.includes('int main')) {
      const headers = '#include <iostream>\n#include <vector>\n#include <string>\nusing namespace std;\n\n';
      return `${headers}${userCode}\n\nint main() {\n  return 0;\n}\n`;
    }
    return userCode;
  }
  
  // Create expect/toBe framework for C++ 
  // Always need main for WASM
  return `#include <iostream>
#include <string>
#include <vector>
#include <sstream>
#include <chrono>
using namespace std;

${userCode}

// Simple test result structure
struct TestResult {
    bool passed;
    string actual;
    string expected;
    string type;
};

vector<string> results;

// Helper functions to convert values to strings
string boolToString(bool val) {
    return val ? "true" : "false";
}

template<typename T>
string numToString(T val) {
    ostringstream oss;
    oss << val;
    return oss.str();
}

// Expect class for bool
class ExpectationBool {
    bool actual;
public:
    ExpectationBool(bool val) : actual(val) {}
    
    TestResult toBe(bool expected) {
        TestResult r;
        r.passed = (actual == expected);
        r.actual = boolToString(actual);
        r.expected = boolToString(expected);
        r.type = "toBe";
        return r;
    }
};

// Expect class for int
class ExpectationInt {
    int actual;
public:
    ExpectationInt(int val) : actual(val) {}
    
    TestResult toBe(int expected) {
        TestResult r;
        r.passed = (actual == expected);
        r.actual = numToString(actual);
        r.expected = numToString(expected);
        r.type = "toBe";
        return r;
    }
};

// Expect class for vector<int>
class ExpectationVector {
    vector<int> actual;
public:
    ExpectationVector(vector<int> val) : actual(val) {}
    
    TestResult toEqual(vector<int> expected) {
        TestResult r;
        r.passed = (actual == expected);
        
        // Format vectors as strings
        ostringstream actualStr, expectedStr;
        actualStr << "[";
        for (size_t i = 0; i < actual.size(); i++) {
            if (i > 0) actualStr << ",";
            actualStr << actual[i];
        }
        actualStr << "]";
        
        expectedStr << "[";
        for (size_t i = 0; i < expected.size(); i++) {
            if (i > 0) expectedStr << ",";
            expectedStr << expected[i];
        }
        expectedStr << "]";
        
        r.actual = actualStr.str();
        r.expected = expectedStr.str();
        r.type = "toEqual";
        return r;
    }
};

// Overloaded expect functions
ExpectationBool expect(bool val) {
    return ExpectationBool(val);
}

ExpectationInt expect(int val) {
    return ExpectationInt(val);
}

ExpectationVector expect(vector<int> val) {
    return ExpectationVector(val);
}

int main() {
${testCases.map((testCase, index) => {
    // Check if this is a vector test case (array input/output)
    const vectorMatch = testCase.match(/expect\(solution\(\[([^\]]+)\],\s*(\d+)\)\)\.toEqual\(\[([^\]]+)\]\)/);
    
    if (vectorMatch) {
        const inputArray = vectorMatch[1];
        const target = vectorMatch[2];
        const expectedArray = vectorMatch[3];
        
        return `    // Test case ${index + 1}
    {
        auto start = chrono::high_resolution_clock::now();
        TestResult result;
        result.passed = false;
        
        // Create input vector
        vector<int> nums = {${inputArray}};
        int target = ${target};
        
        // Call solution and compare
        vector<int> actual = solution(nums, target);
        vector<int> expected = {${expectedArray}};
        result = expect(actual).toEqual(expected);
        
        auto end = chrono::high_resolution_clock::now();
        chrono::duration<double, std::milli> elapsed = end - start;
        
        ostringstream json;
        json << "{\\"id\\":" << ${index + 1}
             << ",\\"code\\":\\"" << ${JSON.stringify(testCase)} << "\\""
             << ",\\"logs\\":\\"\\"" 
             << ",\\"passed\\":" << (result.passed ? "true" : "false")
             << ",\\"actual\\":\\"" << result.actual << "\\""
             << ",\\"expected\\":\\"" << result.expected << "\\""
             << ",\\"type\\":\\"" << result.type << "\\""
             << ",\\"executionTimeMs\\":" << elapsed.count()
             << "}";
        results.push_back(json.str());
    }`;
    } else {
        // Regular test case
        return `    // Test case ${index + 1}
    {
        auto start = chrono::high_resolution_clock::now();
        TestResult result;
        result.passed = false;
        
        result = ${testCase};
        
        auto end = chrono::high_resolution_clock::now();
        chrono::duration<double, std::milli> elapsed = end - start;
        
        ostringstream json;
        json << "{\\"id\\":" << ${index + 1}
             << ",\\"code\\":\\"" << ${JSON.stringify(testCase)} << "\\""
             << ",\\"logs\\":\\"\\"" 
             << ",\\"passed\\":" << (result.passed ? "true" : "false")
             << ",\\"actual\\":\\"" << result.actual << "\\""
             << ",\\"expected\\":\\"" << result.expected << "\\""
             << ",\\"type\\":\\"" << result.type << "\\""
             << ",\\"executionTimeMs\\":" << elapsed.count()
             << "}";
        results.push_back(json.str());
    }`;
    }
}).join('\n')}
    
    // Output results as JSON
    cout << "___TEST_RESULTS___[";
    for (size_t i = 0; i < results.size(); i++) {
        cout << results[i];
        if (i < results.size() - 1) cout << ",";
    }
    cout << "]" << endl;
    
    // Summary
    int passed_count = 0;
    for (const auto& r : results) {
        if (r.find("\\"passed\\":true") != string::npos) passed_count++;
    }
    cout << "\\n" << passed_count << "/" << results.size() << " tests passed" << endl;
    
    return 0;
}
`;
}
