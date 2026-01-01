import express from 'express';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const router = express.Router();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROBLEMS_FILE = path.join(__dirname, '../data/problems.json');

// Get all problems (summary)
router.get('/', async (req, res) => {
  try {
    const data = await fs.readFile(PROBLEMS_FILE, 'utf-8');
    const problems = JSON.parse(data);
    // Return summary only
    const summary = problems.map(p => ({
      id: p.id,
      title: p.title,
      slug: p.slug
    }));
    res.json(summary);
  } catch (error) {
    console.error('Error reading problems:', error);
    res.status(500).json({ error: 'Failed to fetch problems' });
  }
});

// Get specific problem details
router.get('/:id', async (req, res) => {
  try {
    const data = await fs.readFile(PROBLEMS_FILE, 'utf-8');
    const problems = JSON.parse(data);
    const problem = problems.find(p => p.id === req.params.id);
    
    if (!problem) {
      return res.status(404).json({ error: 'Problem not found' });
    }
    
    res.json(problem);
  } catch (error) {
    console.error('Error reading problem details:', error);
    res.status(500).json({ error: 'Failed to fetch problem details' });
  }
});

export default router;

