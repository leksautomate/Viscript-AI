
import React from 'react';
import { 
  Sparkles, Volume2, Monitor, Settings2, Clock, Move, 
  RectangleVertical, RectangleHorizontal, Square, Play, Palette
} from 'lucide-react';
import { VideoConfig, VoiceName, ResolutionType, TransitionType, PanDirection, AspectRatio, VisualStyle } from '../types';
import { generateSpeech } from '../services/geminiService';
import { decodeBase64, decodeAudioData } from '../utils/audio';

interface SetupStepProps {
  inputValue: string;
  setInputValue: (val: string) => void;
  config: VideoConfig;
  setConfig: (val: VideoConfig) => void;
  onGenerate: () => void;
  isProcessing: boolean;
}

const VOICES: VoiceName[] = ['Puck', 'Charon', 'Fenrir', 'Zephyr'];
const RESOLUTIONS: ResolutionType[] = ['720p', '1080p'];
const TRANSITIONS: TransitionType[] = ['none', 'fade', 'slide'];
const STYLES: VisualStyle[] = ['Cinematic', '3D Render', 'Cyberpunk', 'Watercolor', 'Anime', 'Vintage Film', 'Noir', 'Comic Book'];

export const SetupStep: React.FC<SetupStepProps> = ({
  inputValue, setInputValue, config, setConfig, onGenerate, isProcessing
}) => {
  const [isPreviewing, setIsPreviewing] = React.useState(false);

  const previewVoice = async () => {
    if (isPreviewing) return;
    setIsPreviewing(true);
    try {
      const base64 = await generateSpeech(`This is a preview of the ${config.voice} voice.`, config.voice);
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      const buffer = await decodeAudioData(decodeBase64(base64), ctx);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);
      source.start();
      source.onended = () => setIsPreviewing(false);
    } catch (e) {
      console.error(e);
      setIsPreviewing(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="text-center space-y-4 mb-12">
        <h1 className="text-5xl font-black tracking-tighter bg-gradient-to-br from-indigo-400 via-purple-400 to-cyan-400 bg-clip-text text-transparent italic uppercase">
          Viscript AI
        </h1>
        <p className="text-slate-400 font-medium">Turn your text into a cinematic visual experience.</p>
      </div>

      <div className="bg-slate-900 rounded-[2.5rem] border border-slate-800 shadow-2xl p-8 md:p-12 space-y-8">
        
        {/* Project Name */}
        <div className="space-y-3">
          <label className="text-[11px] uppercase tracking-widest font-black text-slate-500">Project Name</label>
          <input 
            type="text" 
            value={config.projectName}
            onChange={(e) => setConfig({...config, projectName: e.target.value})}
            className="w-full bg-slate-950 border border-slate-800 rounded-2xl px-5 py-4 text-base font-bold focus:ring-2 focus:ring-indigo-500 outline-none text-white placeholder-slate-700 transition-all"
            placeholder="My Awesome Story..."
          />
        </div>

        {/* Script Input */}
        <div className="space-y-3">
          <label className="text-[11px] uppercase tracking-widest font-black text-slate-500 flex justify-between">
            <span>Script or Topic</span>
            <span className={inputValue.length > 5000 ? "text-red-400" : ""}>{inputValue.length} chars</span>
          </label>
          <textarea
            className="w-full h-48 bg-slate-950 border border-slate-800 rounded-3xl p-6 text-slate-300 focus:ring-2 focus:ring-indigo-500 outline-none transition-all resize-none shadow-inner text-sm leading-relaxed"
            placeholder="Paste your script here, or simply type a topic (e.g., 'The history of space exploration')..."
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
          />
        </div>

        {/* Configuration Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          
          {/* Visual Style */}
          <div className="space-y-2 lg:col-span-1">
            <label className="text-[10px] uppercase tracking-widest font-black text-slate-500 flex items-center gap-1.5"><Palette className="w-3.5 h-3.5"/> Visual Style</label>
            <select 
              value={config.visualStyle} 
              onChange={e => setConfig({...config, visualStyle: e.target.value as VisualStyle})} 
              className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-3 text-xs font-bold focus:ring-2 focus:ring-indigo-500 outline-none w-full appearance-none"
            >
              {STYLES.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>

          {/* Voice */}
          <div className="space-y-2">
            <label className="text-[10px] uppercase tracking-widest font-black text-slate-500 flex items-center gap-1.5"><Volume2 className="w-3.5 h-3.5"/> Male Voice</label>
            <div className="flex items-center gap-2">
              <select 
                value={config.voice} 
                onChange={e => setConfig({...config, voice: e.target.value as VoiceName})} 
                className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-3 text-xs font-bold focus:ring-2 focus:ring-indigo-500 outline-none w-full appearance-none"
              >
                {VOICES.map(v => <option key={v} value={v}>{v}</option>)}
              </select>
              <button onClick={previewVoice} className={`p-3 rounded-xl border transition-all ${isPreviewing ? 'bg-indigo-600 border-indigo-400 text-white animate-pulse' : 'bg-slate-950 border-slate-800 text-slate-400 hover:bg-slate-800'}`}>
                {isPreviewing ? <Volume2 className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current" />}
              </button>
            </div>
          </div>

          {/* Aspect Ratio */}
          <div className="space-y-2 lg:col-span-2">
             <label className="text-[10px] uppercase tracking-widest font-black text-slate-500 flex items-center gap-1.5"><Move className="w-3.5 h-3.5"/> Aspect Ratio</label>
             <div className="flex gap-2">
                {(['9:16', '16:9', '1:1'] as AspectRatio[]).map(ar => (
                  <button 
                    key={ar}
                    onClick={() => setConfig({...config, aspectRatio: ar})} 
                    className={`flex-1 py-3 rounded-xl border flex items-center justify-center gap-2 transition-all ${config.aspectRatio === ar ? 'bg-indigo-600 border-indigo-500 text-white shadow-lg shadow-indigo-500/20' : 'bg-slate-950 border-slate-800 text-slate-400 hover:bg-slate-800'}`}
                  >
                    {ar === '9:16' && <RectangleVertical className="w-4 h-4" />}
                    {ar === '16:9' && <RectangleHorizontal className="w-4 h-4" />}
                    {ar === '1:1' && <Square className="w-4 h-4" />}
                    <span className="text-xs font-bold">{ar}</span>
                  </button>
                ))}
             </div>
          </div>

          {/* Resolution */}
          <div className="space-y-2">
            <label className="text-[10px] uppercase tracking-widest font-black text-slate-500 flex items-center gap-1.5"><Monitor className="w-3.5 h-3.5"/> Quality</label>
            <select value={config.resolution} onChange={e => setConfig({...config, resolution: e.target.value as ResolutionType})} className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-3 text-xs font-bold focus:ring-2 focus:ring-indigo-500 outline-none w-full appearance-none">
              {RESOLUTIONS.map(r => <option key={r} value={r}>{r}</option>)}
            </select>
          </div>
        </div>

        {/* Advanced Settings Expander */}
        <div className="pt-6 border-t border-slate-800 grid grid-cols-1 md:grid-cols-2 gap-8">
           <div className="space-y-3">
              <label className="text-[10px] uppercase tracking-widest font-black text-slate-500 flex items-center gap-1.5"><Clock className="w-3.5 h-3.5"/> Scene Duration Target</label>
              <div className="bg-slate-950 border border-slate-800 rounded-xl px-5 py-4 flex items-center justify-between gap-4">
                <span className="text-[10px] font-bold text-slate-400 w-12">Min: {config.minSceneDuration}s</span>
                <input 
                  type="range" min="2" max="10" step="1" 
                  value={config.minSceneDuration} 
                  onChange={e => {
                    const val = parseInt(e.target.value);
                    setConfig({...config, minSceneDuration: val, maxSceneDuration: Math.max(val, config.maxSceneDuration)})
                  }} 
                  className="flex-1 h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-indigo-500" 
                />
                <span className="text-[10px] font-bold text-slate-400 w-12 text-right">Max: {config.maxSceneDuration}s</span>
                <input 
                  type="range" min="2" max="15" step="1" 
                  value={config.maxSceneDuration} 
                  onChange={e => setConfig({...config, maxSceneDuration: parseInt(e.target.value)})} 
                  className="flex-1 h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-indigo-500" 
                />
              </div>
              <p className="text-[9px] text-slate-500 italic">* Duration will automatically extend if audio narration is longer.</p>
           </div>
           
           <div className="space-y-3">
             <label className="text-[10px] uppercase tracking-widest font-black text-slate-500 flex items-center gap-1.5"><Settings2 className="w-3.5 h-3.5"/> Transitions</label>
             <div className="flex gap-2">
                {TRANSITIONS.map(t => (
                  <button 
                    key={t}
                    onClick={() => setConfig({...config, transition: t})}
                    className={`flex-1 py-3 rounded-xl border capitalize text-xs font-bold transition-all ${config.transition === t ? 'bg-slate-800 border-indigo-500/50 text-indigo-400' : 'bg-slate-950 border-slate-800 text-slate-500 hover:bg-slate-800'}`}
                  >
                    {t}
                  </button>
                ))}
             </div>
           </div>
        </div>

        <button
          onClick={onGenerate}
          disabled={isProcessing || !inputValue.trim()}
          className="w-full py-6 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white rounded-2xl font-black text-sm tracking-[0.2em] uppercase shadow-xl shadow-indigo-600/20 hover:scale-[1.01] active:scale-[0.99] transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-3"
        >
          {isProcessing ? (
             <span className="animate-pulse">Processing Narrative...</span>
          ) : (
            <>
              <Sparkles className="w-5 h-5" /> Generate Storyboard
            </>
          )}
        </button>

      </div>
    </div>
  );
};
