import React, {useEffect, useRef, useState} from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
} from 'react-native';
import {createClient, updateClient} from '../../api/clients';
import {extractApiError} from '../../api/client';
import {useAuth} from '../../context/AuthContext';
import {colors, radii} from '../../theme/colors';
import {Client} from '../../types/api';
import {
  buildClientPayload,
  ClientErrors,
  ClientField,
  hasClientChanges,
  makeClientDraft,
  validateClientDraft,
} from './clientForm';
import {
  ClientButton,
  ClientError,
  ClientModalLayout,
  clientStyles,
} from './ClientUI';

export interface ClientFormModalProps {
  client?: Client;
  onClose: () => void;
  onSaved: (client: Client, message: string) => void;
}

const CLIENT_ROLES = [
  'admin',
  'superadmin',
  'Personal de Mostrador',
  'compras',
  'Doctor',
];

interface FieldProps {
  label: string;
  field: ClientField;
  value: string;
  error?: string;
  onChange: (field: ClientField, value: string) => void;
  editable: boolean;
  maxLength: number;
  placeholder: string;
  keyboardType?: TextInputProps['keyboardType'];
  autoCapitalize?: TextInputProps['autoCapitalize'];
  multiline?: boolean;
}

function Field({
  label,
  field,
  value,
  error,
  onChange,
  editable,
  maxLength,
  placeholder,
  keyboardType,
  autoCapitalize = 'sentences',
  multiline = false,
}: FieldProps) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        testID={`client-${field}`}
        accessibilityLabel={label}
        accessibilityHint={error}
        value={value}
        onChangeText={text => onChange(field, text)}
        editable={editable}
        maxLength={maxLength}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize}
        autoCorrect={field !== 'email' && field !== 'telefono'}
        multiline={multiline}
        textAlignVertical={multiline ? 'top' : 'center'}
        style={[
          styles.input,
          multiline && styles.multiline,
          Boolean(error) && styles.inputError,
        ]}
      />
      {error ? (
        <Text accessibilityLiveRegion="polite" style={styles.fieldError}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

export function ClientFormModal({
  client,
  onClose,
  onSaved,
}: ClientFormModalProps) {
  const {hasRole} = useAuth();
  const [draft, setDraft] = useState(() => makeClientDraft(client));
  const [errors, setErrors] = useState<ClientErrors>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const mounted = useRef(true);
  const submitting = useRef(false);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const editing = Boolean(client);
  const canManage = hasRole(CLIENT_ROLES);
  const permissionRef = useRef(canManage);
  permissionRef.current = canManage;

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  function change(field: ClientField, value: string) {
    setDraft(current => ({...current, [field]: value}));
    setErrors(current => ({...current, [field]: undefined}));
    setApiError(null);
  }

  function requestClose() {
    if (submitting.current) {
      return;
    }
    if (hasClientChanges(draft, client)) {
      Alert.alert(
        '¿Descartar cambios?',
        'Los datos que no hayas guardado se perderán.',
        [
          {text: 'Seguir editando', style: 'cancel'},
          {
            text: 'Descartar',
            style: 'destructive',
            onPress: onClose,
          },
        ],
      );
    } else {
      onClose();
    }
  }

  async function save() {
    if (submitting.current) {
      return;
    }
    if (!permissionRef.current) {
      setApiError('Tu usuario no tiene permiso para guardar clientes.');
      return;
    }
    const fieldErrors = validateClientDraft(draft, client);
    setErrors(fieldErrors);
    setApiError(null);
    if (Object.keys(fieldErrors).length > 0) {
      scrollRef.current?.scrollTo({y: 0, animated: true});
      return;
    }

    submitting.current = true;
    setSaving(true);
    let completed = false;
    try {
      const payload = buildClientPayload(draft);
      const response = client
        ? await updateClient(client.id, payload)
        : await createClient(payload);
      if (!response.success) {
        throw new Error(
          response.message || 'No fue posible guardar el cliente.',
        );
      }
      completed = true;
      if (mounted.current) {
        onSaved(
          response.data,
          editing ? 'Cliente actualizado.' : 'Cliente registrado.',
        );
      }
    } catch (failure) {
      if (mounted.current) {
        setApiError(extractApiError(failure));
        scrollRef.current?.scrollTo({y: 0, animated: true});
      }
    } finally {
      if (!completed) {
        submitting.current = false;
        if (mounted.current) {
          setSaving(false);
        }
      }
    }
  }

  return (
    <ClientModalLayout
      title={editing ? 'Editar cliente' : 'Nuevo cliente'}
      subtitle="NEXUS · CLIENTES"
      onClose={requestClose}
      closeDisabled={saving}>
      <KeyboardAvoidingView
        style={clientStyles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          ref={scrollRef}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={clientStyles.content}>
          <Text style={clientStyles.body}>
            {editing
              ? 'Actualiza el nombre y los datos de contacto del cliente.'
              : 'Registra los datos del cliente para identificarlo en tus operaciones.'}{' '}
            El nombre es obligatorio; los demás campos son opcionales al
            registrar.
          </Text>
          {apiError ? <ClientError message={apiError} /> : null}
          {!canManage ? (
            <ClientError message="Tu usuario no tiene permiso para guardar clientes." />
          ) : null}
          {Object.values(errors).some(Boolean) ? (
            <ClientError message="Revisa los campos señalados antes de guardar." />
          ) : null}
          <View style={clientStyles.card}>
            <Text style={clientStyles.sectionTitle}>Datos generales</Text>
            <Field
              label="Nombre completo *"
              field="nombre"
              value={draft.nombre}
              error={errors.nombre}
              onChange={change}
              editable={!saving && canManage}
              maxLength={255}
              placeholder="Ej. María López"
              autoCapitalize="words"
            />
            <Field
              label="Empresa"
              field="empresa"
              value={draft.empresa}
              error={errors.empresa}
              onChange={change}
              editable={!saving && canManage}
              maxLength={255}
              placeholder="Opcional"
              autoCapitalize="words"
            />
          </View>
          <View style={clientStyles.card}>
            <Text style={clientStyles.sectionTitle}>Contacto</Text>
            <Field
              label="Teléfono (10 dígitos)"
              field="telefono"
              value={draft.telefono}
              error={errors.telefono}
              onChange={change}
              editable={!saving && canManage}
              maxLength={50}
              placeholder="Ej. 4431234567"
              keyboardType="phone-pad"
              autoCapitalize="none"
            />
            <Field
              label="Correo electrónico"
              field="email"
              value={draft.email}
              error={errors.email}
              onChange={change}
              editable={!saving && canManage}
              maxLength={255}
              placeholder="cliente@correo.com"
              keyboardType="email-address"
              autoCapitalize="none"
            />
            <Field
              label="Dirección"
              field="direccion"
              value={draft.direccion}
              error={errors.direccion}
              onChange={change}
              editable={!saving && canManage}
              maxLength={500}
              placeholder="Calle, número, colonia y ciudad"
              multiline
            />
          </View>
        </ScrollView>
        <View style={clientStyles.footer}>
          <ClientButton
            testID="save-client"
            label={
              saving
                ? 'Guardando…'
                : editing
                ? 'Guardar cambios'
                : 'Registrar cliente'
            }
            onPress={() => save()}
            loading={saving}
            disabled={
              !canManage || (editing && !hasClientChanges(draft, client))
            }
          />
          <ClientButton
            label="Cancelar"
            onPress={requestClose}
            secondary
            disabled={saving}
          />
        </View>
      </KeyboardAvoidingView>
    </ClientModalLayout>
  );
}

const styles = StyleSheet.create({
  field: {gap: 7},
  label: {color: colors.textSecondary, fontSize: 14, fontWeight: '700'},
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.input,
    paddingHorizontal: 13,
    paddingVertical: 11,
    backgroundColor: colors.background,
    color: colors.text,
    fontSize: 16,
  },
  multiline: {minHeight: 100},
  inputError: {borderColor: colors.danger},
  fieldError: {color: colors.danger, fontSize: 13, lineHeight: 18},
});
