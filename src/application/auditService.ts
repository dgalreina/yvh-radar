import { AuditRecord, AuditRepository } from '../repositories/auditRepository';
import { NotFoundError } from './errors';

export class AuditService {
  constructor(private readonly audits: AuditRepository) {}

  list(opts: { limit: number; skip: number }) {
    return this.audits.list(opts);
  }

  async get(id: string): Promise<AuditRecord> {
    const record = await this.audits.findById(id);
    if (!record) throw new NotFoundError(`Audit ${id} not found`);
    return record;
  }

  async remove(id: string): Promise<void> {
    if (!(await this.audits.deleteById(id))) throw new NotFoundError(`Audit ${id} not found`);
  }
}
