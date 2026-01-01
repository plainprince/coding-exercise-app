import express from 'express';
import cors from 'cors';
import apiRouter from './routes/api.js';
import problemsRouter from './routes/problems.js';
import { config } from './config.js';

const app = express();
const PORT = config.port;

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.static('public'));

app.use('/api/problems', problemsRouter);
app.use('/api', apiRouter);

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

