import '@fontsource/fraunces/latin-500.css';
import '@fontsource/fraunces/latin-600.css';
import '@fontsource/outfit/latin-400.css';
import '@fontsource/outfit/latin-500.css';
import '@fontsource/outfit/latin-600.css';
import './styles.css';
import { startApp } from './app';

const root = document.querySelector<HTMLElement>('#app');
if (root) startApp(root);
