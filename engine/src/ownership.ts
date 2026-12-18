// Where the ownership table comes from.
import { readFile } from 'node:fs/promises';
import type { OwnershipSource } from './engine.ts';
import type { OwnershipTable } from './split.ts';

/** Reads the table from a local JSON file. Used for development and tests. */
export class FileOwnership implements OwnershipSource {
  private readonly path: string;
  constructor(path: string) {
    this.path = path;
  }
  describe() {
    return `file:${this.path}`;
  }
  async load(): Promise<OwnershipTable> {
    return JSON.parse(await readFile(this.path, 'utf8')) as OwnershipTable;
  }
}
