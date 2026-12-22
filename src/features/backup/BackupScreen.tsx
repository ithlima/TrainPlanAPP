import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAppServices } from '@/bootstrap';
import {
  AppButton,
  AppCard,
  AppInput,
  ScreenHeader,
  SegmentedControl,
  StatusPill,
} from '@/components';
import { isAppError } from '@/domain';
import type {
  BackupImportReport,
  BackupMode,
  BackupValidationResult,
  CsvExportDataset,
  JsonBackupExportResult,
} from '@/domain';
import { parseAndValidateBackupJson } from '@/services';
import {
  radii,
  readableContentStyle,
  spacing,
  touchTargets,
  typography,
  useThemeColors,
} from '@/theme';

import { downloadTextFileOnWeb, isWebBrowser, pickJsonFileOnWeb } from './backupFileTransfer';

const MODE_OPTIONS: readonly { readonly value: BackupMode; readonly label: string }[] = [
  { value: 'MERGE', label: 'Mesclar (sem duplicar)' },
  { value: 'REPLACE', label: 'Substituir tudo' },
];

export interface BackupScreenProps {
  readonly onBack?: () => void;
}

export function BackupScreen({ onBack }: BackupScreenProps) {
  const { backupService } = useAppServices();
  const colors = useThemeColors();

  const [exportResult, setExportResult] = useState<JsonBackupExportResult | null>(null);
  const [csvFeedback, setCsvFeedback] = useState<string | null>(null);
  const [importText, setImportText] = useState('');
  const [importMode, setImportMode] = useState<BackupMode>('MERGE');
  const [confirmReplace, setConfirmReplace] = useState(false);
  const [validation, setValidation] = useState<BackupValidationResult | null>(null);
  const [importReport, setImportReport] = useState<BackupImportReport | null>(null);
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const handleExportJson = async () => {
    setBusy(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      const result = await backupService.exportJsonBackup();
      setExportResult(result);
      setSuccessMessage(
        `Backup JSON gerado (${result.fileName}, esquema v${result.envelope.schemaVersion}).`,
      );
    } catch (error) {
      setErrorMessage(
        isAppError(error) ? error.userMessage : 'Não foi possível exportar o backup JSON.',
      );
    } finally {
      setBusy(false);
    }
  };

  const handleShareJson = async () => {
    if (!exportResult) {
      return;
    }
    if (isWebBrowser()) {
      downloadTextFileOnWeb(exportResult.fileName, exportResult.content, exportResult.mimeType);
      setSuccessMessage(`Download iniciado: ${exportResult.fileName}.`);
      return;
    }
    try {
      await Share.share({
        title: exportResult.fileName,
        message: exportResult.content,
      });
    } catch {
      setErrorMessage('Não foi possível abrir o compartilhamento neste aparelho.');
    }
  };

  const handleExportCsv = async (dataset: CsvExportDataset, label: string) => {
    setBusy(true);
    setErrorMessage(null);
    setCsvFeedback(null);
    try {
      const result = await backupService.exportCsv(dataset);
      if (isWebBrowser()) {
        downloadTextFileOnWeb(result.fileName, result.content, result.mimeType);
        setCsvFeedback(
          `CSV "${label}" baixado com ${result.rowCount} linha(s) (${result.fileName}).`,
        );
        return;
      }
      setCsvFeedback(`CSV "${label}" gerado com ${result.rowCount} linha(s) (${result.fileName}).`);
      try {
        await Share.share({ title: result.fileName, message: result.content });
      } catch {
        // Compartilhamento nativo opcional em ambientes sem suporte (ex.: testes).
      }
    } catch (error) {
      setErrorMessage(isAppError(error) ? error.userMessage : 'Não foi possível exportar o CSV.');
    } finally {
      setBusy(false);
    }
  };

  const handlePickJsonFile = async () => {
    const content = await pickJsonFileOnWeb();
    if (content === null) {
      return;
    }
    setImportText(content);
    setImportReport(null);
    setSuccessMessage(null);
    const result = parseAndValidateBackupJson(content.trim());
    setValidation(result);
    if (!result.valid) {
      setErrorMessage('Backup inválido. Corrija os erros indicados antes de restaurar.');
    } else {
      setErrorMessage(null);
    }
  };

  const handleValidateImport = () => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setImportReport(null);
    const result = parseAndValidateBackupJson(importText.trim());
    setValidation(result);
    if (!result.valid) {
      setErrorMessage('Backup inválido. Corrija os erros indicados antes de restaurar.');
    }
  };

  const handleImport = async () => {
    setBusy(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    setImportReport(null);
    try {
      const report = await backupService.importJsonBackup(importText.trim(), {
        mode: importMode,
        confirmDestructiveReplace: importMode === 'REPLACE' ? confirmReplace : undefined,
      });
      setImportReport(report);
      setSuccessMessage(
        report.nothingToImport
          ? 'Nenhum registro novo encontrado: todos os itens já existem localmente.'
          : `Importação concluída (${report.totalInserted} inserido(s), ${report.totalSkipped} ignorado(s)).`,
      );
      setConfirmReplace(false);
    } catch (error) {
      setErrorMessage(
        isAppError(error) ? error.userMessage : 'Não foi possível importar o backup.',
      );
    } finally {
      setBusy(false);
    }
  };

  const canImport =
    importText.trim().length > 0 && !busy && (importMode === 'MERGE' || confirmReplace);

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={[readableContentStyle, styles.content]}
          keyboardShouldPersistTaps="handled"
        >
          <ScreenHeader
            title="Backup e restauração"
            subtitle="Exporte e importe seus dados em arquivos locais JSON/CSV sem nuvem."
            onBack={onBack}
          />

          {errorMessage ? (
            <View
              style={[
                styles.banner,
                { backgroundColor: colors.dangerSurface, borderColor: colors.danger },
              ]}
            >
              <Text accessibilityRole="alert" style={[styles.bannerText, { color: colors.danger }]}>
                {errorMessage}
              </Text>
            </View>
          ) : null}

          {successMessage ? (
            <View
              style={[
                styles.banner,
                { backgroundColor: colors.successSurface, borderColor: colors.success },
              ]}
            >
              <Text style={[styles.bannerText, { color: colors.success }]}>{successMessage}</Text>
            </View>
          ) : null}

          <AppCard>
            <StatusPill label="Dados 100% locais" tone="warning" />
            <Text style={[styles.mutedText, { color: colors.textSecondary }]}>
              Seus dados ficam armazenados apenas neste dispositivo e não são enviados para nenhum
              servidor. Mantenha cópias periódicas do seu backup JSON — especialmente ao usar no
              navegador ou no Safari do iPhone.
            </Text>
          </AppCard>

          <AppCard testID="backup-export-card">
            <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
              Exportar backup JSON completo
            </Text>
            <Text style={[styles.mutedText, { color: colors.textSecondary }]}>
              Gera um arquivo JSON versionado com verificação SHA-256 de integridade de todas as
              coleções locais.
            </Text>
            <AppButton
              label={busy ? 'Processando...' : 'Gerar backup JSON'}
              disabled={busy}
              fullWidth
              onPress={() => {
                void handleExportJson();
              }}
            />
            {exportResult ? (
              <View
                style={[
                  styles.previewBox,
                  { backgroundColor: colors.background, borderColor: colors.surfaceBorder },
                ]}
              >
                <StatusPill
                  label={`Esquema v${exportResult.envelope.schemaVersion}`}
                  tone="primary"
                />
                <Text style={[styles.mutedText, { color: colors.textSecondary }]}>
                  Exercícios: {exportResult.envelope.counts.exercises} · Modelos:{' '}
                  {exportResult.envelope.counts.workoutTemplates} · Sessões:{' '}
                  {exportResult.envelope.counts.workoutSessions} · Séries:{' '}
                  {exportResult.envelope.counts.sessionSets}
                </Text>
                <Text style={[styles.hashText, { color: colors.textSecondary }]}>
                  Hash: {exportResult.envelope.integrityHash.slice(0, 20)}...
                </Text>
                <AppButton
                  label={isWebBrowser() ? 'Baixar arquivo JSON' : 'Compartilhar JSON'}
                  variant="secondary"
                  compact
                  onPress={() => {
                    void handleShareJson();
                  }}
                />
              </View>
            ) : null}
          </AppCard>

          <AppCard>
            <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
              Exportar planilhas CSV
            </Text>
            <Text style={[styles.mutedText, { color: colors.textSecondary }]}>
              Exportação analítica em formato RFC 4180 (não substitui o backup JSON).
            </Text>
            <AppButton
              label="CSV — Histórico de séries"
              variant="secondary"
              disabled={busy}
              fullWidth
              onPress={() => {
                void handleExportCsv('session_sets_history', 'Histórico de séries');
              }}
            />
            <AppButton
              label="CSV — Catálogo de exercícios"
              variant="secondary"
              disabled={busy}
              fullWidth
              onPress={() => {
                void handleExportCsv('exercises_catalog', 'Catálogo de exercícios');
              }}
            />
            <AppButton
              label="CSV — Resumo de modelos"
              variant="secondary"
              disabled={busy}
              fullWidth
              onPress={() => {
                void handleExportCsv('workout_templates_summary', 'Resumo de modelos');
              }}
            />
            {csvFeedback ? (
              <Text style={[styles.mutedText, { color: colors.success }]}>{csvFeedback}</Text>
            ) : null}
          </AppCard>

          <AppCard testID="backup-import-card">
            <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
              Importar backup JSON
            </Text>
            {isWebBrowser() ? (
              <AppButton
                label="Selecionar arquivo JSON"
                variant="secondary"
                disabled={busy}
                fullWidth
                onPress={() => {
                  void handlePickJsonFile();
                }}
              />
            ) : null}
            <AppInput
              label="Conteúdo JSON do backup"
              value={importText}
              onChangeText={(text) => {
                setImportText(text);
                setValidation(null);
                setImportReport(null);
              }}
              placeholder="Cole aqui o JSON exportado pelo AcadMarjor"
              multiline
              accessibilityLabel="Conteúdo JSON do backup"
            />
            <AppButton
              label="Validar backup"
              variant="secondary"
              disabled={!importText.trim() || busy}
              fullWidth
              onPress={handleValidateImport}
            />

            {validation ? (
              <View
                style={[
                  styles.previewBox,
                  { backgroundColor: colors.background, borderColor: colors.surfaceBorder },
                ]}
              >
                {validation.valid ? (
                  <>
                    <StatusPill label="Backup válido" tone="success" />
                    <Text style={[styles.mutedText, { color: colors.textSecondary }]}>
                      Exercícios: {validation.envelope.counts.exercises} · Modelos:{' '}
                      {validation.envelope.counts.workoutTemplates} · Sessões:{' '}
                      {validation.envelope.counts.workoutSessions} · Séries:{' '}
                      {validation.envelope.counts.sessionSets}
                    </Text>
                  </>
                ) : (
                  <>
                    <StatusPill label="Backup recusado" tone="danger" />
                    {validation.issues.slice(0, 4).map((issue, idx) => (
                      <Text
                        key={`issue-${idx}`}
                        style={[styles.mutedText, { color: colors.danger }]}
                      >
                        • {issue.code} ({issue.path}): {issue.message}
                      </Text>
                    ))}
                  </>
                )}
              </View>
            ) : null}

            <Text style={[styles.subLabel, { color: colors.textSecondary }]}>
              Modo de importação
            </Text>
            <SegmentedControl
              options={MODE_OPTIONS}
              value={importMode}
              onChange={(next) => {
                setImportMode(next);
                setConfirmReplace(false);
              }}
              accessibilityGroupLabel="Modo de importação de backup"
            />

            {importMode === 'REPLACE' ? (
              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: confirmReplace }}
                accessibilityLabel="Confirmar substituição dos dados atuais"
                onPress={() => setConfirmReplace((prev) => !prev)}
                style={[
                  styles.confirmBox,
                  {
                    backgroundColor: colors.warningSurface,
                    borderColor: colors.warning,
                  },
                ]}
              >
                <Text style={[styles.confirmTitle, { color: colors.warning }]}>
                  {confirmReplace ? '☑' : '☐'} Confirmo que desejo substituir todos os dados atuais
                </Text>
                <Text style={[styles.mutedText, { color: colors.warning }]}>
                  Operação destrutiva executada em transação atômica com rollback automático em caso
                  de falha.
                </Text>
              </Pressable>
            ) : null}

            <AppButton
              label={importMode === 'REPLACE' ? 'Substituir e restaurar backup' : 'Mesclar backup'}
              variant={importMode === 'REPLACE' ? 'danger' : 'primary'}
              disabled={!canImport}
              fullWidth
              onPress={() => {
                void handleImport();
              }}
            />

            {importReport ? (
              <View
                testID="backup-import-report"
                style={[
                  styles.previewBox,
                  { backgroundColor: colors.background, borderColor: colors.surfaceBorder },
                ]}
              >
                <StatusPill label={`Concluído (${importReport.mode})`} tone="success" />
                <Text style={[styles.mutedText, { color: colors.textSecondary }]}>
                  Inseridos: {importReport.totalInserted} · Ignorados: {importReport.totalSkipped} ·
                  Duplicações evitadas: {importReport.duplicateSessionSignatures}
                </Text>
                <Text style={[styles.mutedText, { color: colors.textSecondary }]}>
                  Referências recalculadas: {importReport.latestReferencesRebuilt}
                </Text>
              </View>
            ) : null}
          </AppCard>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
  },
  content: {
    padding: spacing.margin,
    gap: spacing.md,
    paddingBottom: spacing.pause,
  },
  sectionTitle: {
    fontSize: typography.headingSize - 2,
    fontWeight: '800',
  },
  subLabel: {
    fontSize: typography.captionSize,
    fontWeight: '700',
    marginTop: spacing.xs,
  },
  mutedText: {
    fontSize: typography.captionSize,
    lineHeight: 19,
  },
  hashText: {
    fontSize: typography.captionSize - 1,
    fontWeight: '600',
  },
  banner: {
    borderWidth: 1,
    borderRadius: radii.control,
    padding: spacing.item,
  },
  bannerText: {
    fontSize: typography.captionSize,
    fontWeight: '600',
  },
  previewBox: {
    borderWidth: 1,
    borderRadius: radii.control,
    padding: spacing.item,
    gap: spacing.xs,
  },
  confirmBox: {
    borderWidth: 1,
    borderRadius: radii.control,
    padding: spacing.item,
    gap: spacing.xs,
    minHeight: touchTargets.minSize,
  },
  confirmTitle: {
    fontSize: typography.captionSize,
    fontWeight: '700',
  },
});
