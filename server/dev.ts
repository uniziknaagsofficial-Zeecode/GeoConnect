// Development entry point (npm run dev): API plus the React app with hot reload.
import { start } from './start.js';

process.env.NODE_ENV ??= 'development';
await start({ frontend: 'vite' });
