import '@fontsource/onest/latin-400.css';
import '@fontsource/onest/latin-600.css';
import '@fontsource/onest/latin-800.css';
import '@fontsource/onest/latin-ext-400.css';
import '@fontsource/onest/latin-ext-600.css';
import '@fontsource/onest/latin-ext-800.css';
import '@fontsource/onest/cyrillic-400.css';
import '@fontsource/onest/cyrillic-600.css';
import '@fontsource/onest/cyrillic-800.css';
import './styles.css';
import './theme.css';
import { glideGuests } from './glide';
import { startApp } from './app';
import { loadLocale } from './i18n';
import { pageLocale } from './languages';

const root = document.querySelector<HTMLElement>('#app');
glideGuests();
if (root) void loadLocale(pageLocale()).then(() => startApp(root));
