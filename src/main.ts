import '@fontsource/geist/latin-400.css';
import '@fontsource/geist/latin-500.css';
import '@fontsource/geist/latin-600.css';
import '@fontsource/geist/latin-ext-400.css';
import '@fontsource/geist/latin-ext-500.css';
import '@fontsource/geist/latin-ext-600.css';
import '@fontsource/geist/cyrillic-400.css';
import '@fontsource/geist/cyrillic-500.css';
import '@fontsource/geist/cyrillic-600.css';
import './styles.css';
import './theme.css';
import { glideGuests } from './glide';
import { startApp } from './app';
import { loadLocale } from './i18n';
import { pageLocale } from './languages';

const root = document.querySelector<HTMLElement>('#app');
glideGuests();
if (root) void loadLocale(pageLocale()).then(() => startApp(root));
