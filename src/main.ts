import '@fontsource/fraunces/latin-500.css';
import '@fontsource/fraunces/latin-600.css';
import '@fontsource/outfit/latin-400.css';
import '@fontsource/outfit/latin-500.css';
import '@fontsource/outfit/latin-600.css';
import '@fontsource/fraunces/latin-ext-500.css';
import '@fontsource/fraunces/latin-ext-600.css';
import '@fontsource/outfit/latin-ext-400.css';
import '@fontsource/outfit/latin-ext-500.css';
import '@fontsource/outfit/latin-ext-600.css';
import './styles.css';
import { startApp } from './app';
import { loadLocale } from './i18n';
import { pageLocale } from './languages';

const root = document.querySelector<HTMLElement>('#app');
if (root) void loadLocale(pageLocale()).then(() => startApp(root));
