import { AddressInfo } from 'net';
import { Server } from 'http';
import { createApp } from './app';
import { RadarService } from './application/radarService';
import { AuditService } from './application/auditService';
import { AuditRecord, AuditRepository } from './repositories/auditRepository';

class MemoryRepo implements AuditRepository {
  records: AuditRecord[] = [];
  failing = false;
  async create(d: { request: unknown; result: any }) {
    if (this.failing) throw new Error('mongo down');
    const r = { id: String(this.records.length + 1), createdAt: new Date(), ...d };
    this.records.push(r);
    return r;
  }
  async list() { return { items: [...this.records].reverse(), total: this.records.length }; }
  async findById(id: string) { return this.records.find((r) => r.id === id) ?? null; }
  async deleteById(id: string) {
    const n = this.records.length;
    this.records = this.records.filter((r) => r.id !== id);
    return this.records.length < n;
  }
}

describe('HTTP /radar', () => {
  const repo = new MemoryRepo();
  let server: Server;
  let url: string;

  beforeAll(async () => {
    const app = createApp({ radarService: new RadarService(repo), auditService: new AuditService(repo) });
    server = app.listen(0);
    url = `http://localhost:${(server.address() as AddressInfo).port}`;
  });
  afterAll(() => new Promise<void>((r) => server.close(() => r())));
  beforeEach(() => { repo.records = []; repo.failing = false; });

  const post = (body: unknown) =>
    fetch(`${url}/radar`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

  it('responde con el string exacto {"x":..,"y":..}', async () => {
    const res = await post({ protocols: [], scan: [{ coordinates: { x: 0, y: 40 }, enemies: { type: 'soldier', number: 1 } }] });
    expect(await res.text()).toBe('{"x":0,"y":40}');
  });

  it('audita el body original tal cual, incluidos campos desconocidos', async () => {
    const body = { protocols: ['closest-enemies'], extra: 'x', scan: [{ coordinates: { x: 1, y: 2 }, enemies: { type: 'soldier', number: 1 }, foo: 'bar' }] };
    await post(body);
    expect(repo.records[0]?.request).toEqual(body);
  });

  it('un scan de ~1 MB no da 413', async () => {
    const scan = Array.from({ length: 12000 }, (_, i) => ({ coordinates: { x: i % 100, y: 0 }, enemies: { type: 'soldier', number: 1 } }));
    const res = await post({ protocols: ['closest-enemies'], scan });
    expect(res.status).toBe(200);
  });

  it('si la persistencia falla responde 500 (decisión documentada)', async () => {
    repo.failing = true;
    jest.spyOn(console, 'error').mockImplementation(() => {});
    const res = await post({ protocols: [], scan: [] });
    expect(res.status).toBe(500);
  });

  it('un 400 no se audita', async () => {
    const res = await post({ protocols: ['nope'], scan: [] });
    expect(res.status).toBe(400);
    expect(repo.records).toHaveLength(0);
  });
});
