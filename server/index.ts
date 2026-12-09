// Production entry point (npm start, after npm run build): API plus the built React app.
import { start } from './start.js';

process.env.NODE_ENV ??= 'production';
await start({ frontend: 'static' });
