// Home: first-time visitors meet the coach; people who finished onboarding go to their practice hub.
import { bootPage } from './ui.js';
import { t } from './i18n.js';
import { isOnboarded } from './store.js';

bootPage(() => {
  if (!isOnboarded()) return;
  const cta = document.querySelector('a[href="onboarding.html"]');
  if (!cta) return;
  cta.setAttribute('href', 'practice.html');
  cta.querySelector('[data-i18n]').textContent = t('home_toToday');
});
