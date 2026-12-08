import React from 'react';
import {
    ActivityIndicator,
    KeyboardAvoidingView,
    Modal,
    Platform,
    Pressable,
    ScrollView,
    StatusBar,
    StyleSheet,
    Text,
    TextInput,
    TextInputProps,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, radii } from '../../theme/colors';

interface InventoryButtonProps {
    title: string;
    onPress: () => void;
    variant?: 'primary' | 'secondary' | 'neutral' | 'danger';
    disabled?: boolean;
    loading?: boolean;
    testID?: string;
}

export function InventoryButton({
    title,
    onPress,
    variant = 'primary',
    disabled = false,
    loading = false,
    testID,
}: InventoryButtonProps) {
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={title}
            accessibilityState={{
                disabled: disabled || loading,
                busy: loading,
            }}
            disabled={disabled || loading}
            onPress={onPress}
            testID={testID}
            style={({ pressed }) => [
                ui.button,
                ui[variant],
                (disabled || loading) && ui.disabled,
                pressed && ui.pressed,
            ]}
        >
            {loading ? (
                <ActivityIndicator
                    color={
                        variant === 'neutral' ? colors.primary : colors.surface
                    }
                />
            ) : null}
            <Text
                style={[ui.buttonText, variant === 'neutral' && ui.neutralText]}
            >
                {title}
            </Text>
        </Pressable>
    );
}

interface InventoryModalProps {
    title: string;
    subtitle?: string;
    onClose: () => void;
    busy?: boolean;
    children: React.ReactNode;
    footer?: React.ReactNode;
}

export function InventoryModal({
    title,
    subtitle,
    onClose,
    busy = false,
    children,
    footer,
}: InventoryModalProps) {
    return (
        <Modal
            visible
            animationType="slide"
            presentationStyle="fullScreen"
            onRequestClose={() => {
                if (!busy) {
                    onClose();
                }
            }}
        >
            <StatusBar barStyle="dark-content" />
            <SafeAreaView style={ui.modalSafe}>
                <KeyboardAvoidingView
                    style={ui.flex}
                    behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                >
                    <View style={ui.modalHeader}>
                        <View style={ui.flex}>
                            <Text style={ui.eyebrow}>NEXUS · INVENTARIO</Text>
                            <Text
                                accessibilityRole="header"
                                style={ui.modalTitle}
                            >
                                {title}
                            </Text>
                            {subtitle ? (
                                <Text style={ui.subtitle}>{subtitle}</Text>
                            ) : null}
                        </View>
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="Cerrar ventana de inventario"
                            accessibilityState={{ disabled: busy }}
                            disabled={busy}
                            onPress={onClose}
                            style={[ui.closeButton, busy && ui.disabled]}
                        >
                            <Text style={ui.closeText}>Cerrar</Text>
                        </Pressable>
                    </View>
                    <ScrollView
                        keyboardShouldPersistTaps="handled"
                        contentContainerStyle={ui.modalContent}
                    >
                        {children}
                    </ScrollView>
                    {footer ? <View style={ui.footer}>{footer}</View> : null}
                </KeyboardAvoidingView>
            </SafeAreaView>
        </Modal>
    );
}

export function InventoryNotice({
    message,
    kind = 'error',
}: {
    message: string;
    kind?: 'error' | 'success' | 'info';
}) {
    return (
        <View
            style={[
                ui.notice,
                kind === 'error'
                    ? ui.errorBox
                    : kind === 'success'
                    ? ui.successBox
                    : ui.infoBox,
            ]}
        >
            <Text
                accessibilityRole={kind === 'error' ? 'alert' : undefined}
                accessibilityLiveRegion="polite"
                style={[
                    ui.noticeText,
                    kind === 'error'
                        ? ui.errorText
                        : kind === 'success'
                        ? ui.successText
                        : ui.infoText,
                ]}
            >
                {message}
            </Text>
        </View>
    );
}

export function InventoryField({
    label,
    error,
    hint,
    ...props
}: TextInputProps & { label: string; error?: string; hint?: string }) {
    return (
        <View style={ui.field}>
            <Text style={ui.label}>{label}</Text>
            <TextInput
                {...props}
                accessibilityLabel={label}
                accessibilityHint={error || hint}
                placeholderTextColor={colors.muted}
                selectionColor={colors.primary}
                style={[
                    ui.input,
                    props.multiline && ui.multilineInput,
                    Boolean(error) && ui.invalidInput,
                ]}
            />
            {error ? (
                <Text accessibilityLiveRegion="polite" style={ui.fieldError}>
                    {error}
                </Text>
            ) : null}
            {hint && !error ? <Text style={ui.hint}>{hint}</Text> : null}
        </View>
    );
}

