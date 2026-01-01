import express from 'express';
import { executeCode } from '../services/codeExecutor.js';
import { judgeCode } from '../services/judge/judge.js';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const router = express.Router();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROBLEMS_FILE = path.join(__dirname, '../data/problems.json');

router.post('/execute', async (req, res) => {
  try {
    const { language, code, stdin, args, testCases, useJudge, problemId } = req.body;

    console.log('___DEBUG_SERVER: Received execution request');
    console.log(`___DEBUG_SERVER: Language=${language}, ProblemId=${problemId}, Code Length=${code ? code.length : 0}`);
    console.log(`___DEBUG_SERVER: Code Preview: ${code ? code.substring(0, 50) + '...' : 'NONE'}`);

    if (!language || !code) {
      console.log('___DEBUG_SERVER: Missing required fields');
      return res.status(400).json({
        error: 'Missing required fields: language and code are required'
      });
    }

    let result;
    let testsToRun = testCases || [];

    // If problemId is provided and no specific test cases were sent, load test cases from file
    if (problemId && testsToRun.length === 0) {
        console.log(`___DEBUG_SERVER: Loading test cases for problem ${problemId}`);
        try {
            const data = await fs.readFile(PROBLEMS_FILE, 'utf-8');
            const problems = JSON.parse(data);
            // Ensure ID comparison works regardless of type (string vs number)
            const problem = problems.find(p => String(p.id) === String(problemId));
            if (problem && problem.testCases) {
                // Use unified test cases - language-specific transformation happens in judge
                testsToRun = problem.testCases;
                console.log(`___DEBUG_SERVER: Loaded ${testsToRun.length} test cases`);
            } else {
                console.log('___DEBUG_SERVER: Problem not found or no test cases');
            }
        } catch (err) {
            console.error('Error loading problem test cases:', err);
            // Continue with provided testCases or empty
        }
    }
    
    // Always use judge system - it will auto-detect solution functions
    // If useJudge is explicitly false, use regular execution
    if (useJudge === false) {
      console.log('___DEBUG_SERVER: Executing raw code (no judge)');
      result = await executeCode({
        language,
        code,
        stdin: stdin || '',
        args: args || []
      });
    } else {
      console.log(`___DEBUG_SERVER: Using judge system with ${testsToRun.length} tests`);
      result = await judgeCode({
        language,
        code,
        testCases: testsToRun
      });
    }

    console.log('___DEBUG_SERVER: Execution complete');
    console.log('___DEBUG_SERVER: Result keys:', Object.keys(result));
    if (result.error) console.log('___DEBUG_SERVER: Result Error:', result.error);

    res.json(result);
  } catch (error) {
    console.log('___DEBUG_SERVER: Execution endpoint error:', error);
    // Only log unexpected errors, not user code execution failures
    if (error.message && !error.message.includes('Execution timeout') && !error.message.includes('Memory limit') && !error.message.includes('Compilation error')) {
      console.error('Execution error:', error.message);
    }
    
    // Check if it's a known execution error from our executor
    if (error.message && (error.message.includes('PrepareError') || error.message.includes('Compilation error'))) {
        // Return 200 with error details instead of 500, so frontend can display it
        let errorMessage = error.message;
        let stdout = '';
        let stderr = errorMessage;
        let tty = '';

        if (error.data) {
            if (error.data.tty) tty = error.data.tty;
            if (error.data.stdout) stdout = error.data.stdout;
            if (error.data.stderr) stderr = error.data.stderr;
            
             // If we have tty output but no stderr, usage tty as stderr
            if (!stderr && tty) {
                stderr = tty;
            }

            if (tty && errorMessage.includes('PrepareError')) {
                 errorMessage = tty;
            }
        }
        
        return res.json({
            success: false,
            error: errorMessage,
            stderr: stderr,
            stdout: stdout,
            tty: tty,
            exitCode: 1,
            executionTimeMs: 0,
            cpuTimeMs: 0,
            memoryMB: 0
        });
    }

    res.status(500).json({
      error: 'Internal server error',
      message: error.message
    });
  }
});

router.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

router.get('/runtimes', async (req, res) => {
  try {
    const runtimesFile = path.join(__dirname, '../data/runtimes.json');
    const data = await fs.readFile(runtimesFile, 'utf-8');
    const runtimes = JSON.parse(data);
    // Only return enabled runtimes
    const enabledRuntimes = runtimes.runtimes.filter(r => r.enabled);
    res.json(enabledRuntimes);
  } catch (error) {
    console.error('Error loading runtimes:', error);
    res.status(500).json({ error: 'Failed to load runtimes' });
  }
});

export default router;

