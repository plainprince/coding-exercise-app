export const config = {
  maxExecutionTimeMs: parseInt(process.env.MAX_EXECUTION_TIME_MS || '5000', 10),
  maxMemoryMB: parseInt(process.env.MAX_MEMORY_MB || '512', 10),
  cpuCheckIntervalMs: parseInt(process.env.CPU_CHECK_INTERVAL_MS || '50', 10),
  port: parseInt(process.env.PORT || '3000', 10)
};

