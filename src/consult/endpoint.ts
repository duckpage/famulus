// Where the Pi extension finds the core's consult endpoint: a file in the Pi profile, readable only by the container user.
import * as path from 'path';

export interface ConsultEndpoint {
  url: string;
  token: string;
}

export function consultEndpointPath(agentDir: string): string {
  return path.join(agentDir, 'famulus-consult.json');
}
