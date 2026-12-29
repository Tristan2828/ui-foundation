// `@tristan2828/ui-foundation` — the foundation-owned layer every app shares.
// Primitives are imported one per path (`@tristan2828/ui-foundation/ui/button`);
// the gateway seam, MSW support and Playwright suites have their own entry
// points (`/gateway`, `/mocks`, `/testing`) so each stays behind its boundary.

// Composites
export {
  AppShell,
  type AppShellProps,
  type AppShellSearch,
  type RecentRecord,
  type SearchRecord,
  type AppShellVersion,
  type BottomBarItem,
  type NavChild,
  type NavCount,
  type NavCounts,
  type NavEntry,
  type NavItem,
  type NavItemGroup,
  type NavLook,
  type NavSection,
} from '@/components/app/app-shell'
export { isNavItemGroup, isNavSection, navItems, navPathname, withNavCounts } from '@/components/app/app-shell-nav'
export { BottomBarSetting, type BottomBarSettingProps } from '@/components/app/bottom-bar-setting'
export { useLogOut } from '@/components/app/app-shell-log-out'
export { AppVersion } from '@/components/app/app-version'
export type { IconComponent } from '@/components/app/icon-component'
export { Board, type BoardColumn, type BoardGroup, type BoardMoveTarget, type BoardPlace, type BoardProps, type BoardQueryData } from '@/components/app/board'
export { SpinWheel, type SpinWheelProps } from '@/components/app/spin-wheel'
export { pickSpinWheelIndex, type SpinWheelItem } from '@/components/app/spin-wheel-pick'
export {
  FillInChoice,
  FillInQueue,
  type FillInChoiceProps,
  type FillInQueueGroup,
  type FillInQueueProgress,
  type FillInQueueProps,
} from '@/components/app/fill-in-queue'
export {
  FillInField,
  FillInInput,
  FillInSelect,
  type FillInFieldKind,
  type FillInFieldProps,
  type FillInFieldSpec,
  type FillInInputKind,
  type FillInInputProps,
  type FillInSelectProps,
  type FillInSuggestion,
  type FillInValue,
} from '@/components/app/fill-in-field'
export {
  Artwork,
  ArtworkTag,
  ArtworkToggle,
  type ArtworkAspect,
  type ArtworkProps,
  type ArtworkToggleProps,
} from '@/components/app/artwork'
export { ColorSwatch, type ColorSwatchProps } from '@/components/app/color-swatch'
export { storedColor } from '@/lib/stored-color'
export { ColorField, type ColorFieldProps } from '@/components/app/color-field'
export { COLOR_CHOICES, type ColorChoice } from '@/lib/color-choices'
export { CountLink, type CountLabel, type CountLinkProps } from '@/components/app/count-link'
export { plural } from '@/lib/plural'
export {
  DataTable,
  type DataTableCardLayout,
  type DataTableDeleted,
  type DataTableEmpty,
  type DataTableOpens,
  type DataTableOpensKind,
  type DataTableGrouping,
  type DataTableLook,
  type DataTableProps,
  type DataTableQueryData,
  type DataTableTotals,
  type DataTableWidth,
  type DataTableDetailWidth,
  type SortingState,
} from '@/components/app/data-table'
export type { DataTableAdd } from '@/components/app/data-table-add-row'
export { useDataTableRows, type DataTableHandle } from '@/components/app/data-table-rows'
export { useFocusOnArrival } from '@/hooks/use-focus-on-arrival'
export {
  type DataTableColumnsMenu,
  type DataTablePhoneRow,
  type DataTableRowAction,
  type DataTableRowDelete,
  type DataTableView,
  type DataTableViewAll,
  type DataTableViewsMenuItem,
} from '@/components/app/data-table-tools'
export { RelatedTable, type RelatedTableProps } from '@/components/app/related-table'
export { type RowGroup } from '@/components/app/table-groups'
export { byDay, type ByDayOptions } from '@/lib/group-by-day'
export { EntityForm, type EntityFormProps } from '@/components/app/entity-form'
export { countFormErrors } from '@/lib/form-errors'
export { FormSection, type FormSectionProps } from '@/components/app/form-section'
export { OptionSelect, type OptionSelectOption, type OptionSelectProps } from '@/components/app/option-select'
export { ChoiceButtons, type ChoiceButtonsOption, type ChoiceButtonsProps } from '@/components/app/choice-buttons'
export { ReferenceCombobox, type ReferenceComboboxProps, type ReferenceRecord } from '@/components/app/reference-combobox'
export { fieldRows, type FieldKind, type FieldRowItem, type FieldRowPlace, type FieldSize } from '@/lib/field-rows'
export { KeyStats, type KeyStat, type KeyStatAction, type KeyStatsProps } from '@/components/app/key-stats'
export { ActionHint, type ActionHintProps } from '@/components/app/action-hint'
export {
  StatusIcon,
  StatusLegend,
  StatusMark,
  type StatusIconProps,
  type StatusLegendProps,
  type StatusMarkProps,
} from '@/components/app/status-mark'
export { defineStatuses, type StatusEntry, type StatusTable } from '@/components/app/define-statuses'
export {
  STATUS_KINDS,
  STATUS_KIND_ICONS,
  STATUS_KIND_LABELS,
  STATUS_KIND_TONES,
  type StatusKind,
} from '@/lib/status-kinds'
// The record's empty value: a muted dash read as "Not set", for an
// app's own strips, summary lines and cells.
export { EmptyText, type EmptyTextProps } from '@/components/app/empty-value'
export { isEmptyValue } from '@/lib/empty-value'
export { IconAction, type IconActionProps } from '@/components/app/icon-action'
export {
  EntityView,
  type EntityViewEmptyFields,
  type EntityViewField,
  type EntityViewLayout,
  type EntityViewMobileOrder,
  type EntityViewPlacement,
  type EntityViewProps,
  type EntityViewRailFields,
  type EntityViewSection,
} from '@/components/app/entity-view'
export {
  type EntityViewFact,
  type EntityViewFactAction,
  type EntityViewFactBadge,
  type EntityViewFactBadgeTone,
  type EntityViewFactListItem,
  type EntityViewFactRatingLook,
  type EntityViewFactValue,
} from '@/components/app/entity-view-facts'
export { entityViewTabSlug } from '@/lib/entity-view-tab'
export { usePrinting } from '@/components/app/print-context'
export { PrintNotes, type PrintNotesContent, type PrintNotesProps, type PrintNotesSection } from '@/components/app/print-notes'
export { usePrintNotes, type PrintNotesInput } from '@/components/app/use-print-notes'
export {
  RecordDialogRoute,
  RecordLink,
  type RecordDialogRouteProps,
  type RecordLinkProps,
} from '@/components/app/record-dialog'
export {
  recordDialogState,
  useNewRecordDialog,
  useOpenRecord,
  useRecordDialog,
  type NewRecordDialogContextValue,
  type RecordDialogBackground,
  type RecordDialogContextValue,
  type RecordDialogState,
} from '@/components/app/record-dialog-context'
export { FormDialog, type FormDialogProps } from '@/components/app/form-dialog'
export { FormField, type FormFieldProps, type FormFieldRenderProps } from '@/components/app/form-field'
export type { FormSource } from '@/components/app/form-source'
export { NameDialog, type NameDialogProps } from '@/components/app/name-dialog'
// The dialogs and feedback standard: one delete, toasts' words, an
// action's error beside it, a job's progress, and the offline bar.
export { DeleteAction, type DeleteActionProps, type DeleteKind, type DeleteMutation, type DeleteReason } from '@/components/app/delete-action'
export { notify, doneMessage, pastTense, type NotifyDoneOptions, type NotifyOpen } from '@/components/app/notify'
export { useAction, type ActionOutcome, type ActionState, type UseActionOptions } from '@/hooks/use-action'
export { ActionError, type ActionErrorProps } from '@/components/app/action-error'
export { SaveOnPick, type SaveOnPickControl, type SaveOnPickProps } from '@/components/app/save-on-pick'
export { JobStatus, type JobProgress, type JobStatusProps } from '@/components/app/job-status'
export { OfflineNotice, type OfflineNoticeProps } from '@/components/app/offline-notice'
export { useOffline } from '@/lib/connection'
export {
  editInPlace,
  type EditControlProps,
  type EditInPlace,
  type EditInPlaceList,
  type EditInPlaceListOptions,
  type EditInPlaceOptions,
  type EditKind,
  type EditListAddProps,
  type EditListFold,
  type EditListItemProps,
} from '@/components/app/edit-in-place'
export { formEdits, type FormEdits, type FormEditSetup, type FormEditsOptions } from '@/components/app/form-edits'
// "Keep Mine" for long text after it changed elsewhere: both sides' edits,
// block by block, or null when they touch the same part (an `editInPlace`'s
// `rebase`; long text has it by default).
export { rebaseMarkdown } from '@/lib/markdown-merge'
export { applyTextChange, crc32, textChange, type TextChange } from '@/lib/text-change'
export {
  inPlace,
  type InPlaceDateConfig,
  type InPlaceFieldsOptions,
  type InPlaceLinkConfig,
  type InPlaceLinkValue,
  type InPlaceMoneyConfig,
  type InPlaceMonthDayConfig,
  type InPlaceNumberConfig,
  type InPlaceOption,
  type InPlacePart,
  type InPlaceRatingConfig,
  type InPlaceRecord,
  type InPlaceRecurrenceConfig,
  type InPlaceReferenceConfig,
  type InPlaceSaved,
  type InPlaceSelectConfig,
  type InPlaceTextConfig,
} from '@/components/app/edit-in-place-presets'
export { linkHost, linkHref, linkRule } from '@/lib/link-href'
export { TITLE_CASE_SMALL_WORDS, titleCase } from '@/lib/title-case'
export { DataEnvironmentBanner } from '@/components/app/data-environment-banner'
export { EditableValue, type EditableValueProps } from '@/components/app/editable-value'
export { SaveStatus, type SaveStatusProps } from '@/components/app/save-status'
export { useSaveStatusPlace, type SaveStatusPlace, type SaveStatusState } from '@/components/app/save-status-place'
export { EditInPlaceScope, type EditInPlaceScopeProps, type LostEdit } from '@/components/app/edit-in-place-scope'
export { editRowClass, onEditRowClick, SAVED_FOR_MS } from '@/components/app/edit-row'
export { ErrorState, type ErrorStateBack, type RetryHandler } from '@/components/app/error-state'
export { InlineCreate, type InlineCreateProps } from '@/components/app/inline-create'
export { FoundationProviders } from '@/components/app/foundation-providers'
export { Markdown, type MarkdownProps } from '@/components/app/markdown'
export { PageTrail, type PageCrumb, type PageTrailProps } from '@/components/app/page-trail'
export { usePageTrail } from '@/components/app/page-trail-context'
export { usePagePadding, type PagePadding } from '@/components/app/page-padding-context'
export { useRecentRecord } from '@/hooks/use-recent-record'
export type { CreatePage, PageLinkInfo, PageLinkResolver } from '@/lib/page-link'
export { countTasks, toggleTaskAt, type TaskCount } from '@/lib/markdown-tasks'
export { NotesOutline, NotesOutlineSheet, type NotesOutlineProps, type NotesOutlineSheetProps } from '@/components/app/notes-outline'
export { useOutlineHeadings, type OutlineHeadingsOptions } from '@/hooks/outline-headings'
export { useFoldHeadings } from '@/hooks/fold-store'
export { foldKeyFor } from '@/lib/fold-key'
export type { FoldHeading } from '@/lib/markdown-fold'
export type { HeadingFrom, HeadingLevel, TableLook } from '@/components/app/prose-look'
export { MockModeBanner } from '@/components/app/mock-mode-banner'
export { MultiChoice, type MultiChoiceOption, type MultiChoiceProps } from '@/components/app/multi-choice'
export { MultiPick, type MultiPickOption, type MultiPickProps } from '@/components/app/multi-pick'
export { MultiReference } from '@/components/app/multi-reference'
export { usePickerCreate, type PickerCreate } from '@/hooks/use-picker-create'
export { ListEditor, ListEditorBadges, ListEditorMarks, type ListEditorMark, type ListEditorProps } from '@/components/app/list-editor'
export { RowOrder, type RowOrderProps } from '@/components/app/row-order'
export { useListRows, type ListRows, type ListRowsOptions } from '@/hooks/use-list-rows'
export { PasswordInput } from '@/components/app/password-input'
export { RichTextEditor, type RichTextEditorProps } from '@/components/app/rich-text-editor'
export type { RichTextSnippet } from '@/components/app/rich-text-slash'
export { preloadRichTextEditor } from '@/components/app/rich-text-load'
export { holdKeysForNextEditor, type HoldKeysOptions } from '@/components/app/rich-text-hold-keys'
// Typing a RichTextEditor holds back until a pause, reported now: call it
// before reading a rich-text field's value to save it in your own form.
export { flushPendingEdits, hasPendingEdits } from '@/lib/pending-edits'
export { RouteErrorBoundary } from '@/components/app/route-error-boundary'
export { PillFilter, type PillFilterOption, type PillFilterProps } from '@/components/app/pill-filter'
export { SecondaryFilters, type ActiveFilter, type SecondaryFiltersProps } from '@/components/app/secondary-filters'
export {
  FilterBar,
  FilterMultiChoice,
  FilterSelect,
  type FilterBarProps,
  type FilterBarSearch,
  type FilterMultiChoiceProps,
  type FilterSelectOption,
  type FilterSelectProps,
} from '@/components/app/filter-bar'
export { useFilterChip } from '@/components/app/filter-chips'
export { FilterDate, type FilterDateProps } from '@/components/app/filter-date'
export { FactList, FactListItem, type FactListItemProps, type FactListProps } from '@/components/app/fact-list'
export {
  DATE_FILTER_PRESETS,
  DATE_FILTER_PRESET_LABELS,
  dateFilterKeeps,
  dateFilterText,
  dateRangeValue,
  parseDateFilter,
  resolveDateFilter,
  type DateFilter,
  type DateFilterBounds,
  type DateFilterPreset,
} from '@/lib/date-filter'
export {
  SessionStage,
  SessionStageTime,
  SessionView,
  sessionStageLit,
  sessionStageMain,
  sessionStageQuiet,
  type SessionAlign,
  type SessionStageProps,
  type SessionStageTimeProps,
  type SessionStageTone,
  type SessionViewProps,
} from '@/components/app/session-view'
export { AllowReminders, type AllowRemindersProps } from '@/components/app/allow-reminders'
export {
  NotificationDevices,
  TestNotificationSetting,
  ThisDeviceSetting,
  type NotificationDevicesProps,
  type TestNotificationSettingProps,
  type ThisDeviceSettingProps,
} from '@/components/app/notification-settings'
export {
  StageCircle,
  type StageCircleProps,
  type StageCircleStage,
  type StageCircleTone,
} from '@/components/app/stage-circle'
export { Notice, NoticeRegion, type NoticeProps, type NoticeTone } from '@/components/app/notice'
export { FormConflictNotice, type FormConflictNoticeProps } from '@/components/app/form-conflict-notice'
export { ValueList, type ValueListItem, type ValueListProps } from '@/components/app/value-list'
export {
  ListHeader,
  type ListHeaderAction,
  type ListHeaderLink,
  type ListHeaderProps,
  type ListHeaderSecondaryAction,
  type ListHeaderSibling,
} from '@/components/app/list-header'
export {
  SettingsCard,
  SettingsPage,
  SettingsRow,
  type SettingsCardProps,
  type SettingsGroup,
  type SettingsPageProps,
  type SettingsRowAria,
  type SettingsRowProps,
} from '@/components/app/settings-page'
export { PaletteSetting, RowsSetting, type PaletteSettingProps, type RowsSettingProps } from '@/components/app/look-settings'
export { Timeline, type TimelineItem, type TimelineProps } from '@/components/app/timeline'
export {
  ChangeHistory,
  type ChangeHistoryItem,
  type ChangeHistoryKey,
  type ChangeHistoryProps,
} from '@/components/app/change-history'
export {
  EqualItems,
  type EqualItem,
  type EqualItemField,
  type EqualItemState,
  type EqualItemStep,
  type EqualItemTone,
  type EqualItemsLook,
  type EqualItemsProps,
} from '@/components/app/equal-items'
export {
  StepTrack,
  type StepTrackProps,
  type StepTrackState,
  type StepTrackStep,
} from '@/components/app/step-track'
export { NeedsYou, type NeedsYouItem, type NeedsYouProps, type NeedsYouTone } from '@/components/app/needs-you'
export { Freshness, type FreshnessProps } from '@/components/app/freshness'
export { isStale } from '@/lib/freshness'
export { PartEmpty, type PartEmptyAction, type PartEmptyProps, type PartEmptyState } from '@/components/app/part-empty'
export { SourceCredit, type Source, type SourceCreditProps } from '@/components/app/source-credit'
export { ProgressRing, type ProgressRingProps } from '@/components/app/progress-ring'
export { MarkedWords, type MarkedWordsProps } from '@/components/app/marked-words'
export { MarkedScale, type MarkedScaleMark, type MarkedScaleProps } from '@/components/app/marked-scale'
export {
  LineChart,
  type LineChartMark,
  type LineChartPoint,
  type LineChartProps,
} from '@/components/app/line-chart'
export {
  MultiLineChart,
  type ChartLane,
  type ChartLaneMark,
  type ChartLanes,
  type ChartSeries,
  type ChartTone,
  type MultiLineChartProps,
} from '@/components/app/multi-line-chart'
export {
  StackedAreaChart,
  type StackedAreaChartProps,
  type StackedSeries,
} from '@/components/app/stacked-area-chart'
export type { StackedLayout } from '@/lib/line-chart-layout'
export type { ChartQueryProps } from '@/components/app/chart-states'
export {
  MonthCalendar,
  type MonthCalendarItem,
  type MonthCalendarProps,
  type MonthCalendarTone,
} from '@/components/app/month-calendar'
export { StepBar, type StepBarProps } from '@/components/app/step-bar'
export { RatingStar, type RatingStarProps, type RatingStarValue } from '@/components/app/rating-star'
export { RatingScore, type RatingScoreGlyph, type RatingScoreProps } from '@/components/app/rating-score'
export { RatingInput, type RatingInputProps, type RatingInputSource } from '@/components/app/rating-input'
export { DateField, type DateFieldProps } from '@/components/app/date-field'
export { DateChoices, type DateChoice, type DateChoiceGroup, type DateChoicesProps } from '@/components/app/date-choices'
export {
  addPlainDays,
  comingWeekday,
  DATE_QUICK_PICKS,
  NEXT_WEEK_PICK,
  THIS_WEEKEND_PICK,
  TODAY_PICK,
  TOMORROW_PICK,
  type DateQuickPick,
} from '@/lib/date-quick-picks'
export { EmojiField, type EmojiFieldProps } from '@/components/app/emoji-field'
export { Emoji, EmojiTile, type EmojiProps, type EmojiTileProps } from '@/components/app/emoji'
export { EMOJI_ASSET_PATH, emojiImageName } from '@/components/app/emoji-image'
export { IconField, type IconFieldOption, type IconFieldProps } from '@/components/app/icon-field'
export { MonthDayField, type MonthDayFieldProps } from '@/components/app/month-day-field'
export { ImageField, type ImageFieldProps } from '@/components/app/image-field'
export { ImageViewer, type ImageViewerImage, type ImageViewerProps } from '@/components/app/image-viewer'
export { PhotoTile, type PhotoTileProps } from '@/components/app/photo-tile'
export { photoInPlace, type PhotoInPlaceOptions } from '@/components/app/photo-in-place'
export { DEFAULT_IMAGE_TYPES, shrinkImage, type ImageUpload, type ImageUploadResult, type ShrinkImageOptions } from '@/lib/image-file'
export {
  formatPlainDate,
  parsePlainDate,
  plainDateExamples,
  unreadableDateMessage,
  type ParsePlainDateOptions,
  type PlainDate,
} from '@/lib/plain-date'
export { formatMonthDay, isMonthDay, monthDayProblem, type MonthDay } from '@/lib/month-day'
export { RecurrenceField, type RecurrenceFieldProps } from '@/components/app/recurrence-field'
export {
  atLocal,
  formatRule,
  nextAfterCompletion,
  nextOccurrence,
  nextOccurrences,
  normalizeRecurrence,
  parseRule,
  RecurrenceError,
  recurrenceFromWeekdays,
  recurrenceProblem,
  weekStartMatters,
  type Recurrence,
  type RuleParts,
  type WeekdayCode,
} from '@/lib/recurrence'
export {
  parseRecurrencePhrase,
  recurrencePhrase,
  type PhraseOptions,
  type PhraseResult,
  type RecurrencePhraseOptions,
} from '@/lib/recurrence-phrase'
export {
  parseQuickAdd,
  type QuickAddOptions,
  type QuickAddRead,
  type QuickAddReadKind,
  type QuickAddResult,
  type QuickAddSpan,
  type QuickAddToken,
  type QuickAddTokenRead,
} from '@/lib/quick-add'
export {
  QuickAddChip,
  QuickAddInput,
  type QuickAddChipProps,
  type QuickAddInputProps,
} from '@/components/app/quick-add-input'
export {
  formatOccurrence,
  formatRecurrence,
  todayIn,
  type OccurrenceFormatOptions,
  type RecurrenceFormatOptions,
} from '@/lib/recurrence-format'
export {
  ChoiceCell,
  DateCell,
  LinkCell,
  LinkOut,
  MultiChoiceCell,
  NameCell,
  OptionalChoiceCell,
  RatingCell,
  TextCell,
  type ChoiceCellProps,
  type DateCellProps,
  type LinkCellProps,
  type MultiChoiceCellProps,
  type NameCellProps,
  type OptionalChoiceCellProps,
  type RatingCellProps,
  type TextCellProps,
} from '@/components/app/row-edit-cells'
export {
  ModuleCard,
  ModuleStrip,
  type CategorySlot,
  type ModuleCardLink,
  type ModuleCardPlace,
  type ModuleCardProps,
  type ModuleStripMobile,
  type ModuleStripProps,
} from '@/components/app/module-card'
export {
  WidgetCard,
  WidgetCardGroup,
  WidgetList,
  WidgetListItem,
  type WidgetCardGroupProps,
  type WidgetCardLink,
  type WidgetCardProps,
  type WidgetListItemProps,
} from '@/components/app/widget-card'
export { OverviewPage, type OverviewLink, type OverviewPageProps, type OverviewPart } from '@/components/app/overview-page'
export {
  GuidePage,
  type GuideGroup,
  type GuidePageProps,
  type GuidePicture,
  type GuideSection,
  type GuideStep,
} from '@/components/app/guide-page'
export { GuidePointer, type GuidePointerProps } from '@/components/app/guide-pointer'
export { guideSeenKey, useGuideFirstVisit, type GuideFirstVisit } from '@/hooks/use-guide-first-visit'
export { guideCoverage, guideSectionPaths, type GuideCoverage, type GuideCoverageOptions } from '@/lib/guide-coverage'
export { compactMoney, type CompactMoney } from '@/lib/compact-money'
export type { QueryState } from '@/components/app/query-state'
export { WidgetLayoutSheet, type WidgetLayoutSheetProps } from '@/components/app/widget-layout-sheet'
export { ThemeProvider } from '@/components/theme-provider'

