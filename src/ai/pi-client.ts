import { BaseAiClient, AiResponse, AiOptions } from '../types/ai';
import { logger } from '../utils/logger';
import * as path from 'path';
import * as fs from 'fs';
import { pathToFileURL } from 'url';
import { Type } from 'typebox';
import { resolvePiAgentDir } from './agent-dir';
import { agentDataDir, dataDir } from '../utils/data-path';

// Risolve l'entrypoint ESM di un pacchetto ESM-only risalendo a node_modules/<pkg>/package.json: necessario perché TypeScript (module=commonjs) traduce import(...) in require(...), che fallisce su questi pacchetti, e un import() generico risolverebbe i bare specifiers dalla CWD invece che dal node_modules della libreria.
export function resolveEsmEntry(pkg: string): string {
  let dir = __dirname;
  for (let i = 0; i < 10; i++) {
    const pkgJson = path.join(dir, 'node_modules', pkg, 'package.json');
    if (fs.existsSync(pkgJson)) {
      const meta = JSON.parse(fs.readFileSync(pkgJson, 'utf8'));
      const exp = meta.exports;
      let entry: string | undefined;
      if (exp && typeof exp !== 'string') {
        const root = exp['.'];
        if (typeof root === 'string') entry = root;
        else if (root && typeof root === 'object') entry = root.import || root.default;
      } else if (typeof exp === 'string') {
        entry = exp;
      }
      entry = entry || meta.main;
      if (!entry) throw new Error(`Pacchetto ${pkg}: impossibile determinare l'entrypoint`);
      return path.join(dir, 'node_modules', pkg, entry);
    }
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  throw new Error(`Pacchetto ${pkg} non trovato salendo da ${__dirname}`);
}

let _dynamicImport: ((u: string) => Promise<any>) | null = null;
export function getDynamicImport(): (u: string) => Promise<any> {
  if (!_dynamicImport) {
    // import() reale a runtime: TypeScript (module=commonjs) non lo converte in require(), quindi la risoluzione usa le condizioni ESM.
    _dynamicImport = new Function('u', 'return import(u)') as (u: string) => Promise<any>;
  }
  return _dynamicImport;
}

export class PiAiClient extends BaseAiClient {
  private session: any = null;
  private modelRuntime: any = null;
  private runtime: any = null;
  private modelName: string;
  private agentDir: string;
  private piModules: any = null;
  private model: any = null;

  constructor(config: any, systemPrompt?: string) {
    super(config, systemPrompt);
    
    this.modelName = config.ai.modelName || '';
    this.agentDir = resolvePiAgentDir(config.ai.agentDir);
  }

  private async loadPiModules(): Promise<any> {
    if (this.piModules) return this.piModules;

    // I pacchetti PI SDK sono ESM-only (exports solo "import", type: module): li importiamo via file URL risolta esplicitamente (vedi resolveEsmEntry).
    const dynamicImport = getDynamicImport();
    this.piModules = await Promise.all([
      dynamicImport(pathToFileURL(resolveEsmEntry('@earendil-works/pi-coding-agent')).href),
      dynamicImport(pathToFileURL(resolveEsmEntry('@earendil-works/pi-ai')).href),
    ]);

    return this.piModules;
  }

  async initialize(): Promise<void> {
    if (this.runtime) return; // Already initialized

    logger.info('Initializing PI SDK session...');

    // Load PI SDK modules
    const [codingAgent, piAi] = await this.loadPiModules();
    
    const {
      ModelRuntime,
      createAgentSessionRuntime,
      createAgentSessionServices,
      createAgentSessionFromServices,
      SessionManager,
    } = codingAgent;

    // Create model runtime
    this.modelRuntime = await ModelRuntime.create({
      authPath: path.join(this.agentDir, 'auth.json'),
      modelsPath: path.join(this.agentDir, 'models.json'),
    });

    // Override with environment API key if provided
    if (this.config.ai.apiKey) {
      await this.modelRuntime.setRuntimeApiKey('openai', this.config.ai.apiKey);
    }

    // Get model
    let model = null;
    if (this.modelName) {
      // Split solo sul primo '/': il resto può contenere altri '/' (es. id con prefisso provider).
      const slashIdx = this.modelName.indexOf('/');
      const provider = slashIdx === -1 ? this.modelName : this.modelName.slice(0, slashIdx);
      const modelName = slashIdx === -1 ? '' : this.modelName.slice(slashIdx + 1);
      model = this.modelRuntime.getModel(provider, modelName);
      if (!model) {
        throw new Error(`Modello '${this.modelName}' non trovato nel catalogo PI (provider/modello). Controlla ai.model_name e agent/models.json.`);
      }
    } else {
      const available = await this.modelRuntime.getAvailable();
      if (available.length === 0) {
        throw new Error('No available models. Set OPENAI_API_KEY environment variable.');
      }
      model = available[0];
    }
    this.model = model;
    
    // Create runtime factory
    const createRuntime: any = async ({ 
      cwd, 
      sessionManager, 
      sessionStartEvent 
    }: any) => {
      const services = await createAgentSessionServices({ 
        cwd,
        agentDir: this.agentDir,
        // Sistema prompt configurato (ai.default_system_prompt): di default PI caricherebbe solo i file di contesto (AGENTS.md) della cwd.
        resourceLoaderOptions: {
          systemPrompt: this.systemPrompt,
        },
      });
      const result = await createAgentSessionFromServices({
        services,
        sessionManager,
        sessionStartEvent,
        // Modello risolto da ai.model_name: senza di esso la sessione PI userebbe il modello di default (es. openai) ignorando la config.
        model: this.model,
        thinkingLevel: this.config.ai.thinkingLevel || 'medium',
      });
      
      return {
        ...result,
        services,
        diagnostics: services.diagnostics,
      };
    };

    // Create runtime
    this.runtime = await createAgentSessionRuntime(createRuntime, {
      cwd: `${agentDataDir()}/output`,
      agentDir: this.agentDir,
      sessionManager: SessionManager.inMemory(),
    });

    logger.info(`PI SDK session initialized (model: ${this.modelName || this.model?.id})`);
  }

  async analyze(prompt: string, options: AiOptions = {}): Promise<AiResponse> {
    const cwd = options.cwd || `${agentDataDir()}/output`;
    
    // Initialize if not done
    if (!this.runtime) {
      await this.initialize();
    }

    logger.info('Calling PI AI');
    logger.debug(`Prompt length: ${prompt.length} characters`);

    let fullContent = '';
    let capturedError: string | null = null;

    // Set up event handler
    this.runtime.session.subscribe((event: any) => {
      switch (event.type) {
        case 'message_update':
          if (event.assistantMessageEvent?.type === 'text_delta') {
            fullContent += event.assistantMessageEvent.delta;
          }
          break;

        case 'agent_end':
          // Agent finished - extract final message
          if (event.messages && event.messages.length > 0) {
            const lastMsg = event.messages[event.messages.length - 1];
            if (typeof lastMsg === 'string') {
              fullContent = lastMsg;
            } else if (lastMsg.content) {
              if (typeof lastMsg.content === 'string') {
                fullContent = lastMsg.content;
              } else if (Array.isArray(lastMsg.content)) {
                // messaggio a blocchi: prendi solo i blocchi text
                const textFromBlocks = lastMsg.content
                  .filter((b: any) => b?.type === 'text' && typeof b.text === 'string')
                  .map((b: any) => b.text)
                  .join('');
                if (textFromBlocks) fullContent = textFromBlocks;
              } else {
                fullContent = JSON.stringify(lastMsg.content);
              }
            }
          }
          break;

        case 'error':
          capturedError = typeof event.error === 'string'
            ? event.error
            : (event.error?.message || JSON.stringify(event.error) || 'PI AI error');
          break;
      }
    });

    try {
      // Send prompt
      await this.runtime.session.prompt(prompt, {
        cwd,
      });

      // Wait for agent to finish
      await this.runtime.session.agent.waitForIdle();

    } catch (error: any) {
      logger.error('PI AI error:', error);
      throw new Error(`PI AI error: ${error.message}`);
    }

    if (capturedError) {
      logger.error('PI AI error event:', capturedError);
      throw new Error(`PI AI error: ${capturedError}`);
    }

    // Save transcript
    if (options.saveTranscript !== false) {
      try {
        const transcriptDir = options.transcriptDir || path.join(dataDir(), 'logs/transcripts');
        fs.mkdirSync(transcriptDir, { recursive: true });
        
        const timestamp = new Date().toISOString().replace(/[:.]/g, '_');
        const transcriptPath = path.join(transcriptDir, `pi_transcript_${timestamp}.md`);
        
        const transcriptContent = [
          `# PI AI Transcript`,
          `_Generated: ${new Date().toISOString()}_`,
          '',
          '## Prompt',
          prompt,
          '',
          '## Response',
          fullContent,
          ''
        ].join('\n');
        
        fs.writeFileSync(transcriptPath, transcriptContent, 'utf-8');
        logger.debug(`Transcript saved to ${transcriptPath}`);
      } catch (exc) {
        logger.warn('Failed to write transcript:', exc);
      }
    }

    // Process response
    const jsonData = this.extractJson(fullContent);

    // Validate response
    if (!fullContent) {
      throw new Error(
        'PI ha restituito una risposta vuota (nessun evento di errore ricevuto dall\'SDK: possibile problema di rete, timeout o chiave API/modello non valida)'
      );
    }

    logger.info('AI analysis completed');

    return {
      content: fullContent,
      jsonData: jsonData || null
    };
  }

  // Provider da ai.model_name ("<provider>/<modello>"): stessa regola di split usata in initialize().
  private configuredProviderId(): string | null {
    const slashIdx = this.modelName.indexOf('/');
    return slashIdx > 0 ? this.modelName.slice(0, slashIdx) : null;
  }

  async testConnection(): Promise<[boolean, string]> {
    try {
      await this.initialize();
      const available = await this.modelRuntime.getAvailable();
      // getAvailable() ritorna l'intero catalogo PI (tutti i provider in models.json, non solo quello configurato): contare solo il proprio evita di leggere "39 modelli" quando il server locale ne ha 4.
      const providerId = this.configuredProviderId();
      const ownModels = providerId ? available.filter((m: any) => m.provider === providerId) : available;
      return [true, `${ownModels.length} modelli disponibili${providerId ? ` (${providerId})` : ''}`];
    } catch (error: any) {
      logger.warn('PI connection test failed:', error);
      return [false, `Errore: ${error.message}`];
    }
  }

  // Backward compatibility methods
  async listModels(): Promise<any[]> {
    try {
      if (!this.modelRuntime) await this.initialize();
      return await this.modelRuntime.getAvailable();
    } catch (error) {
      return [];
    }
  }

  // Register custom tools for the agent
  registerTool(tool: {
    name: string;
    label: string;
    description: string;
    parameters: any;
    execute: (toolCallId: string, params: any) => Promise<any>;
  }): void {
    // Will be registered during analyze if needed
  }
}
