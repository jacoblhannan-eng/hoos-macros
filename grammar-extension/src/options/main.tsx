import { createRoot } from 'react-dom/client';
import '../ui/base.css';
import './options.css';
import { Options } from './Options';

const el = document.getElementById('root');
if (el) createRoot(el).render(<Options />);
