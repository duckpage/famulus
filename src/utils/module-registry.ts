// Module instances for the Web UI (config tabs) without starting an agent: same sources as FamulusAgent, no isAvailable()/setup().
import { BaseModule } from '../types/module';
import { moduleInstances } from '../core/module-loader';

export function discoverModuleInstances(config?: any): BaseModule[] {
  return moduleInstances(config);
}
