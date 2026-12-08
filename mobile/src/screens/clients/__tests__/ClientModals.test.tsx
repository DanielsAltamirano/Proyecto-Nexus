import React from 'react';
import TestRenderer, {act, ReactTestRenderer} from 'react-test-renderer';
import {TextInput} from 'react-native';
import {createClient, getClient, updateClient} from '../../../api/clients';
import {Client} from '../../../types/api';
import {ClientDetailModal} from '../ClientDetailModal';
import {ClientFormModal} from '../ClientFormModal';
import {ClientButton, ClientError} from '../ClientUI';

let mockRoles = ['admin'];
jest.mock('../../../context/AuthContext', () => ({
  useAuth: () => ({
    hasRole: (allowed: string[]) =>
      mockRoles.some(role => allowed.includes(role)),
  }),
}));
jest.mock('../../../api/clients', () => ({
  createClient: jest.fn(),
  updateClient: jest.fn(),
  getClient: jest.fn(),
}));
jest.mock('../../../api/client', () => ({
  extractApiError: (error: unknown) =>
    error instanceof Error ? error.message : 'Error de API',
}));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: require('react-native').View,
}));

const createMock = jest.mocked(createClient);
const updateMock = jest.mocked(updateClient);
const getMock = jest.mocked(getClient);
const sample: Client = {
  id: 1,
  nombre: 'Ana',
  empresa: null,
  telefono: '4431234567',
  email: 'ana@example.com',
  direccion: null,
};

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>(res => {
    resolve = res;
  });
  return {promise, resolve};
}

function input(tree: ReactTestRenderer, field: string) {
  const node = tree.root
    .findAllByType(TextInput)
    .find(item => item.props.testID === `client-${field}`);
  if (!node) {
    throw new Error(`No se encontró campo ${field}`);
  }
  return node;
}

function saveButton(tree: ReactTestRenderer) {
  const node = tree.root
    .findAllByType(ClientButton)
    .find(item => item.props.testID === 'save-client');
  if (!node) {
    throw new Error('No se encontró guardar');
  }
  return node;
}

