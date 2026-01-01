import { runCode } from '@runno/sandbox';
import { config } from '../config.js';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const RUNTIMES_FILE = path.join(__dirname, '../data/runtimes.json');

const MAX_EXECUTION_TIME_MS = config.maxExecutionTimeMs;
const MAX_MEMORY_MB = config.maxMemoryMB;
const CPU_CHECK_INTERVAL_MS = config.cpuCheckIntervalMs;

// Load runtime mappings from config file
let LANGUAGE_RUNTIME_MAP = {};

async function loadRuntimeMappings() {
  try {
    const data = await fs.readFile(RUNTIMES_FILE, 'utf-8');
    const runtimes = JSON.parse(data);
    LANGUAGE_RUNTIME_MAP = {};
    runtimes.runtimes.forEach(runtime => {
      if (runtime.enabled) {
        LANGUAGE_RUNTIME_MAP[runtime.id] = runtime.runtime;
      }
    });
  } catch (error) {
    console.error('Failed to load runtimes config, using defaults:', error);
    // Fallback to defaults
    LANGUAGE_RUNTIME_MAP = {
      'python': 'python',
      'python3': 'python',
      'javascript': 'quickjs',
      'js': 'quickjs',
      'typescript': 'quickjs',
      'ts': 'quickjs',
      'ruby': 'ruby',
      'c': 'clang',
      'cpp': 'clangpp',
      'c++': 'clangpp'
    };
  }
}

// Load mappings at startup
await loadRuntimeMappings();

class ResourceMonitor {
  constructor() {
    this.startTime = null;
    this.endTime = null;
    this.startCpuUsage = null;
    this.maxMemoryMB = 0;
    this.cpuSamples = [];
    this.timeSamples = [];
    this.totalCpuTime = 0;
    this.intervalId = null;
    this.lastSampleTime = null;
    this.lastCpuUsage = null;
    this.error = null;
  }

  start() {
    this.startTime = process.hrtime.bigint();
    this.startCpuUsage = process.cpuUsage();
    this.lastSampleTime = this.startTime;
    this.lastCpuUsage = { user: 0, system: 0 };
    this.maxMemoryMB = this.getCurrentMemoryMB();
    
    this.intervalId = setInterval(() => {
      this.sample();
    }, CPU_CHECK_INTERVAL_MS);
  }

  sample() {
    // If we already have an error, stop monitoring
    if (this.error) return;

    const now = process.hrtime.bigint();
    const elapsedNs = Number(now - this.startTime);
    const elapsedMs = elapsedNs / 1_000_000;
    
    const memoryMB = this.getCurrentMemoryMB();
    if (memoryMB > this.maxMemoryMB) {
      this.maxMemoryMB = memoryMB;
    }

    const currentCpuUsage = process.cpuUsage();
    const timeDeltaNs = Number(now - this.lastSampleTime);
    const timeDeltaMs = timeDeltaNs / 1_000_000;
    
    const cpuDelta = {
      user: currentCpuUsage.user - this.lastCpuUsage.user,
      system: currentCpuUsage.system - this.lastCpuUsage.system
    };
    
    const totalCpuDeltaMicros = cpuDelta.user + cpuDelta.system;
    const cpuUsage = timeDeltaMs > 0 
      ? Math.min(totalCpuDeltaMicros / (timeDeltaMs * 1000), 1.0)
      : 0;
    
    this.cpuSamples.push(cpuUsage);
    this.timeSamples.push(elapsedMs);
    
    this.totalCpuTime += timeDeltaMs * cpuUsage;
    
    this.lastSampleTime = now;
    this.lastCpuUsage = currentCpuUsage;

    if (elapsedMs > MAX_EXECUTION_TIME_MS) {
      this.error = new Error('Execution timeout exceeded');
      this.stop();
    }

    if (memoryMB > MAX_MEMORY_MB) {
      this.error = new Error('Memory limit exceeded');
      this.stop();
    }
  }

  stop() {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    this.endTime = process.hrtime.bigint();
    // Don't sample on stop if we already have an error to avoid overwriting state or throwing
    if (!this.error) {
      try {
        this.sample();
      } catch (e) {
        // Ignore errors during final sample
      }
    }
  }

  getCurrentMemoryMB() {
    const usage = process.memoryUsage();
    return usage.heapUsed / (1024 * 1024);
  }

  getResults() {
    if (this.error) {
      throw this.error;
    }

    const elapsedNs = Number(this.endTime - this.startTime);
    const elapsedMs = elapsedNs / 1_000_000;
    
    const avgCpuUsage = this.cpuSamples.length > 0
      ? this.cpuSamples.reduce((a, b) => a + b, 0) / this.cpuSamples.length
      : 0;

    return {
      executionTimeMs: elapsedMs,
      cpuTimeMs: this.totalCpuTime,
      maxMemoryMB: this.maxMemoryMB,
      avgCpuUsage: avgCpuUsage
    };
  }
}

