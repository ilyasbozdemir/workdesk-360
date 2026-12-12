import type {
  AchievementDefinition,
  ChronologyIssue,
  ConfigValidationIssue,
  DataId,
  DocEval,
  DosyaContextDTO,
  LevelStatusInfo,
  Need,
  SnapshotMap,
} from "./belgeEngine";

export interface RequirementBadgeItem {
  need: Need;
  label: string;
  satisfied: boolean;
  severity: "hard" | "soft";
  targetFieldId: DataId | null;
}

export interface TopBarProps {
  dosyaId: number | null;
  ctx: DosyaContextDTO;
  evals: DocEval[];
  heroDocKey: string | null;
  xpInfo: LevelStatusInfo;
  achievements: AchievementDefinition[];
  chronology: ChronologyIssue[];
  notice: string | null;
  isRefreshing: boolean;
  onNavigateBack: () => void;
  onNavigateStage: (route: string) => void;
  onRefresh: () => void;
}

export interface RequirementBadgesProps {
  docEval: DocEval;
  activeDocKeys: Set<string>;
  onSelectDataBadge: (fieldId: DataId) => void;
  onSelectDocBadge: (docKey: string) => void;
}

export interface HeroCardProps {
  docEval: DocEval | null;
  finished: boolean;
  activeDocKeys: Set<string>;
  onOpenDrawer: (focusField?: DataId | null) => void;
  onSelectDocKey: (docKey: string) => void;
  onExecuteHero: (docEval: DocEval) => void;
}

export interface ParallelTabsProps {
  docs: DocEval[];
  selectedKey: string | null;
  onSelectDoc: (key: string) => void;
}

export interface UpcomingStripProps {
  upcoming: DocEval[];
  forbidden: DocEval[];
}

export interface DoneListProps {
  done: DocEval[];
  forbidden: DocEval[];
  onOpenDoc: (docEval: DocEval) => void;
  onRefreshDoc: (docEval: DocEval) => void;
}

export interface FieldSlotProps {
  fieldId: DataId;
  value: number | string | boolean | null | undefined;
  onChange: (nextVal: number | string | boolean | null) => void;
  autoFocus?: boolean;
}

export interface FillDrawerProps {
  isOpen: boolean;
  docEval: DocEval | null;
  ctx: DosyaContextDTO;
  focusFieldId: DataId | null;
  renderFieldSlot?: (props: FieldSlotProps) => React.ReactNode;
  onClose: () => void;
  onSavePatch?: (patch: Partial<DosyaContextDTO>) => void;
  onOpenStage?: (route: string) => void;
}

export interface StageFooterBarProps {
  heroStage?: number;
  onNavigateStage: (route: string) => void;
}

export interface DosyaBelgeWorkflowBundle {
  ctx: DosyaContextDTO;
  snaps: SnapshotMap;
}

export interface ConfigBannerProps {
  issues: ConfigValidationIssue[];
}
