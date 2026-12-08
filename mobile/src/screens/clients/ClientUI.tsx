import React from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {colors, radii} from '../../theme/colors';

interface ClientModalLayoutProps {
  title: string;
  subtitle: string;
  onClose: () => void;
  closeDisabled?: boolean;
  children: React.ReactNode;
}

export function ClientModalLayout({
  title,
  subtitle,
  onClose,
  closeDisabled = false,
  children,
}: ClientModalLayoutProps) {
  return (
    <Modal
      visible
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={() => {
        if (!closeDisabled) {
          onClose();
        }
      }}>
      <StatusBar barStyle="dark-content" />
      <SafeAreaView style={clientStyles.screen} edges={['top', 'bottom']}>
        <View style={clientStyles.modalHeader}>
          <View style={clientStyles.flex}>
            <Text style={clientStyles.eyebrow}>{subtitle}</Text>
            <Text accessibilityRole="header" style={clientStyles.modalTitle}>
              {title}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Cerrar ventana de cliente"
            accessibilityState={{disabled: closeDisabled}}
            onPress={onClose}
            disabled={closeDisabled}
            style={({pressed}) => [
              clientStyles.closeButton,
              pressed && clientStyles.pressed,
              closeDisabled && clientStyles.disabled,
            ]}>
            <Text style={clientStyles.closeText}>Cerrar</Text>
          </Pressable>
        </View>
        {children}
      </SafeAreaView>
    </Modal>
  );
}

interface ClientButtonProps {
  label: string;
  onPress: () => void;
  secondary?: boolean;
  disabled?: boolean;
  loading?: boolean;
  testID?: string;
}

export function ClientButton({
  label,
  onPress,
  secondary = false,
  disabled = false,
  loading = false,
  testID,
}: ClientButtonProps) {
  const unavailable = disabled || loading;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{disabled: unavailable, busy: loading}}
      disabled={unavailable}
      onPress={onPress}
      style={({pressed}) => [
        clientStyles.button,
        secondary ? clientStyles.buttonSecondary : clientStyles.buttonPrimary,
        unavailable && clientStyles.disabled,
        pressed && clientStyles.pressed,
      ]}>
      {loading ? (
        <ActivityIndicator
          color={secondary ? colors.primary : colors.surface}
        />
      ) : null}
      <Text
        style={[
          clientStyles.buttonText,
          secondary && clientStyles.buttonSecondaryText,
        ]}>
        {label}
      </Text>
    </Pressable>
  );
}

export function ClientError({message}: {message: string}) {
  return (
    <View style={clientStyles.errorBox}>
      <Text
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
        style={clientStyles.errorText}>
        {message}
      </Text>
    </View>
  );
}

export const clientStyles = StyleSheet.create({
  screen: {flex: 1, backgroundColor: colors.background},
  flex: {flex: 1},
  modalHeader: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  eyebrow: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.8,
    marginBottom: 5,
  },
  modalTitle: {fontSize: 22, fontWeight: '800', color: colors.text},
  closeButton: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderRadius: radii.button,
    backgroundColor: colors.primaryLight,
  },
  closeText: {color: colors.primaryDark, fontWeight: '700'},
  content: {padding: 20, gap: 16, paddingBottom: 28},
  card: {
    padding: 18,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.card,
    gap: 14,
  },
  sectionTitle: {color: colors.text, fontSize: 16, fontWeight: '800'},
  body: {color: colors.muted, fontSize: 14, lineHeight: 21},
  footer: {
    padding: 16,
    gap: 10,
    borderTopWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  button: {
    minHeight: 48,
    borderRadius: radii.button,
    paddingHorizontal: 18,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 10,
    borderWidth: 1,
  },
  buttonPrimary: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  buttonSecondary: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
  },
  buttonText: {fontSize: 15, color: colors.surface, fontWeight: '800'},
  buttonSecondaryText: {color: colors.primary},
  disabled: {opacity: 0.5},
  pressed: {opacity: 0.75},
  errorBox: {
    backgroundColor: colors.dangerBg,
    borderRadius: radii.input,
    padding: 14,
  },
  errorText: {color: colors.danger, fontSize: 14, lineHeight: 21},
  centered: {padding: 28, alignItems: 'center', gap: 16},
});
