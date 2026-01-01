/**
 * C Judge
 */

export function wrapCCode(userCode, testCases, hasSolution, returnType, formatSpecifier) {
  const cHeaders = '#include <stdio.h>\n#include <stdbool.h>\n#include <string.h>\n#include <stdlib.h>\n#include <time.h>';
  
  // If solution function exists but no test cases, just call it
  if (hasSolution && (!testCases || testCases.length === 0)) {
    if (returnType === 'void') {
      return `${cHeaders}\n${userCode}\n\nint main() {\n  solution();\n  return 0;\n}`;
    } else {
      return `${cHeaders}\n${userCode}\n\nint main() {\n  ${returnType} result = solution();\n  printf("\\n___SOLUTION_RESULT___${formatSpecifier}\\n", result);\n  return 0;\n}`;
    }
  }

  if (!testCases || testCases.length === 0) {
    // Fallback: wrap in main if not already present
    if (!userCode.includes('int main')) {
      return `${cHeaders}\n\n${userCode}\n\nint main() {\n  return 0;\n}\n`;
    }
    return userCode;
  }
  
  // Create simple test framework for C
  return `${cHeaders}

${userCode}

// Test result structure
typedef struct {
    bool passed;
    char actual[256];
    char expected[256];
} TestResult;

// Helper function for bool comparison
TestResult test_bool(bool actual, bool expected) {
    TestResult r;
    r.passed = (actual == expected);
    sprintf(r.actual, "%s", actual ? "true" : "false");
    sprintf(r.expected, "%s", expected ? "true" : "false");
    return r;
}

// Helper function for int comparison
TestResult test_int(int actual, int expected) {
    TestResult r;
    r.passed = (actual == expected);
    sprintf(r.actual, "%d", actual);
    sprintf(r.expected, "%d", expected);
    return r;
}

// Helper function for int array comparison
TestResult test_int_array(int* actual, int actualSize, int* expected, int expectedSize) {
    TestResult r;
    r.passed = (actualSize == expectedSize);
    
    if (r.passed) {
        for (int i = 0; i < actualSize; i++) {
            if (actual[i] != expected[i]) {
                r.passed = false;
                break;
            }
        }
    }
    
    // Format arrays as strings
    char actualStr[128] = "[";
    char expectedStr[128] = "[";
    
    for (int i = 0; i < actualSize && i < 10; i++) {
        char buf[16];
        sprintf(buf, "%s%d", i > 0 ? "," : "", actual[i]);
        strcat(actualStr, buf);
    }
    strcat(actualStr, "]");
    
    for (int i = 0; i < expectedSize && i < 10; i++) {
        char buf[16];
        sprintf(buf, "%s%d", i > 0 ? "," : "", expected[i]);
        strcat(expectedStr, buf);
    }
    strcat(expectedStr, "]");
    
    strcpy(r.actual, actualStr);
    strcpy(r.expected, expectedStr);
    return r;
}

double get_time_ms() {
    struct timespec ts;
    clock_gettime(CLOCK_MONOTONIC, &ts);
    return ts.tv_sec * 1000.0 + ts.tv_nsec / 1000000.0;
}

int main() {
    char results[100][512];
    int result_count = 0;
    
${testCases.map((testCase, index) => {
  // Transform test cases into helper function calls
  // Support both toBe and toEqual patterns
  const toBeMatch = testCase.match(/expect\(([^)]+(?:\([^)]*\))?[^)]*)\)\.toBe\(([^)]+)\)/);
  const toEqualMatch = testCase.match(/expect\(([^)]+(?:\([^)]*\))?[^)]*)\)\.toEqual\(([^)]+)\)/);
  
  if (toBeMatch) {
    const actualExpr = toBeMatch[1].trim();
    const expectedVal = toBeMatch[2].trim();
    
    // Check if expected value is a boolean
    const isBool = expectedVal === 'true' || expectedVal === 'false';
    const helperFunc = isBool ? 'test_bool' : 'test_int';
    const transformed = `${helperFunc}(${actualExpr}, ${expectedVal})`;
    
    return `    // Test case ${index + 1}
    {
        double start = get_time_ms();
        TestResult test_result = ${transformed};
        double end = get_time_ms();
        double elapsed = end - start;
        
        sprintf(results[result_count],
            "{\\"id\\":%d,\\"code\\":\\"%s\\",\\"logs\\":\\"\\",\\"passed\\":%s,\\"actual\\":\\"%s\\",\\"expected\\":\\"%s\\",\\"executionTimeMs\\":%.3f}",
            ${index + 1},
            ${JSON.stringify(testCase.replace(/"/g, '\\"'))},
            test_result.passed ? "true" : "false",
            test_result.actual,
            test_result.expected,
            elapsed);
        result_count++;
    }
`;
  } else if (toEqualMatch) {
    // For toEqual with arrays (Two Sum problem)
    const actualExpr = toEqualMatch[1].trim();
    const expectedVal = toEqualMatch[2].trim();
    
    // Parse the function call - extract array and target
    const solutionMatch = actualExpr.match(/solution\(\[([^\]]+)\],\s*(\d+)\)/);
    
    if (solutionMatch) {
      const inputArray = solutionMatch[1];
      const target = solutionMatch[2];
      const inputSize = (inputArray.match(/,/g) || []).length + 1;
      
      // Parse expected array [0,1] -> {0,1}
      const expectedArray = expectedVal.replace(/\[/g, '{').replace(/\]/g, '}');
      const expectedSize = (expectedVal.match(/,/g) || []).length + 1;
      
      return `    // Test case ${index + 1} - Array comparison
    {
        double start = get_time_ms();
        
        // Input array
        int nums[] = {${inputArray}};
        int numsSize = ${inputSize};
        int target = ${target};
        
        // Call solution and get result
        int returnSize;
        int* result = solution(nums, numsSize, target, &returnSize);
        
        // Expected array
        int expected[] = ${expectedArray};
        int expectedSize = ${expectedSize};
        
        // Compare arrays
        TestResult test_result = test_int_array(result, returnSize, expected, expectedSize);
        
        double end = get_time_ms();
        double elapsed = end - start;
        
        sprintf(results[result_count],
            "{\\"id\\":%d,\\"code\\":\\"%s\\",\\"logs\\":\\"\\",\\"passed\\":%s,\\"actual\\":\\"%s\\",\\"expected\\":\\"%s\\",\\"executionTimeMs\\":%.3f}",
            ${index + 1},
            ${JSON.stringify(testCase.replace(/"/g, '\\"'))},
            test_result.passed ? "true" : "false",
            test_result.actual,
            test_result.expected,
            elapsed);
        result_count++;
    }
`;
    } else {
      // Fallback for unsupported format
      return `    // Test case ${index + 1} - Unsupported array test format
    {
        sprintf(results[result_count],
            "{\\"id\\":%d,\\"code\\":\\"%s\\",\\"logs\\":\\"\\",\\"passed\\":false,\\"actual\\":\\"N/A\\",\\"expected\\":\\"N/A\\",\\"error\\":\\"Unsupported array test format\\",\\"executionTimeMs\\":0}",
            ${index + 1},
            ${JSON.stringify(testCase.replace(/"/g, '\\"'))});
        result_count++;
    }
`;
    }
  } else {
    return `    // Test case ${index + 1}
    {
        TestResult test_result;
        test_result.passed = false;
        sprintf(test_result.actual, "N/A");
        sprintf(test_result.expected, "N/A");
        
        sprintf(results[result_count],
            "{\\"id\\":%d,\\"code\\":\\"%s\\",\\"logs\\":\\"\\",\\"passed\\":false,\\"actual\\":\\"N/A\\",\\"expected\\":\\"N/A\\",\\"error\\":\\"Invalid test format\\",\\"executionTimeMs\\":0}",
            ${index + 1},
            ${JSON.stringify(testCase.replace(/"/g, '\\"'))});
        result_count++;
    }
`;
  }
}).join('\n')}
    
    // Output results as JSON
    printf("___TEST_RESULTS___[");
    for (int i = 0; i < result_count; i++) {
        printf("%s", results[i]);
        if (i < result_count - 1) printf(",");
    }
    printf("]\\n");
    
    // Summary
    int passed_count = 0;
    for (int i = 0; i < result_count; i++) {
        if (strstr(results[i], "\\"passed\\":true") != NULL) passed_count++;
    }
    printf("\\n%d/%d tests passed\\n", passed_count, result_count);
    
    return 0;
}
`;
}
