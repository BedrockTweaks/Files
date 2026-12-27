import { createI18n } from '@bedrock-core/i18n';
import en_US from './en_US';
import manifest from '../manifest.json';

export const i18n = createI18n({ en_US }, { namespace: manifest.namespace });
