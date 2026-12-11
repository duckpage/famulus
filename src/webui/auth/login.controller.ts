/** Stato di autenticazione della Web UI, inizializzato dal server. */
import { AuthStore, FileAuthStore, DEFAULT_PASSWORD } from './store';

class LoginController {
  private store: AuthStore = new FileAuthStore();

  useStore(store: AuthStore): void {
    this.store = store;
  }

  async validatePassword(password: string): Promise<boolean> {
    return this.store.validatePassword(password);
  }

  async isDefaultPassword(): Promise<boolean> {
    return this.store.isDefaultPassword();
  }

  async getMustChange(): Promise<boolean> {
    return this.store.getMustChange();
  }

  async changePassword(password: string): Promise<void> {
    await this.store.changePassword(password);
  }
}

export { DEFAULT_PASSWORD };
export const loginController = new LoginController();