export async function executeCode({ language, code, stdin, args }) {
  const runtimeName = LANGUAGE_RUNTIME_MAP[language.toLowerCase()];
  
  if (!runtimeName) {
    throw new Error(`Unsupported language: ${language}`);
  }

  // Transpile TypeScript to JavaScript
  if (language === 'typescript' || language === 'ts') {
    try {
      // Using Bun's built-in transpiler
      const transpiler = new Bun.Transpiler({ loader: 'ts' });
      code = transpiler.transformSync(code);
    } catch (err) {
      return {
        stdout: '',
        stderr: 'TypeScript compilation error: ' + err.message,
        exitCode: 1,
        executionTimeMs: 0,
        cpuTimeMs: 0,
        memoryMB: 0,
        success: false,
        error: 'Compilation error'
      };
    }
  }

  const monitor = new ResourceMonitor();
  monitor.start();

  try {
    const timeoutPromise = new Promise((_, reject) => {
      setTimeout(() => {
        reject(new Error('Execution timeout exceeded'));
      }, MAX_EXECUTION_TIME_MS);
    });

    const runOptions = {
      stdin: stdin || undefined
    };

    // Add C++ specific arguments
    if (language === 'cpp' || language === 'c++') {
      runOptions.args = ['-x', 'c++'];
    }
    
    // Pass user args if any
    if (args && Array.isArray(args)) {
      runOptions.args = [...(runOptions.args || []), ...args];
    }

    // Intercept console.error to capture PrepareError from @runno/sandbox
    // because the library swallows the error data and logs it instead.
    const originalConsoleError = console.error;
    let capturedPrepareError = null;

    console.error = (...args) => {
      if (args.length > 0 && args[0] && args[0].constructor && args[0].constructor.name === 'PrepareError') {
        capturedPrepareError = args[0];
        // Suppress the log
      } else {
        originalConsoleError.apply(console, args);
      }
    };

    let result;
    try {
      const executionPromise = runCode(runtimeName, code, runOptions);
      result = await Promise.race([executionPromise, timeoutPromise]);
    } finally {
      // Restore console.error
      console.error = originalConsoleError;
    }

    monitor.stop();
    const resources = monitor.getResults();

    // If we captured a PrepareError, use its data to augment the result
    if (result.resultType === 'crash' && capturedPrepareError) {
        result.error = capturedPrepareError; // Put the full error back
    }

    if (result.resultType === 'complete') {
      // QuickJS outputs to tty instead of stdout for console.log
      const stdout = result.stdout || result.tty || '';
      
      return {
        stdout: stdout,
        stderr: result.stderr || '',
        exitCode: result.exitCode || 0,
        executionTimeMs: resources.executionTimeMs,
        cpuTimeMs: resources.cpuTimeMs,
        memoryMB: resources.maxMemoryMB,
        success: (result.exitCode || 0) === 0,
        tty: result.tty || ''
      };
    } else {
      // Prioritize tty/stderr for error messages, avoid [object Object]
      let errorMessage = 'Execution failed';
      let stdout = '';
      let stderr = '';
      let tty = '';
      
      // Handle the case where we restored the captured error
      if (result.error && result.error.data) {
          if (result.error.data.stdout) stdout = result.error.data.stdout;
          if (result.error.data.stderr) stderr = result.error.data.stderr;
          if (result.error.data.tty) tty = result.error.data.tty;
          
          if (tty && !stderr) stderr = tty;
          if (tty) errorMessage = tty;
          else if (stderr) errorMessage = stderr;
      } else {
        // Standard handling for other errors
          if (result.tty && typeof result.tty === 'string') {
            errorMessage = result.tty;
            tty = result.tty;
          } else if (result.stderr && typeof result.stderr === 'string') {
            errorMessage = result.stderr;
            stderr = result.stderr;
          } else if (result.error) {
            if (typeof result.error === 'string') {
              errorMessage = result.error;
            } else {
               errorMessage = result.error.message || JSON.stringify(result.error);
            }
          }
      }

      return {
        stdout: result.stdout || stdout,
        stderr: errorMessage,
        exitCode: result.exitCode || 1,
        executionTimeMs: resources.executionTimeMs,
        cpuTimeMs: resources.cpuTimeMs,
        memoryMB: resources.maxMemoryMB,
        success: false,
        error: errorMessage,
        tty: tty || stderr
      };
    }
  } catch (error) {
    monitor.stop();
    let resources;
    try {
        resources = monitor.getResults();
    } catch (e) {
        // If monitor threw (timeout/memory), use that error if the original error wasn't specific
        if (!error.message || (!error.message.includes('timeout') && !error.message.includes('Memory'))) {
            // But usually we prefer the monitor error if it exists
        }
        // Fallback resources
        resources = { executionTimeMs: 0, cpuTimeMs: 0, maxMemoryMB: 0 };
    }

    let errorMessage = error.message || String(error);
    
    // Handle specific error types
    if (errorMessage.includes('Memory limit exceeded')) {
      errorMessage = 'Memory limit exceeded. Try optimizing your code or reducing memory usage.';
    } else if (errorMessage.includes('Execution timeout exceeded')) {
      errorMessage = 'Execution timeout exceeded. Your code took too long to run.';
    } else if (errorMessage.includes('file not found')) {
      errorMessage = 'File not found. Check your includes/imports.';
    } else if (errorMessage.includes('PrepareError')) {
      errorMessage = 'Compilation error. Check your code syntax.';
    }
    
    // Extract detailed error info if available (especially for PrepareError)
    let stdout = '';
    let stderr = errorMessage;
    let tty = '';
    
    if (error.data) {
        if (error.data.stdout !== undefined) stdout = error.data.stdout;
        if (error.data.stderr !== undefined) stderr = error.data.stderr;
        if (error.data.tty !== undefined) tty = error.data.tty;
        
        // If we have tty output but no stderr, usage tty as stderr (often contains the compiler output)
        if (!stderr && tty) {
            stderr = tty;
        }
        
        // If we have a specific error message in tty (like compiler errors), prefer that over generic messages
        if (tty && errorMessage.includes('Compilation error')) {
            errorMessage = tty;
        } else if (stderr && errorMessage.includes('Compilation error')) {
            errorMessage = stderr;
        }
    }

    return {
      stdout: stdout,
      stderr: stderr,
      exitCode: 1,
      executionTimeMs: resources.executionTimeMs || 0,
      cpuTimeMs: resources.cpuTimeMs || 0,
      memoryMB: resources.maxMemoryMB || 0,
      success: false,
      error: errorMessage,
      tty: tty
    };
  }
}
