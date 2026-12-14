import '@fontsource/geist/latin-400.css';
import '@fontsource/geist/latin-500.css';
import '@fontsource/geist/latin-600.css';
import '../styles.css';
import { coffeeUrl } from '../config';

if (coffeeUrl) {
  (document.getElementById('coffeeLink') as HTMLAnchorElement).href = coffeeUrl;
  document.getElementById('support')!.hidden = false;
}
