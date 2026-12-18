import mongoose from 'mongoose';
import { config } from './config';
import { createApp } from './app';
import { MongoAuditRepository } from './repositories/mongoAuditRepository';
import { RadarService } from './application/radarService';
import { AuditService } from './application/auditService';

async function main() {
  await mongoose.connect(config.mongoUri);
  const repo = new MongoAuditRepository();
  const app = createApp({ radarService: new RadarService(repo), auditService: new AuditService(repo) });
  const server = app.listen(config.port, () => console.log(`YVH radar listening on :${config.port}`));

  const shutdown = () => server.close(() => mongoose.disconnect().then(() => process.exit(0)));
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error('Fatal:', err);
  process.exit(1);
});