describe('Formularios y detalle CRM', () => {
  let tree: ReactTestRenderer | undefined;
  beforeEach(() => {
    jest.clearAllMocks();
    mockRoles = ['admin'];
    (
      globalThis as {IS_REACT_ACT_ENVIRONMENT?: boolean}
    ).IS_REACT_ACT_ENVIRONMENT = true;
  });
  afterEach(async () => {
    if (tree) {
      await act(async () => tree?.unmount());
    }
    tree = undefined;
  });

  test('impide doble envío y notifica el cliente devuelto por el servidor', async () => {
    const pending = deferred<Awaited<ReturnType<typeof createClient>>>();
    createMock.mockReturnValue(pending.promise);
    const saved = jest.fn();
    await act(async () => {
      tree = TestRenderer.create(
        <ClientFormModal onClose={jest.fn()} onSaved={saved} />,
      );
    });
    await act(async () => {
      input(tree!, 'nombre').props.onChangeText(' Ana ');
    });
    await act(async () => {
      const save = saveButton(tree!).props.onPress;
      save();
      save();
    });
    expect(createMock).toHaveBeenCalledTimes(1);
    expect(createMock).toHaveBeenCalledWith({nombre: 'Ana'});
    await act(async () => {
      pending.resolve({success: true, message: 'Guardado', data: sample});
    });
    expect(saved).toHaveBeenCalledWith(sample, 'Cliente registrado.');
  });

  test('rechaza correo y teléfono inválidos antes de llamar al API', async () => {
    await act(async () => {
      tree = TestRenderer.create(
        <ClientFormModal onClose={jest.fn()} onSaved={jest.fn()} />,
      );
    });
    await act(async () => {
      input(tree!, 'nombre').props.onChangeText('Ana');
      input(tree!, 'email').props.onChangeText('no-es-correo');
      input(tree!, 'telefono').props.onChangeText('123');
    });
    await act(async () => {
      saveButton(tree!).props.onPress();
    });
    expect(createMock).not.toHaveBeenCalled();
    expect(input(tree!, 'email').props.accessibilityHint).toContain(
      'correo válido',
    );
    expect(input(tree!, 'telefono').props.accessibilityHint).toContain(
      '10 dígitos',
    );
  });

  test('conserva el formulario ante un error de servidor y permite reintentar', async () => {
    createMock.mockRejectedValueOnce(new Error('Acceso denegado (403)'));
    createMock.mockResolvedValueOnce({
      success: true,
      message: 'Guardado',
      data: sample,
    });
    const saved = jest.fn();
    await act(async () => {
      tree = TestRenderer.create(
        <ClientFormModal onClose={jest.fn()} onSaved={saved} />,
      );
    });
    await act(async () => {
      input(tree!, 'nombre').props.onChangeText('Ana');
    });
    await act(async () => {
      saveButton(tree!).props.onPress();
    });
    expect(input(tree!, 'nombre').props.value).toBe('Ana');
    expect(tree!.root.findByType(ClientError).props.message).toBe(
      'Acceso denegado (403)',
    );
    expect(saved).not.toHaveBeenCalled();
    await act(async () => {
      saveButton(tree!).props.onPress();
    });
    expect(saved).toHaveBeenCalledTimes(1);
  });

  test('edita mediante PUT y bloquea vaciar un contacto que el backend conservaría', async () => {
    updateMock.mockResolvedValue({
      success: true,
      message: 'Guardado',
      data: {...sample, telefono: '4437654321'},
    });
    const saved = jest.fn();
    await act(async () => {
      tree = TestRenderer.create(
        <ClientFormModal client={sample} onClose={jest.fn()} onSaved={saved} />,
      );
    });
    await act(async () => {
      input(tree!, 'telefono').props.onChangeText('');
    });
    await act(async () => {
      saveButton(tree!).props.onPress();
    });
    expect(updateMock).not.toHaveBeenCalled();
    expect(input(tree!, 'telefono').props.accessibilityHint).toContain(
      'no se puede dejar vacío',
    );
    await act(async () => {
      input(tree!, 'telefono').props.onChangeText('4437654321');
    });
    await act(async () => {
      saveButton(tree!).props.onPress();
    });
    expect(updateMock).toHaveBeenCalledWith(
      1,
      expect.objectContaining({telefono: '4437654321'}),
    );
    expect(saved).toHaveBeenCalledTimes(1);
  });

  test('impide guardar si el usuario pierde el permiso antes de enviar', async () => {
    const close = jest.fn();
    const saved = jest.fn();
    await act(async () => {
      tree = TestRenderer.create(
        <ClientFormModal onClose={close} onSaved={saved} />,
      );
    });
    await act(async () => {
      input(tree!, 'nombre').props.onChangeText('Ana');
    });
    mockRoles = ['cliente'];
    await act(async () => {
      tree?.update(<ClientFormModal onClose={close} onSaved={saved} />);
    });
    await act(async () => {
      saveButton(tree!).props.onPress();
    });
    expect(createMock).not.toHaveBeenCalled();
    expect(saveButton(tree!).props.disabled).toBe(true);
  });

  test('consulta detalle por ID y no deja que una respuesta antigua sustituya al cliente actual', async () => {
    const first = deferred<Awaited<ReturnType<typeof getClient>>>();
    const second = deferred<Awaited<ReturnType<typeof getClient>>>();
    getMock
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(second.promise);
    const edit = jest.fn();
    const close = jest.fn();
    await act(async () => {
      tree = TestRenderer.create(
        <ClientDetailModal clientId={1} onClose={close} onEdit={edit} />,
      );
    });
    await act(async () => {
      tree?.update(
        <ClientDetailModal clientId={2} onClose={close} onEdit={edit} />,
      );
    });
    const beto = {...sample, id: 2, nombre: 'Beto'};
    await act(async () => {
      second.resolve({success: true, data: beto});
    });
    await act(async () => {
      first.resolve({success: true, data: sample});
    });
    await act(async () => {
      tree!.root.findByType(ClientButton).props.onPress();
    });
    expect(edit).toHaveBeenCalledWith(beto);
    expect(getMock).toHaveBeenNthCalledWith(1, 1);
    expect(getMock).toHaveBeenNthCalledWith(2, 2);
  });

  test('un detalle no encontrado muestra error recuperable sin botón editar', async () => {
    getMock.mockRejectedValue(new Error('Cliente no encontrado (404)'));
    await act(async () => {
      tree = TestRenderer.create(
        <ClientDetailModal
          clientId={99}
          onClose={jest.fn()}
          onEdit={jest.fn()}
        />,
      );
    });
    expect(tree!.root.findByType(ClientError).props.message).toContain('404');
    expect(tree!.root.findByType(ClientButton).props.label).toBe(
      'Reintentar consulta',
    );
  });
});
