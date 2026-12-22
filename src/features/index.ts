export const RESERVED_FEATURE_MODULES = [
  'exercises',
  'templates',
  'sessions',
  'calendar',
  'analytics',
  'backup',
] as const;

export type FeatureModuleName = (typeof RESERVED_FEATURE_MODULES)[number];

export { ExerciseFormModal } from './exercises/ExerciseFormModal';
export type { ExerciseFormModalProps } from './exercises/ExerciseFormModal';
export { ExercisePickerModal } from './exercises/ExercisePickerModal';
export type { ExercisePickerModalProps } from './exercises/ExercisePickerModal';
export { ExercisesScreen } from './exercises/ExercisesScreen';
export type { ExercisesScreenProps } from './exercises/ExercisesScreen';

export { TemplateBuilderScreen } from './templates/builder/TemplateBuilderScreen';
export type { TemplateBuilderScreenProps } from './templates/builder/TemplateBuilderScreen';
export { TemplateExerciseSetsEditor } from './templates/builder/TemplateExerciseSetsEditor';
export type { TemplateExerciseSetsEditorProps } from './templates/builder/TemplateExerciseSetsEditor';
export { TemplateSummaryStep } from './templates/builder/TemplateSummaryStep';
export type { TemplateSummaryStepProps } from './templates/builder/TemplateSummaryStep';

export { TemplateDetailScreen } from './templates/library/TemplateDetailScreen';
export type { TemplateDetailScreenProps } from './templates/library/TemplateDetailScreen';
export { TemplatesLibraryScreen } from './templates/library/TemplatesLibraryScreen';
export type { TemplatesLibraryScreenProps } from './templates/library/TemplatesLibraryScreen';

export { ActiveSessionScreen } from './sessions/ActiveSessionScreen';
export type { ActiveSessionScreenProps } from './sessions/ActiveSessionScreen';
export { SessionDetailScreen } from './sessions/SessionDetailScreen';
export type { SessionDetailScreenProps } from './sessions/SessionDetailScreen';
export { SessionsHistoryScreen } from './sessions/SessionsHistoryScreen';
export type { SessionsHistoryScreenProps } from './sessions/SessionsHistoryScreen';
export { StartWorkoutScreen } from './sessions/StartWorkoutScreen';
export type { StartWorkoutScreenProps } from './sessions/StartWorkoutScreen';

export { CalendarDayPanel } from './calendar/CalendarDayPanel';
export type { CalendarDayPanelProps } from './calendar/CalendarDayPanel';
export { CalendarScreen } from './calendar/CalendarScreen';
export type { CalendarScreenProps } from './calendar/CalendarScreen';
export { WeeklyScheduleScreen } from './calendar/WeeklyScheduleScreen';
export type { WeeklyScheduleScreenProps } from './calendar/WeeklyScheduleScreen';

export { AnalyticsOverviewScreen } from './analytics/AnalyticsOverviewScreen';
export type { AnalyticsOverviewScreenProps } from './analytics/AnalyticsOverviewScreen';
export { ExerciseAnalyticsScreen } from './analytics/ExerciseAnalyticsScreen';
export type { ExerciseAnalyticsScreenProps } from './analytics/ExerciseAnalyticsScreen';
export { ProgressionCard } from './analytics/ProgressionCard';
export type { ProgressionCardProps } from './analytics/ProgressionCard';
export { SvgBarChart } from './analytics/SvgBarChart';
export type { SvgBarChartProps } from './analytics/SvgBarChart';
export { SvgLineChart } from './analytics/SvgLineChart';
export type { SvgLineChartProps } from './analytics/SvgLineChart';

export { DashboardScreen } from './dashboard/DashboardScreen';
export type { DashboardScreenProps } from './dashboard/DashboardScreen';
export { WorkoutsHubScreen } from './workouts/WorkoutsHubScreen';
export type { WorkoutsHubScreenProps } from './workouts/WorkoutsHubScreen';
export { SettingsScreen } from './settings/SettingsScreen';
export type { SettingsScreenProps } from './settings/SettingsScreen';
export { BackupScreen } from './backup/BackupScreen';
export type { BackupScreenProps } from './backup/BackupScreen';