// Screens outside the app shell
export { LoginRoute, type LoginRouteProps } from '@/routes/login'
export { RegisterRoute } from '@/routes/register'
export { ChangePasswordForm, ChangePasswordRoute, type ChangePasswordFormProps } from '@/routes/change-password'
export { NotFoundRoute, type NotFoundRouteProps } from '@/routes/not-found'
export { returnPath } from '@/routes/return-path'

// Auth — useAuth() is the only way to read it; the provider's internals stay private.
export { AuthProvider, useAuth } from '@/auth/use-auth'
export type { AuthContextValue, AuthStatus, AuthUser, SignInResult } from '@/auth/auth-context'

// Data layer contracts
export type { AppError, Page, QuerySpec } from '@/api/contracts'
export type { ErrorReportingOptions } from '@/error-reporting/reporter'
export { createQueryClient } from '@/api/query-client'

// Hooks
export { useTableUrlState, SEARCH_DEBOUNCE_MS, type TableUrlStateOptions, type TableUrlStateViewOptions, type TableUrlSearch } from '@/hooks/use-table-url-state'
export { useListReturnPath } from '@/hooks/use-list-return-path'
export { useTableLayout, type TableLayoutOptions } from '@/hooks/use-table-layout'
export {
  useWidgetLayout,
  createWidgetLayoutStore,
  mergeWidgetLayout,
  type SavedWidgetLayout,
  type WidgetLayout,
  type WidgetLayoutOptions,
  type WidgetLayoutStore,
} from '@/hooks/use-widget-layout'
export { tableHref, type TableHrefFilters } from '@/hooks/table-url-changes'
export type { FilterChoices, TableView, UrlChanges } from '@/hooks/table-url-changes'
export { useDebouncedValue } from '@/hooks/use-debounced-value'
export { useDocumentTitle } from '@/hooks/use-document-title'
export {
  afterRecordSaves,
  useRecordUpdate,
  type RecordChange,
  type RecordUpdateOptions,
} from '@/hooks/use-record-update'
// The query hooks for an entity of the standard shape (docs/foundation/add-an-entity.md step 6)
export {
  entityQueries,
  type EntityQueries,
  type EntityQueriesGateway,
  type EntityQueriesOptions,
  type EntityQueryKeys,
  type EntityRecordOf,
  type EntityRowOf,
} from '@/hooks/entity-queries'
export {
  useFormVersion,
  type FormConflict,
  type FormVersion,
  type FormVersionOptions,
} from '@/hooks/use-form-version'
export { useIsMobile } from '@/hooks/use-mobile'
// Timed screens (docs/foundation/timed-screens.md)
export { useWakeLock } from '@/hooks/use-wake-lock'
export {
  useSessionClock,
  type SessionClock,
  type SessionClockOptions,
  type SessionClockState,
  type SessionStatus,
} from '@/hooks/use-session-clock'
export { usePrefersReducedMotion } from '@/hooks/use-prefers-reduced-motion'
export { useMuted } from '@/hooks/use-muted'
// Keys and a game controller as one input layer (docs/foundation/controls.md)
export {
  useControls,
  keyLabel,
  legendRows,
  type Control,
  type ControlHandler,
  type ControlSource,
  type ControlSticks,
  type LegendRow,
  type PadButton,
  type RemoteButton,
  type PadState,
  type StickHandler,
  type UseControlsOptions,
} from '@/hooks/use-controls'
// A focus the pad moves across a grid of cards (docs/foundation/controls.md "A grid of cards")
export { useGridFocus, type GridDirection, type GridFocus, type UseGridFocusOptions } from '@/hooks/use-grid-focus'
export { ControlsLegend, type ControlsLegendProps } from '@/components/app/controls-legend'
export { PadGlyph, PadGlyphs, type PadGlyphProps, type PadGlyphsProps, type PadLetters } from '@/components/app/pad-glyph'
export { usePalette, type PaletteState } from '@/hooks/use-palette'
export {
  LIGHT_PALETTE_LABELS,
  LIGHT_PALETTES,
  PALETTE_LABELS,
  PALETTE_STORAGE_KEY,
  PALETTES,
  isLightPaletteName,
  isPaletteName,
  paletteColorScheme,
  type AppPaletteName,
  type LightPaletteName,
  type PaletteName,
} from '@/lib/palettes'
// A second main colour for a page or one part of it (docs/foundation/design-language.md "Section accents")
export { Accent, type AccentProps } from '@/components/app/accent'
export { usePageAccent } from '@/hooks/use-accent'
export { ACCENTS, type AccentChoice, type AccentName } from '@/lib/accents'
export { useRows, type RowsState } from '@/hooks/use-rows'
export { ROWS, ROWS_LABELS, ROWS_STORAGE_KEY, isRowsName, type RowsName } from '@/lib/rows'
export {
  createPushController,
  usePushPermission,
  type PushController,
  type PushControllerOptions,
  type PushEnvironment,
  type PushPermission,
  type PushStatus,
} from '@/hooks/use-push-permission'
export { usePushDevices, type PushDeviceRow, type PushDevices } from '@/hooks/use-push-devices'
export type { PushDevice } from '@/api/gateway/push'
export { hashEndpoint } from '@/lib/push-endpoint-hash'

// Utilities
export { cn } from '@/lib/utils'
export {
  canVibrate,
  cancelCues,
  chime,
  cuesInSync,
  hasLine,
  hush,
  loadLines,
  onAudioMended,
  onCuesRecovered,
  say,
  sequence,
  unlockAudio,
  vibrate,
  type AudioMend,
  type AudioMendReason,
  type ChimeOptions,
  type Cue,
  type CueTime,
  type SayOptions,
  type SequenceOptions,
  type VoiceLineClip,
} from '@/lib/audio-cues'
export {
  loadVoiceLines,
  useVoiceLines,
  voiceLineList,
  VOICE_BATCH,
  type VoiceLinesEnvironment,
  type VoiceLinesState,
} from '@/hooks/use-voice-lines'
export type { VoiceLine } from '@/api/gateway/voice'
export {
  keepAudioAlive,
  type KeepAudioAlive,
  type KeepAudioAliveOptions,
} from '@/lib/keep-audio-alive'
