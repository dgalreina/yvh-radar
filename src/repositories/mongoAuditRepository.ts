import { Schema, model, Document } from 'mongoose';
import { AuditRecord, AuditRepository, NewAudit } from './auditRepository';

interface AuditDoc extends Document {
  request: unknown;
  result: { x: number; y: number } | null;
  createdAt: Date;
}

const auditSchema = new Schema<AuditDoc>(
  {
    request: { type: Schema.Types.Mixed, required: true },
    result: { type: Schema.Types.Mixed, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false, minimize: false },
);
auditSchema.index({ createdAt: -1 });

const AuditModel = model<AuditDoc>('Audit', auditSchema);

const toRecord = (d: AuditDoc): AuditRecord => ({
  id: d._id.toString(),
  request: d.request,
  result: d.result ?? null,
  createdAt: d.createdAt,
});

export class MongoAuditRepository implements AuditRepository {
  async create(data: NewAudit): Promise<AuditRecord> {
    return toRecord(await AuditModel.create(data));
  }

  async list({ limit, skip }: { limit: number; skip: number }) {
    const [docs, total] = await Promise.all([
      AuditModel.find().sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit).exec(),
      AuditModel.countDocuments().exec(),
    ]);
    return { items: docs.map(toRecord), total };
  }

  async findById(id: string): Promise<AuditRecord | null> {
    const d = await AuditModel.findById(id).exec();
    return d ? toRecord(d) : null;
  }

  async deleteById(id: string): Promise<boolean> {
    return (await AuditModel.findByIdAndDelete(id).exec()) !== null;
  }
}
