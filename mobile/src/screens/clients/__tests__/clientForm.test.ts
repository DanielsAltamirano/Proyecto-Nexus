import {Client} from '../../../types/api';
import {
  appendUniqueClients,
  buildClientPayload,
  hasClientChanges,
  makeClientDraft,
  validateClientDraft,
} from '../clientForm';

const client: Client = {
  id: 8,
  nombre: 'Ana López',
  empresa: 'Farmacia Centro',
  telefono: '4431234567',
  email: 'ana@example.com',
  direccion: 'Calle Central 10',
};

describe('Validación de clientes contra el contrato del API', () => {
  test('permite alta con únicamente nombre y omite opcionales vacíos', () => {
    const draft = {...makeClientDraft(), nombre: '  Ana López  '};
    expect(validateClientDraft(draft)).toEqual({});
    expect(buildClientPayload(draft)).toEqual({nombre: 'Ana López'});
  });

  test('rechaza nombre en blanco y límites de nombre, empresa, correo y dirección', () => {
    expect(validateClientDraft(makeClientDraft()).nombre).toBeDefined();
    const errors = validateClientDraft({
      ...makeClientDraft(),
      nombre: 'A'.repeat(256),
      empresa: 'B'.repeat(256),
      email: `${'a'.repeat(250)}@correo.com`,
      direccion: 'C'.repeat(501),
    });
    expect(Object.keys(errors).sort()).toEqual([
      'direccion',
      'email',
      'empresa',
      'nombre',
    ]);
  });

  test('valida correo y teléfono solamente cuando tienen contenido', () => {
    const draft = {
      ...makeClientDraft(),
      nombre: 'Ana',
      email: 'incorrecto',
      telefono: '123',
    };
    expect(validateClientDraft(draft).email).toBeDefined();
    expect(validateClientDraft(draft).telefono).toBeDefined();
    expect(validateClientDraft({...draft, email: '', telefono: ''})).toEqual(
      {},
    );
  });

  test('normaliza un teléfono válido sin ocultar caracteres inválidos', () => {
    const draft = {...makeClientDraft(client), telefono: ' (443) 123-4567 '};
    expect(validateClientDraft(draft, client)).toEqual({});
    expect(buildClientPayload(draft).telefono).toBe('4431234567');
    expect(
      validateClientDraft({...draft, telefono: '443ABC4567'}).telefono,
    ).toBeDefined();
    expect(
      validateClientDraft({...draft, telefono: '+524431234567'}).telefono,
    ).toBeDefined();
  });

  test.each(['empresa', 'telefono', 'email', 'direccion'] as const)(
    'evita anunciar el borrado de %s que el backend ignoraría',
    field => {
      const draft = {...makeClientDraft(client), [field]: '   '};
      expect(validateClientDraft(draft, client)[field]).toContain(
        'no se puede dejar vacío',
      );
    },
  );

  test('permite completar un contacto previamente vacío y editar valores', () => {
    const emptyClient = {...client, telefono: null, email: null};
    const draft = {
      ...makeClientDraft(emptyClient),
      telefono: '4437654321',
      nombre: 'Ana Pérez',
    };
    expect(validateClientDraft(draft, emptyClient)).toEqual({});
    expect(hasClientChanges(draft, emptyClient)).toBe(true);
    expect(hasClientChanges(makeClientDraft(client), client)).toBe(false);
  });

  test('deduplica páginas por ID y conserva datos más recientes del registro', () => {
    const other = {...client, id: 9, nombre: 'Beto'};
    const updated = {...client, telefono: '4437654321'};
    const merged = appendUniqueClients([client], [updated, other]);
    expect(merged).toEqual([updated, other]);
  });
});
