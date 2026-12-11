// Branding della Web UI (portato da webui/branding.py): precedenza BRANDING_PATH > $DATA_DIR/branding.yaml > branding.yaml bundled (il primo trovato vince).
import * as fs from 'fs';
import * as path from 'path';
import { projectDir } from '../core/module-loader';
import { logger } from '../utils/logger';

export interface BrandingColors {
  accent?: string;
  accent_dark?: string;
  accent_hover?: string;
  text_accent?: string;
  text_main?: string;
  text_muted?: string;
  text_dim?: string;
  bg_base?: string;
  bg_card?: string;
  bg_card_2?: string;
  bg_input?: string;
  border?: string;
  border_soft?: string;
  ok?: string;
  ok_bg?: string;
  warn?: string;
  warn_bg?: string;
  err?: string;
  err_bg?: string;
  info?: string;
  info_bg?: string;
  log_info?: string;
  [key: string]: string | undefined;
}

export interface Branding {
  app_name: string;
  logo: string;        // nome file dentro static/ (es. logo.png); vuoto = emoji
  logo_emoji: string;
  footer_text: string;
  colors: BrandingColors;
}

// Default — usati se branding.yaml e' assente o per i campi non impostati.
const DEFAULTS: Branding = {
  app_name: 'Famulus',
  logo: '',
  logo_emoji: '🦆',
  footer_text: 'Famulus · local AI agents',
  colors: {},
};

/** Chiavi di 'colors' → variabili CSS definite in static/css/famulus.css. */
const COLOR_VARS: Array<[string, keyof BrandingColors]> = [
  ['--accent', 'accent'],
  ['--accent-dark', 'accent_dark'],
  ['--accent-hover', 'accent_hover'],
  ['--text-accent', 'text_accent'],
  ['--text-main', 'text_main'],
  ['--text-muted', 'text_muted'],
  ['--text-dim', 'text_dim'],
  ['--bg-base', 'bg_base'],
  ['--bg-card', 'bg_card'],
  ['--bg-card-2', 'bg_card_2'],
  ['--bg-input', 'bg_input'],
  ['--border', 'border'],
  ['--border-soft', 'border_soft'],
  ['--ok', 'ok'],
  ['--ok-bg', 'ok_bg'],
  ['--warn', 'warn'],
  ['--warn-bg', 'warn_bg'],
  ['--err', 'err'],
  ['--err-bg', 'err_bg'],
  ['--info', 'info'],
  ['--info-bg', 'info_bg'],
  ['--log-info', 'log_info'],
];

export function loadBranding(): Branding {
  const candidates: string[] = [];
  if (process.env.BRANDING_PATH) candidates.push(process.env.BRANDING_PATH);
  const dataDir = process.env.DATA_DIR || path.join(process.cwd(), 'data');
  candidates.push(path.join(dataDir, 'branding.yaml'));
  candidates.push(path.join(projectDir(), 'branding.yaml')); // the project's, when run from it
  candidates.push(path.join(__dirname, 'branding.yaml'));

  for (const file of candidates) {
    if (!fs.existsSync(file)) continue;
    try {
      const yaml = require('js-yaml');
      const raw = yaml.load(fs.readFileSync(file, 'utf8')) || {};
      return {
        app_name: raw.app_name || DEFAULTS.app_name,
        logo: raw.logo || '',
        logo_emoji: raw.logo_emoji || DEFAULTS.logo_emoji,
        footer_text: raw.footer_text || DEFAULTS.footer_text,
        colors: raw.colors && typeof raw.colors === 'object' ? raw.colors : {},
      };
    } catch (err) {
      logger.warning(`Branding: impossibile leggere ${file}, uso i default: ${err}`);
    }
  }
  return DEFAULTS;
}

// CSS con le variabili del tema personalizzato (da iniettare nel layout); ritorna stringa vuota se branding.yaml non valorizza colori.
export function brandingStyle(branding: Branding): string {
  const lines: string[] = [];
  for (const [cssVar, key] of COLOR_VARS) {
    const value = branding.colors?.[key];
    if (value) lines.push(`  ${cssVar}: ${value};`);
  }
  if (lines.length === 0) return '';
  return `:root {\n${lines.join('\n')}\n}`;
}
