
export type TransitionType = 'none' | 'fade' | 'slide';
// Removed 'Kore' (Female), kept Male voices
export type VoiceName = 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr';
export type ResolutionType = '720p' | '1080p';
export type PanDirection = 'center' | 'left' | 'right' | 'up' | 'down';
export type AspectRatio = '16:9' | '9:16' | '1:1';
export type AppStep = 'setup' | 'studio';
export type VisualStyle = 'Cinematic' | '3D Render' | 'Cyberpunk' | 'Watercolor' | 'Anime' | 'Vintage Film' | 'Noir' | 'Comic Book';

export interface SubtitleConfig {
  fontSize: number; // percentage of width
  textColor: string;
  backgroundColor: string;
  outlineColor: string;
  showOutline: boolean;
  verticalOffset: number; // percentage from bottom
}

export interface ScriptSegment {
  id: number;
  text: string;
  duration: number; // seconds
  imagePrompt: string;
  imageUrl?: string;
  audioData?: string; // base64 PCM data
  audioDuration?: number; // exact duration of the audio file
  sfxData?: string; // base64 PCM data for sound effect
  isGenerating?: boolean;
  isGeneratingAudio?: boolean;
  error?: string;
  zoomSpeed?: number;
  panDirection?: PanDirection;
}

export interface GenerationState {
  isProcessing: boolean;
  progress: number;
  message: string;
}

export interface VideoConfig {
  projectName: string;
  voice: VoiceName;
  transition: TransitionType;
  resolution: ResolutionType;
  aspectRatio: AspectRatio;
  visualStyle: VisualStyle;
  fps: number;
  subtitle: SubtitleConfig;
  minSceneDuration: number;
  maxSceneDuration: number;
  zoomSpeed: number; 
  panDirection: PanDirection;
}
