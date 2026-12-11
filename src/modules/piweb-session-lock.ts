// Mutex di processo: mai due sessioni PI Web in corso insieme (hardware condiviso).
class PiWebSessionLock {
  private busy = false;

  /** Attende (polling leggero) finche' il lock e' libero, poi lo acquisisce. */
  async acquire(): Promise<void> {
    while (this.busy) {
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
    this.busy = true;
  }

  release(): void {
    this.busy = false;
  }
}

/** Istanza singleton condivisa da tutti i chiamanti nel processo. */
export const piWebSessionLock = new PiWebSessionLock();
