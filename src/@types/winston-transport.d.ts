// Dichiarazione minimale per 'winston-transport': la versione installata non include i tipi e @types/winston-transport non esiste su npm.
declare module 'winston-transport' {
  import { Writable } from 'stream';

  class TransportStream extends Writable {
    constructor(opts: TransportStreamOptions);
    name: string;
    silent?: boolean;
  }

  namespace TransportStream {
    // 'name' opzionale per compatibilita' coi d.ts di winston.
    interface TransportStreamOptions {
      name?: string;
      silent?: boolean;
      [key: string]: any;
    }
  }

  export = TransportStream;
}
