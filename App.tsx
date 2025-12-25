
import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { ScriptSegment, GenerationState, VideoConfig, SubtitleConfig, AppStep, VisualStyle } from './types';
import { processScriptInput, generateImageForSegment, generateSpeech, generateSoundEffect } from './services/geminiService';
import { saveProject, loadProject, deleteProject } from './utils/db';
import { decodeBase64, decodeAudioData } from './utils/audio';
import { downloadImagesAsZip } from './utils/zipUtils';
import { SetupStep } from './components/SetupStep';
import { StudioStep } from './components/StudioStep';
import { Loader2 } from 'lucide-react';

const DEFAULT_SUBTITLE_CONFIG: SubtitleConfig = {
  fontSize: 7.0,
  textColor: '#ffffff',
  backgroundColor: 'rgba(0, 0, 0, 0.0)', 
  outlineColor: '#000000',
  showOutline: true,
  verticalOffset: 20,
};

const DEFAULT_CONFIG: VideoConfig = {
  projectName: '',
  voice: 'Puck',
  transition: 'fade',
  resolution: '1080p',
  aspectRatio: '9:16',
  visualStyle: 'Cinematic',
  fps: 30,
  subtitle: DEFAULT_SUBTITLE_CONFIG,
  zoomSpeed: 0.15,
  panDirection: 'center',
  minSceneDuration: 3,
  maxSceneDuration: 6
};

