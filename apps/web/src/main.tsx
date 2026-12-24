import { createRoot } from 'react-dom/client';
import './platform/platform.css';
import { App } from './platform/App';

const container = document.getElementById('root');
if (!container) throw new Error('#root not found');

createRoot(container).render(<App />);
