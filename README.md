# LeetCode Clone

A full-stack LeetCode clone with a secure code execution backend and modern React frontend. The backend mirrors the unsandboxed API, using `@runno/sandbox` for safe multi-language code execution with comprehensive resource monitoring.

## Features

### Backend
- **Safe Code Execution**: Uses `@runno/sandbox` with WebAssembly-based sandboxing
- **Multi-Language Support**: Python, JavaScript (QuickJS), Ruby, PHP, SQLite, C/C++
- **Resource Monitoring**: Tracks CPU usage, memory consumption, and execution time
- **Accurate Time Calculation**: Time usage multiplied by CPU usage, sampled throughout execution (not just at the end)
- **Resource Limits**: Configurable time and memory limits to prevent abuse

### Frontend
- **3-Box Layout**: Flexible tabbed interface with drag-and-drop support
- **Dynamic Tabs**: Tabs can be moved between boxes by dragging
- **Tab Management**: Close tabs and restore them from the header
- **Code Editor**: Syntax-highlighted code editor with language selection
- **Problem Description**: HTML-based problem description editor
- **Result Viewer**: Displays execution results with error handling
- **Persistent Layout**: Tab arrangement saved to localStorage
- **Run Button**: Execute code directly from the editor

## Installation

```bash
bun install
```

## Usage

Build the frontend:

```bash
bun run build
```

Start the server:

```bash
bun start
```

Or in development mode with auto-reload:

```bash
bun run dev
```

The application will be available at `http://localhost:3000`

The server will run on port 3000 by default (configurable via `PORT` environment variable).

## API Endpoints

### POST /api/execute

Execute code in a sandboxed environment.

**Request Body:**
```json
{
  "language": "python",
  "code": "print('Hello, World!')",
  "stdin": "",
  "args": []
}
```

**Response:**
```json
{
  "stdout": "Hello, World!\n",
  "stderr": "",
  "exitCode": 0,
  "executionTimeMs": 45.2,
  "cpuTimeMs": 38.5,
  "memoryMB": 12.3,
  "success": true
}
```

**Supported Languages:**
- `python`, `python3` → Python
- `javascript`, `js`, `typescript`, `ts` → QuickJS
- `ruby` → Ruby
- `c`, `cpp`, `c++` → Clang

### GET /api/health

Health check endpoint.

**Response:**
```json
{
  "status": "ok"
}
```

## Resource Monitoring

The backend implements sophisticated resource monitoring:

1. **CPU Usage Tracking**: Samples CPU usage every 50ms during execution
2. **Time Calculation**: Accumulates `time_delta * cpu_usage` throughout execution, not just at the end
3. **Memory Monitoring**: Tracks peak memory usage
4. **Resource Limits**:
   - Maximum execution time: 30 seconds
   - Maximum memory: 128 MB

## Example Usage

```bash
curl -X POST http://localhost:3000/api/execute \
  -H "Content-Type: application/json" \
  -d '{
    "language": "python",
    "code": "for i in range(5):\n    print(i)",
    "stdin": ""
  }'
```

## Security

- Code runs in isolated WebAssembly sandboxes
- No access to file system or network (by default)
- Resource limits prevent DoS attacks
- Each execution runs in a fresh environment

## Architecture

- **Express.js**: HTTP server framework
- **@runno/sandbox**: WebAssembly-based code execution sandbox
- **Resource Monitor**: Custom class that samples CPU and memory usage during execution