const App: React.FC = () => {
  const [step, setStep] = useState<AppStep>('setup');
  const [inputValue, setInputValue] = useState('');
  const [segments, setSegments] = useState<ScriptSegment[]>([]);
  const [config, setConfig] = useState<VideoConfig>(DEFAULT_CONFIG);
  const [status, setStatus] = useState<GenerationState>({ isProcessing: false, progress: 0, message: '' });
  
  // Playback State
  const [loadedImages, setLoadedImages] = useState<Record<number, HTMLImageElement>>({});
  const [isPlaying, setIsPlaying] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const audioBuffersRef = useRef<Map<number, AudioBuffer>>(new Map());
  const sfxBuffersRef = useRef<Map<number, AudioBuffer>>(new Map()); // Store SFX separately
  const activeSourcesRef = useRef<AudioBufferSourceNode[]>([]);
  const rafRef = useRef<number>(0);
  const saveTimeoutRef = useRef<number>(0);

  // --- Initialization ---
  useEffect(() => {
    const init = async () => {
      const data = await loadProject();
      if (data) {
        setInputValue(data.inputValue || '');
        setSegments(data.segments || []);
        if (data.config) setConfig({ ...DEFAULT_CONFIG, ...data.config });
        if (data.segments?.length > 0) setStep('studio');
      }
    };
    init();
  }, []);

  // --- Auto Save ---
  useEffect(() => {
    if (segments.length === 0 && !inputValue) return;
    window.clearTimeout(saveTimeoutRef.current);
    saveTimeoutRef.current = window.setTimeout(async () => {
      await saveProject({ inputValue, segments, config });
    }, 1000);
    return () => window.clearTimeout(saveTimeoutRef.current);
  }, [inputValue, segments, config]);

  // --- Image Loader ---
  useEffect(() => {
    segments.forEach((s, idx) => {
      if (s.imageUrl && !loadedImages[idx]) {
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.src = s.imageUrl;
        img.onload = () => setLoadedImages(prev => ({ ...prev, [idx]: img }));
      }
    });
  }, [segments, loadedImages]);

  // --- Audio Pre-Decoding for Sync ---
  useEffect(() => {
    const decodeAll = async () => {
       const AudioContextClass = (window.AudioContext || (window as any).webkitAudioContext);
       if (!audioContextRef.current) audioContextRef.current = new AudioContextClass({ sampleRate: 24000 });
       const ctx = audioContextRef.current;
       
       for (const segment of segments) {
         // Decode Voice
         if (segment.audioData && !audioBuffersRef.current.has(segment.id)) {
           try {
             const buffer = await decodeAudioData(decodeBase64(segment.audioData), ctx, 24000, 1);
             audioBuffersRef.current.set(segment.id, buffer);
           } catch (e) { console.error("Audio decode error", e); }
         }
         // Decode SFX
         if (segment.sfxData && !sfxBuffersRef.current.has(segment.id)) {
            try {
              const buffer = await decodeAudioData(decodeBase64(segment.sfxData), ctx, 24000, 1);
              sfxBuffersRef.current.set(segment.id, buffer);
            } catch (e) { console.error("SFX decode error", e); }
         }
       }
    };
    if (segments.length > 0) decodeAll();
  }, [segments]);

  // --- Calculations ---
  const totalDuration = useMemo(() => segments.reduce((acc, s) => acc + s.duration, 0), [segments]);
  const sceneTimings = useMemo(() => {
    let current = 0;
    return segments.map(s => {
      const start = current;
      current += s.duration;
      return { start, end: current };
    });
  }, [segments]);

  // --- Helper: Generate Title Card Image ---
  const generateTitleCardImage = (title: string, subtext: string, bgColor: string = '#000000'): string => {
    const canvas = document.createElement('canvas');
    // High res for quality
    canvas.width = 1080;
    canvas.height = config.aspectRatio === '9:16' ? 1920 : config.aspectRatio === '16:9' ? 608 : 1080;
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';

    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    
    // Title
    ctx.font = '900 80px Inter';
    ctx.fillText(title.toUpperCase(), canvas.width / 2, canvas.height / 2 - 40);

    // Subtext
    ctx.font = '500 40px Inter';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(subtext, canvas.width / 2, canvas.height / 2 + 60);

    return canvas.toDataURL('image/png');
  };

  // --- Canvas Rendering ---
  const renderFrame = useCallback((time: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    // Resize canvas based on config aspect ratio logic
    let targetW = 1080;
    let targetH = 1920;
    if (config.aspectRatio === '16:9') { targetW = 1920; targetH = 1080; }
    else if (config.aspectRatio === '1:1') { targetW = 1080; targetH = 1080; }
    
    if (canvas.width !== targetW || canvas.height !== targetH) {
       canvas.width = targetW;
       canvas.height = targetH;
    }

    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    // Background Clear
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (segments.length === 0 && status.isProcessing) {
       ctx.fillStyle = '#1e1b4b';
       ctx.fillRect(0,0, canvas.width, canvas.height);
       return;
    }

    const sceneIdx = sceneTimings.findIndex(t => time >= t.start && time < t.end);
    if (sceneIdx === -1) {
       // Draw last frame static if valid
       if (segments.length > 0) drawScene(ctx, segments.length-1, 1, 0, canvas, 1.0);
       return;
    }

    const currentScene = segments[sceneIdx];
    const timing = sceneTimings[sceneIdx];
    const elapsed = time - timing.start;
    const progress = Math.min(1, Math.max(0, elapsed / currentScene.duration));

    // Transitions
    const tDuration = 0.5;
    if (config.transition !== 'none' && elapsed > currentScene.duration - tDuration && sceneIdx < segments.length - 1) {
       const tProg = (elapsed - (currentScene.duration - tDuration)) / tDuration;
       if (config.transition === 'fade') {
         drawScene(ctx, sceneIdx, 1 - tProg, 0, canvas, progress);
         drawScene(ctx, sceneIdx + 1, tProg, 0, canvas, 0);
       } else if (config.transition === 'slide') {
         drawScene(ctx, sceneIdx, 1, -tProg * canvas.width, canvas, progress);
         drawScene(ctx, sceneIdx + 1, 1, canvas.width * (1 - tProg), canvas, 0);
       }
    } else {
       drawScene(ctx, sceneIdx, 1, 0, canvas, progress);
    }
  }, [segments, sceneTimings, config, loadedImages, status]);

  const drawScene = (ctx: CanvasRenderingContext2D, idx: number, alpha: number, xOffset: number, canvas: HTMLCanvasElement, progress: number) => {
     const segment = segments[idx];
     const img = loadedImages[idx];
     
     ctx.save();
     ctx.globalAlpha = alpha;
     ctx.translate(xOffset, 0);

     if (!img) {
        // Placeholder
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(0,0, canvas.width, canvas.height);
     } else {
        // Ken Burns with per-scene overrides
        const zoom = segment.zoomSpeed ?? config.zoomSpeed;
        const pan = segment.panDirection ?? config.panDirection;
        
        // Slight ease-out for smoother feel
        const smoothProgress = 1 - Math.pow(1 - progress, 1.2);
        
        const scale = 1 + (smoothProgress * zoom);
        
        const maxOff = canvas.width * 0.1;
        let tx = 0, ty = 0;
        if (pan === 'left') tx = -maxOff * smoothProgress;
        else if (pan === 'right') tx = maxOff * smoothProgress;
        else if (pan === 'up') ty = -maxOff * smoothProgress;
        else if (pan === 'down') ty = maxOff * smoothProgress;

        ctx.translate(canvas.width/2, canvas.height/2);
        ctx.scale(scale, scale);
        ctx.translate(tx, ty);

        // Aspect Ratio Cover Logic
        const ratio = Math.max(canvas.width / img.naturalWidth, canvas.height / img.naturalHeight);
        const w = img.naturalWidth * ratio;
        const h = img.naturalHeight * ratio;
        ctx.drawImage(img, -w/2, -h/2, w, h);
     }
     ctx.restore();

     // SUBTITLES REMOVED as requested
     if (config.subtitle.backgroundColor !== 'rgba(0, 0, 0, 0.0)') {
        ctx.fillStyle = config.subtitle.backgroundColor;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
     }
  };

  // --- Animation Loop ---
  useEffect(() => {
    if (!isPlaying && !status.isProcessing) return;
    
    // If just processing (preview placeholder animation)
    if (status.isProcessing && !isPlaying) {
       const loop = () => { renderFrame(0); rafRef.current = requestAnimationFrame(loop); };
       loop();
       return () => cancelAnimationFrame(rafRef.current);
    }

    let lastTime = performance.now();
    const loop = (now: number) => {
       const delta = (now - lastTime) / 1000;
       lastTime = now;
       setCurrentTime(prev => {
          const next = prev + delta;
          if (next >= totalDuration) {
             setIsPlaying(false);
             return totalDuration;
          }
          return next;
       });
       rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafRef.current);
  }, [isPlaying, totalDuration, status.isProcessing, renderFrame]);

  // Static Render
  useEffect(() => {
    if (!isPlaying && !isRecording) renderFrame(currentTime);
  }, [currentTime, isPlaying, isRecording, renderFrame]);


  // --- Logic ---
  const handleStartGeneration = async () => {
    setSegments([]);
    setStep('studio');
    setLoadedImages({});
    setCurrentTime(0);
    setStatus({ isProcessing: true, progress: 0, message: 'Analyzing script...' });

    try {
      // 1. Generate core script
      const processed = await processScriptInput(inputValue, config.minSceneDuration, config.maxSceneDuration, config.aspectRatio);
      
      // 2. Add Intro
      const intro: ScriptSegment = {
        id: 0,
        text: `Presenting: ${config.projectName || 'My Story'}`,
        imagePrompt: 'Title Card',
        duration: 3,
        imageUrl: generateTitleCardImage(config.projectName || 'Viscript AI', 'Presents', '#0f172a'),
        panDirection: 'center',
        zoomSpeed: 0.05
      };

      // 3. Add Outro
      const outro: ScriptSegment = {
        id: processed.length + 1,
        text: 'Thanks for watching.',
        imagePrompt: 'Outro Card',
        duration: 3,
        imageUrl: generateTitleCardImage('The End', 'Created with Viscript AI', '#000000'),
        panDirection: 'center',
        zoomSpeed: 0.05
      };

      const updated = [intro, ...processed, outro];
      // Renumber IDs to be safe
      updated.forEach((s, i) => s.id = i);
      
      const AudioContextClass = (window.AudioContext || (window as any).webkitAudioContext);
      const ctx = new AudioContextClass({ sampleRate: 24000 });

      // 4. Generate Assets Loop
      for (let i = 0; i < updated.length; i++) {
         setStatus(prev => ({...prev, message: `Creating scene ${i+1}/${updated.length}...`, progress: Math.round(((i+1)/updated.length)*100)}));
         
         try {
            const seg = updated[i];
            const promises: Promise<any>[] = [];
            
            // Generate Image if not already exists (Intro/Outro have it)
            if (!seg.imageUrl) {
               promises.push(generateImageForSegment(seg.imagePrompt, config.aspectRatio, config.visualStyle).then(url => seg.imageUrl = url));
            }

            // Generate Voice (Simple TTS for intro/outro too)
            promises.push(generateSpeech(seg.text, config.voice).then(data => seg.audioData = data));

            // Generate SFX (Only for core scenes, skip Intro/Outro for now to keep clean)
            if (i > 0 && i < updated.length - 1) {
                promises.push(generateSoundEffect(seg.imagePrompt).then(data => seg.sfxData = data));
            }

            await Promise.all(promises);
            
            // Audio Sync Logic
            if (seg.audioData) {
               const buffer = await decodeAudioData(decodeBase64(seg.audioData), ctx);
               const audioDur = buffer.duration;
               audioBuffersRef.current.set(seg.id, buffer);
               // Update duration to fit audio
               seg.audioDuration = audioDur;
               seg.duration = Math.max(seg.duration, audioDur);
            }
            if (seg.sfxData) {
               const buffer = await decodeAudioData(decodeBase64(seg.sfxData), ctx);
               sfxBuffersRef.current.set(seg.id, buffer);
            }

            updated[i] = { ...seg };
            setSegments([...updated]);
         } catch(e) {
            console.error(e);
            updated[i] = { ...updated[i], error: 'Failed' };
            setSegments([...updated]);
         }
      }
      setStatus({ isProcessing: false, progress: 100, message: 'Done' });

    } catch (e) {
      console.error(e);
      setStatus({ isProcessing: false, progress: 0, message: 'Error' });
      setStep('setup');
    }
  };

  const stopAudio = () => {
    activeSourcesRef.current.forEach(s => { try { s.stop() } catch(e){} });
    activeSourcesRef.current = [];
  };

  const playAudioFrom = async (time: number) => {
     const AudioContextClass = (window.AudioContext || (window as any).webkitAudioContext);
     if (!audioContextRef.current) audioContextRef.current = new AudioContextClass({ sampleRate: 24000 });
     const ctx = audioContextRef.current;
     if (ctx.state === 'suspended') await ctx.resume();
     stopAudio();

     const anchor = ctx.currentTime;
     
     sceneTimings.forEach((t, idx) => {
        const seg = segments[idx];
        
        // Voice
        const buf = audioBuffersRef.current.get(seg.id);
        if (buf) {
            scheduleSource(ctx, buf, t, time, anchor, 1.0);
        }

        // SFX (Background level)
        const sfxBuf = sfxBuffersRef.current.get(seg.id);
        if (sfxBuf) {
            scheduleSource(ctx, sfxBuf, t, time, anchor, 0.4); // Lower volume
        }
     });
  };

  const scheduleSource = (ctx: AudioContext, buffer: AudioBuffer, t: {start: number, end: number}, time: number, anchor: number, volume: number) => {
     if (time >= t.end) return; 
     
     const gain = ctx.createGain();
     gain.gain.value = volume;
     gain.connect(ctx.destination);

     const src = ctx.createBufferSource();
     src.buffer = buffer;
     src.connect(gain);
     activeSourcesRef.current.push(src);

     if (time >= t.start && time < t.end) {
        // Playing currently
        const offset = time - t.start;
        src.start(anchor, offset);
     } else if (time < t.start) {
        // Future
        const delay = t.start - time;
        src.start(anchor + delay);
     }
  };

  const handleTogglePlayback = () => {
     if (isPlaying) {
        setIsPlaying(false);
        stopAudio();
     } else {
        const start = currentTime >= totalDuration ? 0 : currentTime;
        setCurrentTime(start);
        playAudioFrom(start);
        setIsPlaying(true);
     }
  };

  const handleSeek = (t: number) => {
     setCurrentTime(t);
     if (isPlaying) playAudioFrom(t);
  };

  const handleDownloadZip = () => {
    downloadImagesAsZip(segments);
  };

  const handleExport = async () => {
    if (isRecording) return;
    setIsRecording(true);
    setIsPlaying(false);
    stopAudio();

    const canvas = canvasRef.current!;
    const stream = canvas.captureStream(config.fps);
    const ctx = audioContextRef.current!;
    const dest = ctx.createMediaStreamDestination();
    
    // Schedule Audio for Export
    const now = ctx.currentTime;
    sceneTimings.forEach((t, idx) => {
       const seg = segments[idx];
       
       // Voice
       const buf = audioBuffersRef.current.get(seg.id);
       if (buf) {
          const src = ctx.createBufferSource();
          src.buffer = buf;
          src.connect(dest);
          src.start(now + t.start);
       }

       // SFX
       const sfxBuf = sfxBuffersRef.current.get(seg.id);
       if (sfxBuf) {
          const gain = ctx.createGain();
          gain.gain.value = 0.4;
          gain.connect(dest);
          const src = ctx.createBufferSource();
          src.buffer = sfxBuf;
          src.connect(gain);
          src.start(now + t.start);
       }
    });

    const mixed = new MediaStream([...stream.getTracks(), ...dest.stream.getTracks()]);
    
    // Attempt MP4, Fallback to VP9 WebM
    let mimeType = 'video/webm;codecs=vp9';
    if (MediaRecorder.isTypeSupported('video/mp4')) {
        mimeType = 'video/mp4';
    } else if (MediaRecorder.isTypeSupported('video/webm;codecs=vp9')) {
        mimeType = 'video/webm;codecs=vp9';
    } else {
        mimeType = 'video/webm';
    }

    const rec = new MediaRecorder(mixed, { mimeType });
    const chunks: Blob[] = [];
    rec.ondataavailable = e => chunks.push(e.data);
    rec.onstop = () => {
       const blob = new Blob(chunks, { type: mimeType });
       const url = URL.createObjectURL(blob);
       const a = document.createElement('a');
       a.href = url;
       // Extension check
       const ext = mimeType.includes('mp4') ? 'mp4' : 'webm';
       a.download = `${config.projectName || 'viscript'}.${ext}`;
       a.click();
       setIsRecording(false);
    };

    rec.start();
    
    // Manual Render Loop for Export
    let t = 0;
    const interval = 1000/config.fps;
    const totalFrames = Math.ceil(totalDuration * config.fps);
    let frame = 0;

    const tick = () => {
       if (frame >= totalFrames) {
          setTimeout(() => rec.stop(), 500); // Buffer
          return;
       }
       renderFrame(t);
       t += 1/config.fps;
       frame++;
       setTimeout(tick, interval);
    };
    tick();
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-200 font-sans selection:bg-indigo-500/30">
       {step === 'setup' ? (
         <div className="p-8">
            <SetupStep 
              inputValue={inputValue}
              setInputValue={setInputValue}
              config={config}
              setConfig={setConfig}
              onGenerate={handleStartGeneration}
              isProcessing={status.isProcessing}
            />
         </div>
       ) : (
         <div className="p-8">
            <StudioStep 
               segments={segments}
               config={config}
               status={status}
               onUpdateSegment={s => setSegments(prev => prev.map(p => p.id === s.id ? s : p))}
               onUpdateConfig={setConfig}
               onBack={() => setStep('setup')}
               onExport={handleExport}
               onDownloadZip={handleDownloadZip}
               isRecording={isRecording}
               isPlaying={isPlaying}
               onTogglePlayback={handleTogglePlayback}
               currentTime={currentTime}
               totalDuration={totalDuration}
               onSeek={handleSeek}
               canvasRef={canvasRef}
            />
         </div>
       )}
    </div>
  );
};

export default App;
