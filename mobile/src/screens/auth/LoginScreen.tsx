import React, {useState} from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {healthRequest} from '../../api/auth';
import {extractApiError} from '../../api/client';
import {
  ArrowRightIcon,
  EyeIcon,
  EyeOffIcon,
  LockIcon,
  MailIcon,
} from '../../components/NexusIcons';
import {useAuth} from '../../context/AuthContext';
import {colors, radii} from '../../theme/colors';

const nexusBanner = require('../../assets/nexusbanner.jpeg');

export function LoginScreen() {
  const {login, apiBaseUrl, updateApiBaseUrl} = useAuth();
  const insets = useSafeAreaInsets();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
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
      setHealthStatus(
        'Ingresa una URL válida (ej. http://10.0.2.2:8000/api/v1).',
      );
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
        contentContainerStyle={[
          styles.container,
          {
            paddingTop: Math.max(24, insets.top + 16),
            paddingBottom: Math.max(24, insets.bottom + 16),
          },
        ]}
        keyboardShouldPersistTaps="handled">
        {/* Tarjeta principal calcada de login.blade.php */}
        <View style={styles.formCard}>
          <View style={styles.cardGlow} />

          <View style={styles.logoWrap}>
            <Image
              source={nexusBanner}
              style={styles.logo}
              resizeMode="contain"
            />
          </View>

          <View style={styles.titleBlock}>
            <Text style={styles.title}>Iniciar Sesión</Text>
            <Text style={styles.subtitle}>
              Ingresa tus credenciales para acceder al panel.
            </Text>
          </View>

          {errorMessage ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{errorMessage}</Text>
            </View>
          ) : null}

          <Text style={styles.label}>Correo Electrónico</Text>
          <View style={styles.inputWrap}>
            <View style={styles.inputLeftIcon}>
              <MailIcon color="#9CA3AF" size={19} />
            </View>
            <TextInput
              style={styles.inputField}
              value={email}
              onChangeText={setEmail}
              placeholder="tu@correo.com"
              placeholderTextColor="#9CA3AF"
              autoCapitalize="none"
              keyboardType="email-address"
              editable={!isSubmitting}
            />
          </View>

          <Text style={styles.label}>Contraseña</Text>
          <View style={styles.inputWrap}>
            <View style={styles.inputLeftIcon}>
              <LockIcon color="#9CA3AF" size={19} />
            </View>
            <TextInput
              style={styles.inputField}
              value={password}
              onChangeText={setPassword}
              placeholder="••••••••"
              placeholderTextColor="#9CA3AF"
              secureTextEntry={!showPassword}
              editable={!isSubmitting}
            />
            <Pressable
              style={styles.eyeButton}
              onPress={() => setShowPassword(prev => !prev)}>
              {showPassword ? (
                <EyeOffIcon color={colors.primary} size={19} />
              ) : (
                <EyeIcon color="#9CA3AF" size={19} />
              )}
            </Pressable>
          </View>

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
              <View style={styles.primaryButtonContent}>
                <Text style={styles.primaryButtonText}>
                  Ingresar al Sistema
                </Text>
                <ArrowRightIcon color={colors.surface} size={18} />
              </View>
            )}
          </Pressable>
        </View>

        {/* Configuración de servidor API */}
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
                style={styles.serverInput}
                value={serverUrlInput}
                onChangeText={setServerUrlInput}
                placeholder="http://10.0.2.2:8000/api/v1"
                placeholderTextColor="#9CA3AF"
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

        <Text style={styles.footer}>
          © {new Date().getFullYear()} Nexus ERP. Todos los derechos reservados.
        </Text>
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
    paddingHorizontal: 20,
  },
  formCard: {
    position: 'relative',
    overflow: 'hidden',
    backgroundColor: colors.surface,
    borderRadius: 24,
    paddingHorizontal: 22,
    paddingVertical: 26,
    borderWidth: 1,
    borderColor: '#F3F4F6',
    elevation: 6,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 16,
    shadowOffset: {width: 0, height: 6},
  },
  cardGlow: {
    position: 'absolute',
    top: -32,
    right: -32,
    width: 112,
    height: 112,
    borderRadius: 56,
    backgroundColor: colors.primarySoft,
  },
  logoWrap: {
    alignItems: 'center',
    marginBottom: 18,
  },
  logo: {
    height: 54,
    width: 170,
    borderRadius: 8,
  },
  titleBlock: {
    alignItems: 'center',
    marginBottom: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    color: colors.text,
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 13,
    color: colors.muted,
    marginTop: 4,
    textAlign: 'center',
  },
  errorBox: {
    backgroundColor: colors.dangerBg,
    borderRadius: radii.input,
    borderLeftWidth: 4,
    borderLeftColor: colors.danger,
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
    fontWeight: '700',
    color: colors.textSecondary,
    marginBottom: 6,
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.input,
    marginBottom: 14,
    paddingHorizontal: 12,
  },
  inputLeftIcon: {
    marginRight: 8,
  },
  inputField: {
    flex: 1,
    paddingVertical: 12,
    fontSize: 14,
    color: colors.text,
  },
  eyeButton: {
    padding: 6,
  },
  primaryButton: {
    backgroundColor: colors.primary,
    borderRadius: radii.button,
    paddingVertical: 15,
    alignItems: 'center',
    marginTop: 6,
    elevation: 3,
    shadowColor: colors.primary,
    shadowOpacity: 0.3,
    shadowRadius: 8,
    shadowOffset: {width: 0, height: 4},
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  primaryButtonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  primaryButtonText: {
    color: colors.surface,
    fontSize: 15,
    fontWeight: '800',
  },
  serverSection: {
    marginTop: 18,
  },
  serverToggle: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  serverToggleText: {
    color: colors.accent,
    fontSize: 13,
    fontWeight: '700',
  },
  serverBox: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    padding: 14,
    marginTop: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  serverInput: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.input,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: colors.text,
    backgroundColor: colors.background,
    marginBottom: 10,
  },
  hint: {
    fontSize: 11.5,
    color: colors.muted,
    marginBottom: 12,
    lineHeight: 16,
  },
  secondaryButton: {
    borderWidth: 1.5,
    borderColor: colors.primary,
    borderRadius: radii.button,
    paddingVertical: 11,
    alignItems: 'center',
  },
  secondaryButtonText: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: '700',
  },
  healthResult: {
    marginTop: 10,
    fontSize: 12.5,
    color: colors.text,
    fontWeight: '600',
  },
  footer: {
    textAlign: 'center',
    fontSize: 11.5,
    color: '#9CA3AF',
    fontWeight: '500',
    marginTop: 22,
  },
});
