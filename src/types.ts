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

export interface CutsceneDef {
  id: string;
  sceneKey: string;
  locationLabel: string;
  steamAnchor?: { x: number; y: number }[];
  ambientTint?: number;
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
