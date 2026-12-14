import { createTranslator } from 'asyar-sdk/i18n';
import { environment } from 'asyar-sdk/contracts';
import ar from './locales/ar.json';
import en from './locales/en.json';
import fr from './locales/fr.json';
import ptBR from './locales/pt-BR.json';
import zhCN from './locales/zh-CN.json';
import zhHant from './locales/zh-Hant.json';

export const t = createTranslator(
  {
    ar,
    en,
    fr,
    'pt-BR': ptBR,
    'zh-CN': zhCN,
    'zh-Hant': zhHant,
  },
  () => environment.locale,
);
