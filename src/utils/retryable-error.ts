/** Un task la lancia per dire "riaccodami, non fallire". */
export class RetryableTaskError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RetryableTaskError';
  }
}
