import { Coordinates, ScanPoint } from '../domain/types';
import { selectTarget } from '../domain/selectTarget';
import { AuditRepository } from '../repositories/auditRepository';

export interface RadarRequest {
  protocols: string[];
  scan: ScanPoint[];
}

export class RadarService {
  constructor(private readonly audits: AuditRepository) {}

  /** Calcula el objetivo y audita petición + resultado (también cuando es null). */
  async process(request: RadarRequest): Promise<Coordinates | null> {
    const result = selectTarget(request.scan, request.protocols);
    await this.audits.create({ request, result });
    return result;
  }
}