export function InventoryValue({
    label,
    value,
}: {
    label: string;
    value: string;
}) {
    return (
        <View style={ui.detailRow}>
            <Text style={ui.detailLabel}>{label}</Text>
            <Text selectable style={ui.detailValue}>
                {value}
            </Text>
        </View>
    );
}

export const ui = StyleSheet.create({
    flex: { flex: 1 },
    screen: { flex: 1, backgroundColor: colors.background },
    card: {
        padding: 18,
        backgroundColor: colors.surface,
        borderColor: colors.border,
        borderWidth: 1,
        borderRadius: radii.card,
        gap: 12,
    },
    button: {
        minHeight: 48,
        paddingHorizontal: 16,
        paddingVertical: 12,
        borderRadius: radii.button,
        flexDirection: 'row',
        gap: 8,
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: colors.primary,
    },
    primary: { backgroundColor: colors.primary, borderColor: colors.primary },
    secondary: {
        backgroundColor: colors.secondary,
        borderColor: colors.secondary,
    },
    neutral: { backgroundColor: colors.surface, borderColor: colors.border },
    danger: { backgroundColor: colors.danger, borderColor: colors.danger },
    buttonText: {
        fontSize: 14,
        fontWeight: '700',
        color: colors.surface,
        textAlign: 'center',
        flexShrink: 1,
    },
    neutralText: { color: colors.textSecondary },
    disabled: { opacity: 0.55 },
    pressed: { opacity: 0.8 },
    modalSafe: { flex: 1, backgroundColor: colors.background },
    modalHeader: {
        padding: 18,
        flexDirection: 'row',
        gap: 14,
        alignItems: 'flex-start',
        backgroundColor: colors.surface,
        borderBottomWidth: 1,
        borderBottomColor: colors.border,
    },
    eyebrow: {
        color: colors.primary,
        fontSize: 11,
        fontWeight: '800',
        letterSpacing: 1.2,
        marginBottom: 6,
    },
    modalTitle: { fontSize: 23, fontWeight: '800', color: colors.text },
    subtitle: {
        color: colors.muted,
        fontSize: 13,
        marginTop: 5,
        lineHeight: 19,
    },
    closeButton: {
        minHeight: 44,
        justifyContent: 'center',
        paddingHorizontal: 10,
        backgroundColor: colors.primaryLight,
        borderRadius: radii.button,
    },
    closeText: { color: colors.primaryDark, fontWeight: '700', fontSize: 13 },
    modalContent: { padding: 18, paddingBottom: 24, gap: 16, flexGrow: 1 },
    footer: {
        padding: 16,
        borderTopWidth: 1,
        borderTopColor: colors.border,
        backgroundColor: colors.surface,
        gap: 10,
    },
    notice: { padding: 14, borderRadius: radii.button },
    noticeText: { fontSize: 13, lineHeight: 20, fontWeight: '500' },
    errorBox: { backgroundColor: colors.dangerBg },
    successBox: { backgroundColor: colors.successBg },
    infoBox: { backgroundColor: colors.primaryLight },
    errorText: { color: colors.danger },
    successText: { color: colors.success },
    infoText: { color: colors.primaryDark },
    field: { gap: 6 },
    label: { fontSize: 14, fontWeight: '700', color: colors.text },
    input: {
        minHeight: 48,
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: radii.input,
        paddingHorizontal: 13,
        paddingVertical: 11,
        backgroundColor: colors.surface,
        fontSize: 16,
        color: colors.text,
    },
    invalidInput: { borderColor: colors.danger },
    multilineInput: { minHeight: 110, textAlignVertical: 'top' },
    fieldError: { color: colors.danger, fontSize: 12, lineHeight: 17 },
    hint: { color: colors.muted, fontSize: 12, lineHeight: 18 },
    detailRow: {
        gap: 4,
        paddingVertical: 8,
        borderBottomWidth: 1,
        borderBottomColor: colors.border,
    },
    detailLabel: { color: colors.muted, fontSize: 12 },
    detailValue: { color: colors.text, fontSize: 15, lineHeight: 22 },
    center: {
        alignItems: 'center',
        justifyContent: 'center',
        gap: 12,
        paddingVertical: 24,
    },
    sectionTitle: { fontSize: 16, color: colors.text, fontWeight: '800' },
    badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    badge: {
        borderRadius: radii.badge,
        paddingHorizontal: 10,
        paddingVertical: 5,
        backgroundColor: colors.primaryLight,
    },
    badgeText: { fontSize: 12, fontWeight: '700', color: colors.primaryDark },
    controlledBadge: { backgroundColor: colors.warningBg },
    controlledText: { color: colors.warning },
    stockBadge: { backgroundColor: colors.dangerBg },
    stockText: { color: colors.danger },
});
