import {Client, ClientPayload} from '../../types/api';
import {isValidEmail, isValidPhoneMX} from '../../utils/validators';

export interface ClientDraft {
  nombre: string;
  empresa: string;
  telefono: string;
  email: string;
  direccion: string;
}

export type ClientField = keyof ClientDraft;
export type ClientErrors = Partial<Record<ClientField, string>>;

const optionalFields: Array<Exclude<ClientField, 'nombre'>> = [
  'empresa',
  'telefono',
  'email',
  'direccion',
];

export function makeClientDraft(client?: Client): ClientDraft {
  return {
    nombre: client?.nombre ?? '',
    empresa: client?.empresa ?? '',
    telefono: client?.telefono ?? '',
    email: client?.email ?? '',
    direccion: client?.direccion ?? '',
  };
}

export function validateClientDraft(
  draft: ClientDraft,
  original?: Client,
): ClientErrors {
  const errors: ClientErrors = {};
  const name = draft.nombre.trim();
  if (!name) {
    errors.nombre = 'Escribe el nombre del cliente.';
  } else if (name.length > 255) {
    errors.nombre = 'El nombre debe tener como máximo 255 caracteres.';
  }

  if (draft.empresa.trim().length > 255) {
    errors.empresa = 'La empresa debe tener como máximo 255 caracteres.';
  }
  if (draft.email.trim().length > 255) {
    errors.email = 'El correo debe tener como máximo 255 caracteres.';
  } else if (draft.email.trim() && !isValidEmail(draft.email)) {
    errors.email = 'Escribe un correo válido, por ejemplo cliente@correo.com.';
  }
  if (draft.telefono.trim() && !isValidPhoneMX(draft.telefono)) {
    errors.telefono = 'Escribe un teléfono mexicano de 10 dígitos.';
  }
  if (draft.direccion.trim().length > 500) {
    errors.direccion = 'La dirección debe tener como máximo 500 caracteres.';
  }

  // ClientController::update descarta null; ConvertEmptyStringsToNull convierte
  // los campos vacíos en null. No anunciar una eliminación que el API ignora.
  if (original) {
    for (const field of optionalFields) {
      if (original[field]?.trim() && !draft[field].trim()) {
        errors[field] =
          'Este dato no se puede dejar vacío al editar. Puedes reemplazarlo por otro valor.';
      }
    }
  }

  return errors;
}

export function buildClientPayload(draft: ClientDraft): ClientPayload {
  const payload: ClientPayload = {nombre: draft.nombre.trim()};
  for (const field of optionalFields) {
    const value = draft[field].trim();
    if (value) {
      payload[field] =
        field === 'telefono' ? value.replace(/[\s()-]/g, '') : value;
    }
  }
  return payload;
}

export function hasClientChanges(
  draft: ClientDraft,
  original?: Client,
): boolean {
  const initial = makeClientDraft(original);
  return (Object.keys(draft) as ClientField[]).some(
    field => draft[field].trim() !== initial[field].trim(),
  );
}

export function appendUniqueClients(
  previous: Client[],
  incoming: Client[],
): Client[] {
  const byId = new Map(previous.map(client => [client.id, client]));
  incoming.forEach(client => byId.set(client.id, client));
  return [...byId.values()];
}
