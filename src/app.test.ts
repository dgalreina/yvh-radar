import { AddressInfo } from 'net';
import { Server } from 'http';
import { createApp } from './app';
import { RadarService } from './application/radarService';
import { AuditService } from './application/auditService';
import { MAX_PROTOCOLS, MAX_SCAN_POINTS } from './http/schemas/radarSchema';
import { MAX_ERROR_DETAILS } from './http/middleware/validate';
import { AuditRecord, AuditRepository } from './repositories/auditRepository';

class MemoryRepo implements AuditRepository {
  records: AuditRecord[] = [];
  failing = false;
  private seq = 0;
  async create(d: { request: unknown; result: any }) {
    if (this.failing) throw new Error('mongo down');
    const r = { id: (++this.seq).toString(16).padStart(24, '0'), createdAt: new Date(), ...d };
    this.records.push(r);
    return r;
  }
  async list({ limit, skip }: { limit: number; skip: number }) {
    return { items: [...this.records].reverse().slice(skip, skip + limit), total: this.records.length };
  }
  async findById(id: string) { return this.records.find((r) => r.id === id) ?? null; }
  async deleteById(id: string) {
    const n = this.records.length;
    this.records = this.records.filter((r) => r.id !== id);
    return this.records.length < n;
  }
}

describe('HTTP', () => {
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

  describe('límites de tamaño', () => {
    const point = { coordinates: { x: 1, y: 2 }, enemies: { type: 'soldier', number: 1 } };

    it('acepta el máximo de puntos', async () => {
      const res = await post({ protocols: [], scan: Array(MAX_SCAN_POINTS).fill(point) });
      expect(res.status).toBe(200);
    });

    it.each([
      ['scan', { protocols: [], scan: Array(MAX_SCAN_POINTS + 1).fill(1) }],
      ['protocols', { protocols: Array(MAX_PROTOCOLS + 1).fill(1), scan: [] }],
    ])('%s demasiado largo -> 400 con un único error, sin validar los elementos', async (path, body) => {
      const res = await post(body);
      expect(res.status).toBe(400);
      const { details } = (await res.json()) as { details: { path: string }[] };
      expect(details.map((d) => d.path)).toEqual([path]);
    });

    it('un 400 devuelve como mucho MAX_ERROR_DETAILS errores', async () => {
      const res = await post({ protocols: [], scan: Array(1000).fill(1) });
      expect(res.status).toBe(400);
      expect(((await res.json()) as { details: unknown[] }).details).toHaveLength(MAX_ERROR_DETAILS);
    });
  });

  describe('/audit', () => {
    const UNKNOWN_ID = 'f'.repeat(24);
    const seed = async (n: number) => {
      for (let i = 1; i <= n; i++) await repo.create({ request: { n: i }, result: { x: i, y: 0 } });
    };
    const get = (path: string) => fetch(`${url}${path}`);
    const del = (id: string) => fetch(`${url}/audit/${id}`, { method: 'DELETE' });

    it('lista un array, lo más reciente primero, con el total en X-Total-Count', async () => {
      await seed(3);
      const res = await get('/audit?limit=1&skip=1');
      expect(res.status).toBe(200);
      expect(res.headers.get('x-total-count')).toBe('3');
      expect(await res.json()).toMatchObject([{ request: { n: 2 }, result: { x: 2, y: 0 } }]);
    });

    it('limit: 20 por defecto y recortado a 100', async () => {
      await seed(105);
      expect(await (await get('/audit')).json()).toHaveLength(20);
      expect(await (await get('/audit?limit=500')).json()).toHaveLength(100);
    });

    it.each(['limit=abc', 'limit=0', 'limit=-1', 'limit=1.5', 'skip=-1', 'skip=abc'])('%s -> 400', async (q) => {
      expect((await get(`/audit?${q}`)).status).toBe(400);
    });

    it('devuelve el detalle de un registro', async () => {
      await seed(1);
      const { id } = repo.records[0]!;
      const res = await get(`/audit/${id}`);
      expect(res.status).toBe(200);
      expect(await res.json()).toMatchObject({ id, request: { n: 1 }, result: { x: 1, y: 0 } });
    });

    it('borra un registro: 204 y después 404', async () => {
      await seed(1);
      const { id } = repo.records[0]!;
      expect((await del(id)).status).toBe(204);
      expect((await del(id)).status).toBe(404);
      expect((await get(`/audit/${id}`)).status).toBe(404);
    });

    it('id inexistente -> 404 e id con formato inválido -> 400, en GET y DELETE', async () => {
      const notFound = await get(`/audit/${UNKNOWN_ID}`);
      expect(notFound.status).toBe(404);
      expect(await notFound.json()).toEqual({ error: `Audit ${UNKNOWN_ID} not found` });
      expect((await del(UNKNOWN_ID)).status).toBe(404);
      expect((await get('/audit/zzz')).status).toBe(400);
      expect((await del('zzz')).status).toBe(400);
    });
  });
});
