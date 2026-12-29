export interface ManifestEntry {
  key: string;
  url: string;
  width: number;
  height: number;
}

export interface AssetManifest {
  scenes: Record<string, ManifestEntry>;
  portraits: Record<string, ManifestEntry>;
  sprites: Record<string, ManifestEntry>;
}

export interface DialogueLine {
  speaker: string;
  text: string;
  x: number; // % left
  y: number; // % top
  tail?: 'left' | 'right';
}

export interface GlowPoint {
  x: number;
  y: number;
  radius: number;
  color: string;
  alpha: number;
}

export interface SteamSource {
  x: number;
  y: number;
  driftX?: number;
  rise?: number;
  count?: number;
}

export interface CutsceneDef {
  id: string;
  sceneKey: string;
  locationLabel: string;
  steamAnchor?: SteamSource[];
  twinkleLights?: GlowPoint[];
  sunGlow?: GlowPoint;
  phoneGlow?: GlowPoint;
  dialogueSets: DialogueLine[][];
}

export interface OrderItem {
  id: string;
  label: string;
  shortLabel: string;
  color: string;
  /** Position in 480x270 dark store coordinates */
  x: number;
  y: number;
}

export interface PhoneCallBeat {
  triggerProgress: number; // 0.0 to 1.0 along the Traffic Rider road
  callerName: string;
  portraitKey?: string;
  avatarInitials: string;
  line: string;
}

export interface MissionDef {
  id: string;
  code: string;
  title: string;
  cutsceneId: string;
  timeLimitSec: number;
  customerName: string;
  customerFlat: string;
  doorIndex: number; // 0..3 matching doors 301..304
  portraitKey?: string;
  avatarInitials: string;
  orderItems: OrderItem[];
  roadDistanceM: number;
  trafficDensity: number; // 0.7..1.4
  midRideCall: PhoneCallBeat;
  onTimeReply: string;
  lateReply: string;
  baseTip: number;
}
