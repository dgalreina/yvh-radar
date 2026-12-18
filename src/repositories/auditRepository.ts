import { Coordinates } from '../domain/types';

export interface AuditRecord {
  id: string;
  request: unknown;
  result: Coordinates | null;
  createdAt: Date;
}

export interface NewAudit {
  request: unknown;
  result: Coordinates | null;
}

export interface AuditRepository {
  create(data: NewAudit): Promise<AuditRecord>;
  /** Ordenado por createdAt descendente. */
  list(opts: { limit: number; skip: number }): Promise<{ items: AuditRecord[]; total: number }>;
  findById(id: string): Promise<AuditRecord | null>;
  /** true si existía y se borró. */
  deleteById(id: string): Promise<boolean>;
}
