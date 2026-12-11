#!/usr/bin/env node
/** Scrive appName/pluginName/logoEmoji del plugin PI Web duckbranding da branding.yaml (stessa risoluzione della web UI), eval-ato da entrypoint.sh prima di avviare PI Web. */
import * as fs from 'fs';
import * as path from 'path';
import { loadBranding } from '../webui/branding';

const pluginDir = path.join(__dirname, '..', '..', 'piweb-plugins', 'branding');
const themePath = path.join(pluginDir, 'theme.js');
if (!fs.existsSync(themePath)) process.exit(0);

const branding = loadBranding();
const content = `// Generato da branding.yaml ad ogni avvio (src/piweb-branding.ts): per i colori vedi theme.js.
import theme from "./theme.js";
export default {
  pluginName: ${JSON.stringify(branding.app_name + ' Branding')},
  appName: ${JSON.stringify(branding.app_name)},
  logoEmoji: ${JSON.stringify(branding.logo_emoji)},
  ...theme,
};
`;

fs.writeFileSync(path.join(pluginDir, 'branding.js'), content);
console.log(`PI Web branding aggiornato: appName=${branding.app_name}`);
