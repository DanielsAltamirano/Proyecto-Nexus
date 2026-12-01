import React, {useState} from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {healthRequest} from '../../api/auth';
import {extractApiError} from '../../api/client';
import {useAuth} from '../../context/AuthContext';
import {colors} from '../../theme/colors';

export function LoginScreen() {
  const {login, apiBaseUrl, updateApiBaseUrl} = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [showServerConfig, setShowServerConfig] = useState(false);
  const [serverUrlInput, setServerUrlInput] = useState(apiBaseUrl);
  const [healthStatus, setHealthStatus] = useState<string | null>(null);
  const [isTestingHealth, setIsTestingHealth] = useState(false);

  async function handleLogin() {
    setErrorMessage(null);

    if (!email.trim() || !password) {
      setErrorMessage('Ingresa tu correo electrónico y contraseña.');
      return;
    }

    setIsSubmitting(true);
    try {
      await login(email, password);
    } catch (error) {
      setErrorMessage(extractApiError(error));
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleTestConnection() {
    setHealthStatus(null);
    setErrorMessage(null);

    if (!serverUrlInput.trim()) {
      setHealthStatus('Ingresa una URL válida (ej. http://10.0.2.2:8000/api/v1).');
      return;
    }

    setIsTestingHealth(true);
    try {
      const normalized = await updateApiBaseUrl(serverUrlInput);
      setServerUrlInput(normalized);
      const res = await healthRequest();
      setHealthStatus(
        `Conectado (${res.service}) · Base de datos: ${res.database}`,
      );
    } catch (error) {
      setHealthStatus(`Error: ${extractApiError(error)}`);
    } finally {
      setIsTestingHealth(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled">
        <View style={styles.brandCard}>
          <Text style={styles.brandBadge}>NEXUS ERP · ANDROID</Text>
          <Text style={styles.title}>Iniciar Sesión</Text>
          <Text style={styles.subtitle}>
            Conecta con tu servidor Laravel + MySQL para operar CRM, Inventario y
            POS móvil.
          </Text>
        </View>

        <View style={styles.formCard}>
          {errorMessage ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{errorMessage}</Text>
            </View>
          ) : null}

          <Text style={styles.label}>Correo electrónico</Text>
          <TextInput
            style={styles.input}
            value={email}
            onChangeText={setEmail}
            placeholder="admin@nexuserp.com"
            placeholderTextColor={colors.muted}
            autoCapitalize="none"
            keyboardType="email-address"
            editable={!isSubmitting}
          />

          <Text style={styles.label}>Contraseña</Text>
          <TextInput
            style={styles.input}
            value={password}
            onChangeText={setPassword}
            placeholder="••••••••"
            placeholderTextColor={colors.muted}
            secureTextEntry
            editable={!isSubmitting}
          />

          <Pressable
            style={[
              styles.primaryButton,
              isSubmitting && styles.buttonDisabled,
            ]}
            onPress={handleLogin}
            disabled={isSubmitting}>
            {isSubmitting ? (
              <ActivityIndicator color={colors.surface} />
            ) : (
              <Text style={styles.primaryButtonText}>Entrar al Sistema</Text>
            )}
          </Pressable>
        </View>

        <View style={styles.serverSection}>
          <Pressable
            style={styles.serverToggle}
            onPress={() => setShowServerConfig(prev => !prev)}>
            <Text style={styles.serverToggleText}>
              {showServerConfig
                ? 'Ocultar configuración de servidor'
                : 'Configurar URL del servidor Laravel'}
            </Text>
          </Pressable>

          {showServerConfig ? (
            <View style={styles.serverBox}>
              <Text style={styles.label}>URL base del API v1</Text>
              <TextInput
                style={styles.input}
                value={serverUrlInput}
                onChangeText={setServerUrlInput}
                placeholder="http://10.0.2.2:8000/api/v1"
                placeholderTextColor={colors.muted}
                autoCapitalize="none"
                autoCorrect={false}
              />
              <Text style={styles.hint}>
                Emulador Android Studio: http://10.0.2.2:8000/api/v1 · USB (adb
                reverse): http://127.0.0.1:8000/api/v1
              </Text>

              <Pressable
                style={styles.secondaryButton}
                onPress={handleTestConnection}
                disabled={isTestingHealth}>
                {isTestingHealth ? (
                  <ActivityIndicator color={colors.primary} />
                ) : (
                  <Text style={styles.secondaryButtonText}>
                    Guardar y Probar Conexión
                  </Text>
                )}
              </Pressable>

              {healthStatus ? (
                <Text style={styles.healthResult}>{healthStatus}</Text>
              ) : null}
            </View>
          ) : null}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
    backgroundColor: colors.background,
  },
  container: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 20,
  },
  brandCard: {
    marginBottom: 20,
  },
  brandBadge: {
    alignSelf: 'flex-start',
    backgroundColor: colors.primaryLight,
    color: colors.primary,
    fontSize: 12,
    fontWeight: '700',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    marginBottom: 10,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: colors.text,
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 14,
    color: colors.muted,
    lineHeight: 20,
  },
  formCard: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    padding: 18,
    borderWidth: 1,
    borderColor: colors.border,
  },
  errorBox: {
    backgroundColor: colors.dangerBg,
    borderRadius: 8,
    padding: 12,
    marginBottom: 14,
  },
  errorText: {
    color: colors.danger,
    fontSize: 13,
    fontWeight: '600',
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 6,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 15,
    color: colors.text,
    backgroundColor: colors.background,
    marginBottom: 14,
  },
  primaryButton: {
    backgroundColor: colors.primary,
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 4,
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  primaryButtonText: {
    color: colors.surface,
    fontSize: 16,
    fontWeight: '700',
  },
  serverSection: {
    marginTop: 18,
  },
  serverToggle: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  serverToggleText: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: '600',
  },
  serverBox: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: 14,
    marginTop: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  hint: {
    fontSize: 12,
    color: colors.muted,
    marginBottom: 12,
    lineHeight: 17,
  },
  secondaryButton: {
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: 'center',
  },
  secondaryButtonText: {
    color: colors.primary,
    fontSize: 14,
    fontWeight: '700',
  },
  healthResult: {
    marginTop: 10,
    fontSize: 13,
    color: colors.text,
    fontWeight: '600',
  },
});
