import React from 'react';
import TestRenderer, {act, ReactTestRenderer} from 'react-test-renderer';
import {listClients} from '../../../api/clients';
import {Client, PaginatedResponse} from '../../../types/api';
import {useClients} from '../useClients';

let mockFocused = true;
jest.mock('@react-navigation/native', () => ({
  useIsFocused: () => mockFocused,
}));
jest.mock('../../../api/clients', () => ({listClients: jest.fn()}));
jest.mock('../../../api/client', () => ({
  extractApiError: (error: unknown) =>
    error instanceof Error ? error.message : 'Error de API',
}));

const mockedList = jest.mocked(listClients);
const sample: Client = {
  id: 1,
  nombre: 'Ana',
  empresa: null,
  telefono: null,
  email: null,
  direccion: null,
};

function page(
  clients: Client[],
  current = 1,
  total = 1,
): PaginatedResponse<Client> {
  return {
    success: true,
    data: clients,
    meta: {
      total_registros: total,
      pagina_actual: current,
      total_paginas: total,
      por_pagina: 1,
    },
  };
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return {promise, resolve, reject};
}

let current: ReturnType<typeof useClients>;
function Harness({
  search = '',
  enabled = true,
}: {
  search?: string;
  enabled?: boolean;
}) {
  current = useClients(search, enabled);
  return null;
}

describe('Listado de clientes: concurrencia, permisos y paginación', () => {
  let tree: ReactTestRenderer | undefined;
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    mockFocused = true;
    (
      globalThis as {IS_REACT_ACT_ENVIRONMENT?: boolean}
    ).IS_REACT_ACT_ENVIRONMENT = true;
  });
  afterEach(async () => {
    if (tree) {
      await act(async () => tree?.unmount());
    }
    tree = undefined;
    jest.useRealTimers();
  });

  test('ignora la respuesta de una búsqueda antigua aunque llegue al final', async () => {
    const first = deferred<PaginatedResponse<Client>>();
    const second = deferred<PaginatedResponse<Client>>();
    mockedList
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(second.promise);
    await act(async () => {
      tree = TestRenderer.create(<Harness search="Ana" />);
    });
    await act(async () => {
      jest.advanceTimersByTime(300);
    });
    await act(async () => {
      tree?.update(<Harness search="Beto" />);
    });
    await act(async () => {
      jest.advanceTimersByTime(300);
    });
    const beto = {...sample, id: 2, nombre: 'Beto'};
    await act(async () => {
      second.resolve(page([beto]));
    });
    await act(async () => {
      first.resolve(page([sample]));
    });
    expect(current.clients).toEqual([beto]);
    expect(current.loading).toBe(false);
  });

  test('debounce solicita solo el último texto y reinicia la página', async () => {
    mockedList.mockResolvedValue(page([sample]));
    await act(async () => {
      tree = TestRenderer.create(<Harness search="A" />);
    });
    await act(async () => {
      jest.advanceTimersByTime(100);
      tree?.update(<Harness search="Ana" />);
    });
    await act(async () => {
      jest.advanceTimersByTime(300);
    });
    expect(mockedList).toHaveBeenCalledTimes(1);
    expect(mockedList).toHaveBeenLastCalledWith({
      search: 'Ana',
      page: 1,
      per_page: 15,
    });
  });

  test('carga página siguiente una vez y evita duplicar clientes', async () => {
    mockedList.mockResolvedValueOnce(page([sample], 1, 2));
    const next = deferred<PaginatedResponse<Client>>();
    mockedList.mockReturnValueOnce(next.promise);
    await act(async () => {
      tree = TestRenderer.create(<Harness />);
    });
    await act(async () => {
      jest.runOnlyPendingTimers();
    });
    await act(async () => {
      current.loadMore();
      current.loadMore();
    });
    expect(mockedList).toHaveBeenCalledTimes(2);
    const other = {...sample, id: 2, nombre: 'Beto'};
    await act(async () => {
      next.resolve(page([sample, other], 2, 2));
    });
    expect(current.clients).toEqual([sample, other]);
    expect(current.hasMore).toBe(false);
  });

  test('refresca desde página uno conservando la búsqueda actual', async () => {
    mockedList.mockResolvedValue(page([sample]));
    await act(async () => {
      tree = TestRenderer.create(<Harness search="Ana" />);
    });
    await act(async () => {
      jest.advanceTimersByTime(300);
    });
    await act(async () => {
      current.refresh();
    });
    expect(mockedList).toHaveBeenLastCalledWith({
      search: 'Ana',
      page: 1,
      per_page: 15,
    });
    expect(current.refreshing).toBe(false);
  });

  test('conserva la lista y permite reintentar un fallo de paginación', async () => {
    mockedList.mockResolvedValueOnce(page([sample], 1, 2));
    mockedList.mockRejectedValueOnce(new Error('Sin conexión'));
    mockedList.mockResolvedValueOnce(page([{...sample, id: 2}], 2, 2));
    await act(async () => {
      tree = TestRenderer.create(<Harness />);
    });
    await act(async () => {
      jest.runOnlyPendingTimers();
    });
    await act(async () => {
      current.loadMore();
    });
    expect(current.error).toBe('Sin conexión');
    expect(current.clients).toEqual([sample]);
    await act(async () => {
      current.retry();
    });
    expect(current.clients).toHaveLength(2);
    expect(current.error).toBeNull();
  });

  test('no solicita clientes con rol sin acceso', async () => {
    await act(async () => {
      tree = TestRenderer.create(<Harness enabled={false} />);
    });
    await act(async () => {
      jest.runOnlyPendingTimers();
      current.refresh();
    });
    expect(mockedList).not.toHaveBeenCalled();
  });

  test('actualiza al regresar a la pestaña de clientes', async () => {
    mockedList.mockResolvedValue(page([sample]));
    await act(async () => {
      tree = TestRenderer.create(<Harness />);
    });
    await act(async () => {
      jest.runOnlyPendingTimers();
    });
    mockFocused = false;
    await act(async () => {
      tree?.update(<Harness />);
    });
    mockFocused = true;
    await act(async () => {
      tree?.update(<Harness />);
    });
    await act(async () => {
      jest.runOnlyPendingTimers();
    });
    expect(mockedList).toHaveBeenCalledTimes(2);
  });
});
