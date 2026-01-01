// Using built-in fetch (Node.js 18+)

const API_URL = 'http://localhost:3000';

async function testExecution() {
  console.log('Testing Python execution...\n');
  
  const response = await fetch(`${API_URL}/execute`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      language: 'python',
      code: `
for i in range(5):
    print(f"Number: {i}")
      `.trim(),
      stdin: ''
    })
  });

  const result = await response.json();
  console.log('Result:', JSON.stringify(result, null, 2));
}

async function testJavaScript() {
  console.log('\nTesting JavaScript execution...\n');
  
  const response = await fetch(`${API_URL}/execute`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      language: 'javascript',
      code: `
let sum = 0;
for (let i = 0; i < 10; i++) {
  sum += i;
}
console.log('Sum:', sum);
      `.trim(),
      stdin: ''
    })
  });

  const result = await response.json();
  console.log('Result:', JSON.stringify(result, null, 2));
}

async function main() {
  try {
    await testExecution();
    await testJavaScript();
  } catch (error) {
    console.error('Error:', error.message);
  }
}

main();

