// Runs beside the page: works out surfaces while the page goes on.
import { shape } from './shape.js';
onmessage = ({ data: [key, job] }) => { const s = shape(job); postMessage([key, s], Object.values(s).map(a => a.buffer)); };
