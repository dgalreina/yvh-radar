import { readFileSync } from 'fs';
import { join } from 'path';
import { selectTarget } from './selectTarget';
import { Protocol } from './protocol';
import { defaultRegistry } from './registry';
import { ScanPoint } from './types';

const pt = (
  x: number,
  y: number,
  type: 'soldier' | 'mech' = 'soldier',
  number = 1,
  allies?: number,
): ScanPoint => ({
  coordinates: { x, y },
  enemies: { type, number },
  ...(allies !== undefined ? { allies } : {}),
});

describe('selectTarget', () => {
  describe('reglas base', () => {
    it('scan vacío -> null', () => {
      expect(selectTarget([], ['closest-enemies'])).toBeNull();
    });

    it('distancia exactamente 100 es válida; 100.01 se ignora', () => {
      expect(selectTarget([pt(0, 100)], [])).toEqual({ x: 0, y: 100 });
      expect(selectTarget([pt(0, 101)], [])).toBeNull();
      expect(selectTarget([pt(60, 80)], [])).toEqual({ x: 60, y: 80 }); // 100 exacto
      expect(selectTarget([pt(70.72, 70.72)], [])).toBeNull(); // ~100.01
    });

    it('ignora puntos sin enemigos (number = 0)', () => {
      expect(selectTarget([pt(0, 5, 'soldier', 0), pt(0, 9)], ['closest-enemies'])).toEqual({
        x: 0,
        y: 9,
      });
    });

    it('sin protocolos devuelve el primer punto válido', () => {
      expect(selectTarget([pt(0, 500), pt(3, 3), pt(1, 1)], [])).toEqual({ x: 3, y: 3 });
    });

    it('empate total: gana el primero en orden de llegada', () => {
      expect(selectTarget([pt(0, 10), pt(10, 0)], ['closest-enemies'])).toEqual({ x: 0, y: 10 });
      expect(selectTarget([pt(10, 0), pt(0, 10)], ['closest-enemies'])).toEqual({ x: 10, y: 0 });
    });

    it('protocolo desconocido lanza error', () => {
      expect(() => selectTarget([pt(1, 1)], ['nope'])).toThrow('Unknown protocol: nope');
    });

    it('protocolos duplicados no cambian el resultado', () => {
      const scan = [pt(0, 50), pt(0, 10)];
      expect(selectTarget(scan, ['closest-enemies', 'closest-enemies'])).toEqual({ x: 0, y: 10 });
    });

    it('no modifica el scan de entrada', () => {
      const scan = [pt(0, 50), pt(0, 10)];
      const copy = JSON.parse(JSON.stringify(scan));
      selectTarget(scan, ['closest-enemies']);
      expect(scan).toEqual(copy);
    });
  });

  describe('protocolos individuales', () => {
    it('closest-enemies', () => {
      expect(selectTarget([pt(0, 40), pt(0, 20), pt(0, 30)], ['closest-enemies'])).toEqual({
        x: 0,
        y: 20,
      });
    });

    it('furthest-enemies ignora los de más de 100', () => {
      expect(selectTarget([pt(0, 40), pt(0, 90), pt(0, 150)], ['furthest-enemies'])).toEqual({
        x: 0,
        y: 90,
      });
    });

    it('avoid-mech descarta mechs', () => {
      expect(selectTarget([pt(0, 1, 'mech'), pt(0, 50)], ['avoid-mech'])).toEqual({ x: 0, y: 50 });
      expect(selectTarget([pt(0, 1, 'mech')], ['avoid-mech'])).toBeNull();
    });

    it('avoid-crossfire descarta puntos con aliados', () => {
      expect(selectTarget([pt(0, 1, 'soldier', 5, 2), pt(0, 50)], ['avoid-crossfire'])).toEqual({
        x: 0,
        y: 50,
      });
      expect(selectTarget([pt(0, 1, 'soldier', 5, 2)], ['avoid-crossfire'])).toBeNull();
    });

    it('allies: 0 explícito cuenta como sin aliados', () => {
      expect(selectTarget([pt(0, 1, 'soldier', 5, 0)], ['avoid-crossfire'])).toEqual({ x: 0, y: 1 });
    });

    it('assist-allies prefiere puntos con aliados', () => {
      expect(selectTarget([pt(0, 10), pt(0, 80, 'soldier', 1, 3)], ['assist-allies'])).toEqual({
        x: 0,
        y: 80,
      });
    });

    it('assist-allies: fallback si no hay aliados (no descarta nada)', () => {
      expect(selectTarget([pt(0, 10), pt(0, 20)], ['assist-allies'])).toEqual({ x: 0, y: 10 });
    });

    it('prioritize-mech prefiere mech; fallback si no hay', () => {
      expect(selectTarget([pt(0, 10), pt(0, 80, 'mech')], ['prioritize-mech'])).toEqual({
        x: 0,
        y: 80,
      });
      expect(selectTarget([pt(0, 10)], ['prioritize-mech'])).toEqual({ x: 0, y: 10 });
    });
  });

  describe('combinaciones y prioridad', () => {
    const scan = [pt(0, 5), pt(0, 60, 'mech'), pt(0, 30, 'mech', 1, 2)];

    it('el orden de los protocolos recibidos no influye', () => {
      const a = selectTarget(scan, ['closest-enemies', 'prioritize-mech']);
      const b = selectTarget(scan, ['prioritize-mech', 'closest-enemies']);
      expect(a).toEqual({ x: 0, y: 30 });
      expect(b).toEqual(a);
    });

    it('preferencias de grupo van antes que las de distancia', () => {
      expect(selectTarget(scan, ['closest-enemies', 'assist-allies'])).toEqual({ x: 0, y: 30 });
      expect(selectTarget(scan, ['furthest-enemies', 'assist-allies'])).toEqual({ x: 0, y: 30 });
    });

    it('assist-allies antes que prioritize-mech', () => {
      const s = [pt(0, 5, 'soldier', 1, 3), pt(0, 6, 'mech')];
      expect(selectTarget(s, ['prioritize-mech', 'assist-allies'])).toEqual({ x: 0, y: 5 });
    });

    it('filtro + comparador: closest-enemies + avoid-mech', () => {
      expect(selectTarget([pt(0, 1, 'mech'), pt(0, 10)], ['avoid-mech', 'closest-enemies'])).toEqual({
        x: 0,
        y: 10,
      });
    });

    it('prioritize-mech + avoid-crossfire: el mech con aliados se descarta', () => {
      const s = [pt(0, 5, 'mech', 1, 4), pt(0, 50, 'mech'), pt(0, 2)];
      expect(
        selectTarget(s, ['closest-enemies', 'prioritize-mech', 'avoid-crossfire']),
      ).toEqual({ x: 0, y: 50 });
    });
  });

  describe('extensibilidad', () => {
    it('un protocolo nuevo se añade solo con registrarlo', () => {
      const biggest: Protocol = {
        name: 'biggest-group',
        priority: 5,
        compare: (a, b) => b.point.enemies.number - a.point.enemies.number,
      };
      const registry = new Map(defaultRegistry).set(biggest.name, biggest);
      const scan = [pt(0, 5, 'soldier', 3), pt(0, 50, 'soldier', 40)];
      expect(selectTarget(scan, ['closest-enemies', 'biggest-group'], registry)).toEqual({
        x: 0,
        y: 50,
      });
    });
  });

  describe('test_cases.txt (criterio de aceptación)', () => {
    const lines = readFileSync(join(__dirname, '../../test_cases.txt'), 'utf-8')
      .split(/\r?\n/)
      .filter((l) => l.trim() !== '' && !l.startsWith('#'));

    it.each(lines.map((l, i) => [i + 1, l] as const))('caso %i', (_n, line) => {
      const sep = line.lastIndexOf('|');
      const input = JSON.parse(line.slice(0, sep));
      const expected = JSON.parse(line.slice(sep + 1));
      expect(selectTarget(input.scan, input.protocols)).toEqual(expected);
    });

    it('hay 13 casos', () => expect(lines).toHaveLength(13));
  });
});
