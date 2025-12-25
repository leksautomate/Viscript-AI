
import React, { useRef, useState, useEffect } from 'react';
import { 
  Play, Pause, Film, Loader2, Download, Trash2, Edit3, ArrowLeft, 
  Settings2, Palette, Type as TypeIcon, Image as ImageIcon, Sliders, CheckCircle2,
  FileArchive
} from 'lucide-react';
import { ScriptSegment, VideoConfig, SubtitleConfig, GenerationState } from '../types';
import { EditModal } from './EditModal';

interface StudioStepProps {
  segments: ScriptSegment[];
  config: VideoConfig;
  status: GenerationState;
  onUpdateSegment: (s: ScriptSegment) => void;
  onUpdateConfig: (c: VideoConfig) => void;
  onBack: () => void;
  onExport: () => void;
  onDownloadZip: () => void; // New prop
  isRecording: boolean;
  isPlaying: boolean;
  onTogglePlayback: () => void;
  currentTime: number;
  totalDuration: number;
  onSeek: (time: number) => void;
  canvasRef: React.RefObject<HTMLCanvasElement>;
}

export const StudioStep: React.FC<StudioStepProps> = ({
  segments, config, status, onUpdateSegment, onUpdateConfig, onBack,
  onExport, onDownloadZip, isRecording, isPlaying, onTogglePlayback, currentTime, totalDuration, onSeek, canvasRef
}) => {
  const [editingSegment, setEditingSegment] = useState<ScriptSegment | null>(null);
  const [activeTab, setActiveTab] = useState<'scenes' | 'design'>('scenes');

  const updateSubtitle = (key: keyof SubtitleConfig, value: any) => {
    onUpdateConfig({
      ...config,
      subtitle: { ...config.subtitle, [key]: value }
    });
  };

  return (
    <div className="max-w-[1600px] mx-auto animate-in fade-in duration-500">
      
      {/* Top Bar */}
      <div className="flex items-center justify-between mb-8 px-4">
        <button onClick={onBack} className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500 hover:text-white transition-colors">
          <ArrowLeft className="w-4 h-4" /> Back to Setup
        </button>
        <div className="flex gap-4">
           <button 
              onClick={onDownloadZip}
              className="flex items-center gap-2 bg-slate-800 hover:bg-slate-700 text-white px-6 py-3 rounded-full text-xs font-black transition-all border border-slate-700 uppercase tracking-widest"
            >
              <FileArchive className="w-4 h-4" /> IMAGES ZIP
            </button>
           <button 
              onClick={onExport}
              disabled={isRecording}
              className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white px-8 py-3 rounded-full text-xs font-black transition-all shadow-xl shadow-emerald-600/20 disabled:opacity-50 border border-emerald-400/20 uppercase tracking-widest"
            >
              {isRecording ? <Loader2 className="w-4 h-4 animate-spin" /> : <Film className="w-4 h-4 fill-current" />}
              {isRecording ? 'RENDERING VIDEO...' : 'EXPORT VIDEO'}
            </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Left Panel: Preview */}
        <div className="lg:col-span-5 flex flex-col gap-6">
           <div className="bg-slate-900 rounded-[3rem] p-6 border border-slate-800 shadow-2xl relative sticky top-24">
              <div 
                  className={`bg-black rounded-[2.5rem] border border-slate-800 relative overflow-hidden flex items-center justify-center shadow-2xl group/preview transition-all duration-500 mx-auto ${config.aspectRatio === '16:9' ? 'aspect-video w-full' : config.aspectRatio === '1:1' ? 'aspect-square w-full max-w-[600px]' : 'aspect-[9/16] h-[70vh]'}`}
                >
                  <canvas 
                    ref={canvasRef} 
                    className="w-full h-full object-contain"
                  />
                  
                  {!isPlaying && segments.length > 0 && !isRecording && (
                    <button 
                      onClick={onTogglePlayback}
                      className="absolute inset-0 bg-black/40 backdrop-blur-[2px] flex items-center justify-center group/play transition-all duration-300 opacity-0 group-hover/preview:opacity-100 z-10"
                    >
                      <div className="w-24 h-24 bg-white text-slate-950 rounded-full flex items-center justify-center shadow-2xl transition-all group-hover/play:scale-110 group-active/play:scale-90 ring-8 ring-white/20">
                        <Play className="w-12 h-12 fill-current translate-x-1.5" />
                      </div>
                    </button>
                  )}

                  {isRecording && (
                    <div className="absolute inset-0 bg-black/90 backdrop-blur-2xl flex flex-col items-center justify-center text-center p-8 z-50">
                       <Loader2 className="w-12 h-12 text-emerald-500 animate-spin mb-4" />
                       <h3 className="text-lg font-black text-white uppercase tracking-wider">Exporting</h3>
                    </div>
                  )}
              </div>

              {/* Playback Controls */}
              <div className="mt-6 px-4 pb-2">
                 <div className="flex items-center gap-4">
                    <button onClick={onTogglePlayback} className="w-12 h-12 flex items-center justify-center bg-slate-800 hover:bg-slate-700 rounded-full transition-colors text-white">
                      {isPlaying ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 fill-current translate-x-0.5" />}
                    </button>
                    <div className="flex-1 space-y-2">
                       <input 
                          type="range" 
                          min="0" 
                          max={totalDuration} 
                          step="0.1" 
                          value={currentTime} 
                          onChange={(e) => onSeek(parseFloat(e.target.value))}
                          className="w-full h-1.5 bg-slate-800 rounded-full appearance-none cursor-pointer accent-indigo-500"
                        />
                        <div className="flex justify-between text-[10px] font-black text-slate-500 uppercase">
                          <span>{currentTime.toFixed(1)}s</span>
                          <span>{totalDuration.toFixed(1)}s</span>
                        </div>
                    </div>
                 </div>
              </div>
           </div>
        </div>

        {/* Right Panel: Tools & Scene List */}
        <div className="lg:col-span-7 space-y-6">
           
           {/* Tab Switcher */}
           <div className="flex p-1 bg-slate-900 rounded-2xl border border-slate-800 w-fit">
              <button 
                onClick={() => setActiveTab('scenes')}
                className={`px-6 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all ${activeTab === 'scenes' ? 'bg-slate-800 text-white shadow-lg' : 'text-slate-500 hover:text-slate-300'}`}
              >
                Scenes
              </button>
              <button 
                onClick={() => setActiveTab('design')}
                className={`px-6 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all ${activeTab === 'design' ? 'bg-slate-800 text-white shadow-lg' : 'text-slate-500 hover:text-slate-300'}`}
              >
                Design
              </button>
           </div>

           {activeTab === 'scenes' ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-h-[80vh] overflow-y-auto pr-2 custom-scrollbar">
                {status.isProcessing && (
                   <div className="col-span-full p-8 border border-slate-800 rounded-3xl bg-slate-900/50 flex flex-col items-center justify-center gap-4">
                      <Loader2 className="w-8 h-8 animate-spin text-indigo-500" />
                      <p className="text-xs font-black uppercase tracking-widest text-slate-400">{status.message}</p>
                   </div>
                )}
                {segments.map((segment) => (
                  <div key={segment.id} className="bg-slate-900 border border-slate-800 rounded-3xl p-4 flex gap-4 group hover:border-slate-700 transition-colors">
                     <div className={`w-24 bg-slate-950 rounded-2xl overflow-hidden flex-shrink-0 relative ${config.aspectRatio === '16:9' ? 'aspect-video' : config.aspectRatio === '1:1' ? 'aspect-square' : 'aspect-[9/16]'}`}>
                        {segment.imageUrl ? (
                          <img src={segment.imageUrl} className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center"><Loader2 className="w-6 h-6 animate-spin text-slate-700" /></div>
                        )}
                        <span className="absolute bottom-1 right-1 text-[9px] font-black bg-black/60 text-white px-1.5 py-0.5 rounded backdrop-blur-sm">{segment.duration.toFixed(1)}s</span>
                     </div>
                     <div className="flex-1 flex flex-col justify-between py-1">
                        <p className="text-xs text-slate-400 font-medium line-clamp-2 leading-relaxed">"{segment.text}"</p>
                        <div className="flex justify-end pt-2">
                           <button onClick={() => setEditingSegment(segment)} className="flex items-center gap-2 text-[10px] font-black uppercase tracking-wider text-indigo-400 hover:text-indigo-300 bg-indigo-500/10 hover:bg-indigo-500/20 px-3 py-1.5 rounded-lg transition-colors">
                             <Edit3 className="w-3 h-3" /> Edit
                           </button>
                        </div>
                     </div>
                  </div>
                ))}
              </div>
           ) : (
              <div className="bg-slate-900 border border-slate-800 rounded-[2.5rem] p-8 space-y-8 animate-in fade-in slide-in-from-right-4 duration-300">
                  <div className="space-y-6">
                      <h4 className="text-xs font-black uppercase tracking-widest text-slate-500 flex items-center gap-2 border-b border-slate-800 pb-4"><ImageIcon className="w-4 h-4 text-purple-400" /> Overlay</h4>
                      <div className="space-y-4">
                        <div className="flex justify-between text-[10px] font-bold text-slate-500 uppercase"><span>Background Dimming</span></div>
                        <input type="range" min="0" max="1" step="0.1" value={parseFloat(config.subtitle.backgroundColor.match(/[\d\.]+(?=\))/)?.[0] || '0.0')} onChange={e => updateSubtitle('backgroundColor', `rgba(0,0,0,${e.target.value})`)} className="w-full h-2 bg-slate-950 rounded-full appearance-none cursor-pointer accent-purple-500" />
                        <p className="text-[10px] text-slate-600">Adjust the darkening of images (useful for overlaying your own text later).</p>
                      </div>
                  </div>
              </div>
           )}
        </div>
      </div>

      {editingSegment && (
        <EditModal 
          segment={editingSegment} 
          config={config}
          onClose={() => setEditingSegment(null)} 
          onUpdate={onUpdateSegment} 
        />
      )}
    </div>
  );
};
