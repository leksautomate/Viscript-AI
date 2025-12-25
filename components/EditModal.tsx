
import React from 'react';
import { X, Clock, Move, Type, Image as ImageIcon, Edit3 } from 'lucide-react';
import { ScriptSegment, VideoConfig, PanDirection } from '../types';

const PAN_DIRECTIONS: PanDirection[] = ['center', 'left', 'right', 'up', 'down'];

interface EditModalProps {
  segment: ScriptSegment;
  config: VideoConfig;
  onClose: () => void;
  onUpdate: (updated: ScriptSegment) => void;
}

export const EditModal: React.FC<EditModalProps> = ({ segment, config, onClose, onUpdate }) => {
  const [edited, setEdited] = React.useState(segment);

  // Ensure visual duration is never less than audio duration to prevent overlap
  const minDuration = Math.ceil(segment.audioDuration || 1); 

  const handleSave = () => {
    onUpdate(edited);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 animate-in fade-in duration-200">
      <div className="absolute inset-0 bg-slate-950/98 backdrop-blur-3xl" onClick={onClose} />
      <div className="relative w-full max-w-2xl bg-slate-900 rounded-[2.5rem] border border-slate-800 shadow-2xl overflow-hidden animate-in zoom-in-95 duration-300 max-h-[90vh] flex flex-col">
        
        {/* Header */}
        <div className="p-8 border-b border-slate-800 flex justify-between items-center bg-slate-950/30">
           <div className="flex items-center gap-5">
             <div className="p-4 bg-indigo-500/10 rounded-2xl shadow-inner border border-indigo-500/10">
               <Edit3 className="w-6 h-6 text-indigo-400" />
             </div>
             <div>
                <h3 className="font-black uppercase tracking-[0.2em] text-indigo-400 text-sm">Scene {segment.id}</h3>
                <p className="text-[10px] text-slate-500 font-black uppercase tracking-widest mt-1">Fine-tune details</p>
             </div>
           </div>
           <button onClick={onClose} className="p-3 hover:bg-slate-800 rounded-full transition-colors text-slate-500 hover:text-white">
             <X className="w-6 h-6"/>
           </button>
        </div>
        
        <div className="p-8 space-y-8 overflow-y-auto custom-scrollbar">
          
          {/* Duration Control */}
          <div className="space-y-4 p-6 bg-slate-950/50 rounded-3xl border border-slate-800/50">
            <div className="flex justify-between items-center">
              <label className="text-[11px] font-black uppercase tracking-widest text-slate-500 flex items-center gap-2">
                <Clock className="w-3.5 h-3.5 text-emerald-500" /> Scene Duration
              </label>
              <div className="flex gap-2">
                 {edited.duration > minDuration && (
                   <span className="text-[10px] font-bold text-slate-500 py-2">Audio is {minDuration}s</span>
                 )}
                 <span className="text-[12px] font-black text-emerald-400 bg-emerald-500/10 px-4 py-1.5 rounded-full border border-emerald-500/20">{edited.duration.toFixed(1)}s</span>
              </div>
            </div>
            <input 
              type="range" 
              min={minDuration} 
              max={20} 
              step="0.1" 
              value={edited.duration} 
              onChange={e => setEdited({...edited, duration: parseFloat(e.target.value)})}
              className="w-full h-3 bg-slate-900 rounded-full appearance-none cursor-pointer accent-emerald-500 shadow-inner"
            />
            {minDuration > 1 && (
               <p className="text-[9px] text-slate-600 font-bold uppercase tracking-wide">Locked to minimum {minDuration}s to match voiceover length.</p>
            )}
          </div>

          {/* Motion Overrides */}
          <div className="p-6 bg-slate-950/50 rounded-3xl border border-slate-800/50 space-y-6">
            <label className="text-[11px] font-black uppercase tracking-widest text-slate-500 flex items-center gap-2">
              <Move className="w-3.5 h-3.5 text-purple-500" /> Motion Overrides
            </label>
            <div className="grid grid-cols-2 gap-6">
              <div className="space-y-2">
                 <span className="text-[9px] font-black text-slate-600 uppercase">Zoom Intensity</span>
                 <input 
                  type="range" min="0" max="0.5" step="0.01" 
                  value={edited.zoomSpeed ?? config.zoomSpeed} 
                  onChange={e => setEdited({...edited, zoomSpeed: parseFloat(e.target.value)})}
                  className="w-full h-2 bg-slate-900 rounded-lg appearance-none cursor-pointer accent-purple-500"
                />
              </div>
              <div className="space-y-2">
                 <span className="text-[9px] font-black text-slate-600 uppercase">Pan Direction</span>
                 <select 
                    value={edited.panDirection ?? config.panDirection}
                    onChange={e => setEdited({...edited, panDirection: e.target.value as PanDirection})}
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-2 py-2 text-[10px] font-bold outline-none focus:ring-1 focus:ring-purple-500"
                 >
                    {PAN_DIRECTIONS.map(d => <option key={d} value={d}>Pan {d}</option>)}
                 </select>
              </div>
            </div>
          </div>

          {/* Text & Prompt */}
          <div className="grid grid-cols-1 gap-6">
            <div className="space-y-3">
              <label className="text-[11px] font-black uppercase tracking-widest text-slate-500 flex items-center gap-2"><Type className="w-3.5 h-3.5" /> Narration</label>
              <textarea className="w-full bg-slate-950 p-6 border border-slate-800 rounded-3xl text-sm focus:ring-2 focus:ring-indigo-500 outline-none h-24 transition-all resize-none shadow-inner text-slate-300 leading-relaxed" value={edited.text} onChange={e => setEdited({...edited, text: e.target.value})} />
            </div>
            <div className="space-y-3">
              <label className="text-[11px] font-black uppercase tracking-widest text-slate-500 flex items-center gap-2"><ImageIcon className="w-3.5 h-3.5" /> Visual Prompt</label>
              <textarea className="w-full bg-slate-950 p-6 border border-slate-800 rounded-3xl text-sm focus:ring-2 focus:ring-indigo-500 outline-none h-24 transition-all resize-none shadow-inner text-slate-300 leading-relaxed" value={edited.imagePrompt} onChange={e => setEdited({...edited, imagePrompt: e.target.value})} />
            </div>
          </div>

          <button onClick={handleSave} className="w-full py-5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-[1.5rem] font-black uppercase shadow-xl shadow-indigo-600/20 transition-all active:scale-95 text-xs tracking-[0.3em]">
            Apply Changes
          </button>
        </div>
      </div>
    </div>
  );
};
