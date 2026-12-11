// Sincronizza le skill del fork (.pi/skills/) e un AGENTS.md minimo in TUTTI i progetti PI Web esistenti, non solo in quelli creati dalla pipeline email (vedi email-to-piweb.ts): un progetto aperto a mano dalla UI di PI Web altrimenti non le vedrebbe mai.
import * as fs from 'fs';
import * as path from 'path';
import { BaseModule } from '../types/module';
import { logger } from '../utils/logger';
import { scaffoldSkillsToProject, renderSkillMap, registeredSkillsDirs, type SkillInfo } from '../utils/skills';
import { PiWebProjectClient, loadPiWebProjectConfig } from './piweb-project-client';

export class PiWebSkillsSyncModule extends BaseModule {
  name = 'piweb_skills_sync';
  description = "Sincronizza periodicamente le skill del fork su tutti i progetti PI Web esistenti (anche quelli creati manualmente dalla UI)";
  requiredConfig: string[] = [];

  private _piweb: PiWebProjectClient | null = null;

  async setup(config: any): Promise<void> {
    const cfg = loadPiWebProjectConfig(config, 'piweb', this.name);
    this._piweb = cfg ? new PiWebProjectClient(cfg, this.name) : null;
  }

  /** Directory delle skill del fork (default: env SKILLS_DIR, coerente con email-to-piweb.ts). */
  protected skillsDir(): string {
    return process.env.SKILLS_DIR || '/app/skills';
  }

  private defaultAgentsMd(skills: SkillInfo[]): string {
    return `# Istruzioni per l'agente\n\n${renderSkillMap(skills)}\nRispondi sempre in italiano.\n`;
  }

  async poll(): Promise<void> {
    const piweb = this._piweb;
    if (!piweb) return;
    const skillsDir = this.skillsDir();
    if (!fs.existsSync(skillsDir) && !registeredSkillsDirs().length) return;

    let projects: any[];
    try {
      const listResp = await piweb.api('GET', '/api/projects');
      projects = Array.isArray(listResp) ? listResp : listResp?.projects || [];
    } catch (exc: any) {
      logger.warning(`${this.name}: impossibile leggere l'elenco progetti PI Web: ${exc?.message}`);
      return;
    }

    const { projectsRoot, localRoot } = piweb.config;
    let synced = 0;
    for (const project of projects) {
      const pwPath: string | undefined = project?.path;
      if (!pwPath || !pwPath.startsWith(projectsRoot)) continue;
      // projectsRoot/localRoot sono due viste (mount) della stessa directory: stesso path relativo.
      const localDir = localRoot + pwPath.slice(projectsRoot.length);
      if (!fs.existsSync(localDir)) continue; // progetto non ancora visibile su questo mount

      try {
        const skills = scaffoldSkillsToProject(skillsDir, localDir);
        const agentsPath = path.join(localDir, 'AGENTS.md');
        // Non sovrascrivere un AGENTS.md gia' presente (es. scritto dalla pipeline email, o a mano nel progetto).
        if (skills.length && !fs.existsSync(agentsPath)) {
          fs.writeFileSync(agentsPath, this.defaultAgentsMd(skills));
        }
        synced++;
      } catch (exc: any) {
        logger.warning(`${this.name}: sync skill fallita per ${localDir}: ${exc?.message}`);
      }
    }
    if (synced) logger.debug(`${this.name}: skill sincronizzate su ${synced} progetti PI Web`);
  }
}

export const MODULE = new PiWebSkillsSyncModule();
