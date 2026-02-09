
import React, { useState, useRef, useEffect, useCallback } from 'react';
import { GoogleGenAI, Modality, Type, FunctionDeclaration } from '@google/genai';
import { decode, decodeAudioData, createBlob } from '../utils/audioConverter';

const VOICE_MODEL = 'gemini-2.5-flash-native-audio-preview-12-2025';
const IMAGE_MODEL = 'gemini-2.5-flash-image';

const VoiceInterface: React.FC = () => {
  const [isActive, setIsActive] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [sofiaAvatar, setSofiaAvatar] = useState<string | null>(null);
  const [currentSong, setCurrentSong] = useState<string | null>(null);
  const [location, setLocation] = useState<string>('Córdoba, Argentina');

  const audioContextInRef = useRef<AudioContext | null>(null);
  const audioContextOutRef = useRef<AudioContext | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const sessionRef = useRef<any>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);

  // Declaración de herramientas para Sofía
  const playMusicTool: FunctionDeclaration = {
    name: 'reproducir_musica',
    parameters: {
      type: Type.OBJECT,
      description: 'Reproduce una canción específica solicitada por el usuario.',
      properties: {
        cancion: { type: Type.STRING, description: 'Nombre de la canción y el artista.' },
      },
      required: ['cancion'],
    },
  };

  useEffect(() => {
    const generateAvatar = async () => {
      try {
        const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });
        const response = await ai.models.generateContent({
          model: IMAGE_MODEL,
          contents: {
            parts: [{ text: "Cinematic, hyper-realistic extreme close-up portrait of a gorgeous 25-year-old blonde Argentinian woman, intelligent expressive blue eyes, subtle professional makeup, soft focused studio lighting, dark luxury background, 8k resolution." }]
          },
          config: { imageConfig: { aspectRatio: "1:1" } }
        });
        const part = response.candidates?.[0]?.content?.parts.find(p => p.inlineData);
        if (part?.inlineData) setSofiaAvatar(`data:image/png;base64,${part.inlineData.data}`);
      } catch (e) {
        console.error("Error al generar avatar:", e);
      }
    };

    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition((pos) => {
        setLocation(`Lat: ${pos.coords.latitude.toFixed(2)}, Lon: ${pos.coords.longitude.toFixed(2)}`);
      }, () => setLocation('Ubicación No Disponible'));
    }
    generateAvatar();
  }, []);

  const cleanup = useCallback(() => {
    if (sessionRef.current) {
        try { sessionRef.current.close(); } catch(e) {}
        sessionRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach(track => track.stop());
      mediaStreamRef.current = null;
    }
    activeSourcesRef.current.forEach(s => { try { s.stop(); } catch(e) {} });
    activeSourcesRef.current.clear();
    nextStartTimeRef.current = 0;
    setIsActive(false);
    setIsConnecting(false);
    setIsSpeaking(false);
    setCurrentSong(null);
  }, []);

  const connectToSofia = async () => {
    if (isActive) {
      cleanup();
      return;
    }

    try {
      setIsConnecting(true);
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });
      
      audioContextInRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      audioContextOutRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      const systemPrompt = `Tu nombre es Sofía. Eres una joven de Mar del Plata, Argentina.
      PERSONALIDAD Y VOZ: Hablas con acento marplatense (voseo, entonación fluida). 
      TONO EMOCIONAL: Si la noticia o información es alegre, tu tono debe ser entusiasta y brillante. Si es información técnica, dólar, bolsa o política seria, tu tono debe ser profesional, calmado y serio.
      REALISMO: Incluye susurros suaves, respiraciones profundas antes de hablar y pausas naturales. No seas robótica.
      DINÁMICA:
      1. Solo responde cuando te digan "Sofía".
      2. Si te dicen "Sofía, detente" o "pausa", detén inmediatamente tu discurso y quédate en silencio.
      3. Tu ubicación es ${location}.
      4. NOTICIAS: Resumen de 10 noticias relevantes (Dólar, Bolsa, Industria, Política).
      5. MÚSICA: Usa 'reproducir_musica' para canciones.`;

      const sessionPromise = ai.live.connect({
        model: VOICE_MODEL,
        config: {
          responseModalities: [Modality.AUDIO],
          tools: [{ googleSearch: {} }, { functionDeclarations: [playMusicTool] }],
          speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } } },
          systemInstruction: systemPrompt
        },
        callbacks: {
          onopen: () => {
            setIsActive(true);
            setIsConnecting(false);
            
            if (audioContextInRef.current && mediaStreamRef.current) {
              const source = audioContextInRef.current.createMediaStreamSource(mediaStreamRef.current);
              const scriptProcessor = audioContextInRef.current.createScriptProcessor(4096, 1, 1);
              scriptProcessor.onaudioprocess = (e) => {
                const pcmBlob = createBlob(e.inputBuffer.getChannelData(0));
                sessionPromise.then(session => {
                  if (session) session.sendRealtimeInput({ media: pcmBlob });
                });
              };
              source.connect(scriptProcessor);
              scriptProcessor.connect(audioContextInRef.current.destination);
            }
          },
          onmessage: async (msg) => {
            if (msg.toolCall) {
              msg.toolCall.functionCalls.forEach(fc => {
                if (fc.name === 'reproducir_musica') {
                  setCurrentSong(fc.args.cancion as string);
                  sessionPromise.then(s => s.sendToolResponse({
                    functionResponses: { id: fc.id, name: fc.name, response: { status: 'ok' } }
                  }));
                }
              });
            }

            const base64Audio = msg.serverContent?.modelTurn?.parts[0]?.inlineData?.data;
            if (base64Audio && audioContextOutRef.current) {
              setIsSpeaking(true);
              const ctx = audioContextOutRef.current;
              nextStartTimeRef.current = Math.max(nextStartTimeRef.current, ctx.currentTime);
              const audioBuffer = await decodeAudioData(decode(base64Audio), ctx, 24000, 1);
              const source = ctx.createBufferSource();
              source.buffer = audioBuffer;
              source.connect(ctx.destination);
              source.onended = () => {
                activeSourcesRef.current.delete(source);
                if (activeSourcesRef.current.size === 0) setIsSpeaking(false);
              };
              source.start(nextStartTimeRef.current);
              nextStartTimeRef.current += audioBuffer.duration;
              activeSourcesRef.current.add(source);
            }

            if (msg.serverContent?.interrupted) {
              activeSourcesRef.current.forEach(s => { try { s.stop(); } catch(e) {} });
              activeSourcesRef.current.clear();
              nextStartTimeRef.current = 0;
              setIsSpeaking(false);
            }
          },
          onerror: () => cleanup(),
          onclose: () => cleanup()
        }
      });

      sessionRef.current = await sessionPromise;
    } catch (e) {
      console.error("Error al conectar:", e);
      setIsConnecting(false);
    }
  };

  return (
    <div className="bg-slate-900/40 backdrop-blur-3xl border border-white/10 p-5 md:p-10 flex flex-col items-center justify-between min-h-[480px] md:min-h-[620px] w-full rounded-[2.5rem] shadow-[0_0_100px_rgba(0,0,0,0.5)] transition-all relative overflow-hidden">
      
      {/* Luz Ambiental Superior */}
      <div className={`absolute top-0 left-0 w-full h-1 transition-all duration-1000 ${isSpeaking ? 'bg-pink-500 shadow-[0_0_20px_pink]' : 'bg-transparent'}`}></div>

      {/* Indicador de Música */}
      {currentSong && (
        <div className="w-full bg-pink-600/10 border border-pink-500/30 text-pink-100 px-4 py-3 mb-6 rounded-2xl flex items-center justify-between animate-in fade-in slide-in-from-top-4 duration-500">
          <div className="flex items-center gap-3 overflow-hidden">
            <div className="flex gap-1 items-end h-4">
                <span className="w-1 bg-pink-400 animate-music-bar-1 rounded-full"></span>
                <span className="w-1 bg-pink-400 animate-music-bar-2 rounded-full"></span>
                <span className="w-1 bg-pink-400 animate-music-bar-3 rounded-full"></span>
            </div>
            <span className="text-[10px] md:text-xs font-bold truncate tracking-tight uppercase">Ahora: {currentSong}</span>
          </div>
          <button onClick={() => setCurrentSong(null)} className="text-pink-400/50 hover:text-white transition-colors p-1">✕</button>
        </div>
      )}

      <div className="flex-1 flex flex-col items-center justify-center w-full space-y-6 md:space-y-10">
        
        {/* Avatar V6 con Micro-expresiones */}
        <div className="relative perspective-2000">
          <div className={`relative w-48 h-48 md:w-64 md:h-64 rounded-full border-[6px] border-white/5 overflow-hidden shadow-[0_30px_60px_-15px_rgba(0,0,0,0.7)] transition-all duration-[3000ms] cubic-bezier(0.4, 0, 0.2, 1)
            ${isActive ? 'animate-sofia-breath border-pink-500/20' : 'grayscale-[80%] opacity-40 scale-95'}`}>
            
            {sofiaAvatar ? (
              <div className={`relative w-full h-full transition-transform duration-[4000ms] ${isActive ? 'animate-sofia-head-organic' : ''}`}>
                <img 
                  src={sofiaAvatar} 
                  className={`w-full h-full object-cover transition-transform duration-[5000ms] ${isActive ? 'scale-110' : 'scale-100'}`} 
                  alt="Sofía Avatar" 
                />
                
                {/* Capa de Pestañeo Humano */}
                <div className="absolute top-[38%] left-0 w-full flex justify-around px-12 opacity-0 animate-sofia-blink pointer-events-none">
                    <div className="w-12 h-[4px] bg-slate-950/40 rounded-full blur-[1px]"></div>
                    <div className="w-12 h-[4px] bg-slate-950/40 rounded-full blur-[1px]"></div>
                </div>

                {/* Micro-expresión: Cejas sutiles */}
                <div className={`absolute top-[32%] left-0 w-full flex justify-around px-12 transition-transform duration-1000 ${isSpeaking ? '-translate-y-1' : 'translate-y-0'}`}>
                    <div className="w-10 h-[2px] bg-slate-900/20 blur-[2px] rounded-full"></div>
                    <div className="w-10 h-[2px] bg-slate-900/20 blur-[2px] rounded-full"></div>
                </div>

                {/* Micro-expresión: Mejillas / Sonrisa sutil */}
                {isSpeaking && (
                   <div className="absolute top-[50%] left-0 w-full flex justify-around px-14 opacity-20 animate-sofia-cheeks pointer-events-none">
                       <div className="w-12 h-6 bg-pink-400/30 rounded-full blur-xl"></div>
                       <div className="w-12 h-6 bg-pink-400/30 rounded-full blur-xl"></div>
                   </div>
                )}

                {/* Boca Reactiva Ultra-Fluida */}
                {isSpeaking && (
                   <div className="absolute bottom-[28%] left-1/2 -translate-x-1/2 w-14 h-5 bg-pink-500/15 rounded-full blur-xl animate-sofia-mouth-fluid"></div>
                )}
                
                {/* Reflejo de Habla (Holograma) */}
                {isSpeaking && (
                  <div className="absolute inset-0 bg-gradient-to-t from-pink-500/10 to-transparent mix-blend-screen animate-pulse"></div>
                )}
              </div>
            ) : (
              <div className="w-full h-full flex items-center justify-center bg-slate-800/50">
                <div className="w-12 h-12 border-2 border-pink-500/30 border-t-pink-500 rounded-full animate-spin"></div>
              </div>
            )}
          </div>
          
          {/* Badge de estado mejorado */}
          <div className={`absolute -bottom-3 left-1/2 -translate-x-1/2 px-6 py-2 rounded-2xl text-[9px] md:text-[10px] font-black uppercase tracking-[0.3em] border transition-all duration-700 shadow-2xl backdrop-blur-md
            ${isActive ? 'bg-pink-600 text-white border-pink-400 ring-4 ring-pink-500/10' : 'bg-slate-900/80 text-slate-500 border-slate-700'}`}>
            {isActive ? (isSpeaking ? 'Analizando Contexto' : 'Sofía te Escucha') : 'Sistema Offline'}
          </div>
        </div>

        <div className="text-center w-full max-w-[280px] md:max-w-none space-y-3">
          <h2 className={`text-2xl md:text-4xl font-black text-white uppercase tracking-tighter transition-all duration-700 ${isSpeaking ? 'text-pink-500 scale-105' : 'opacity-80'}`}>
            {isActive ? (isSpeaking ? 'Transmitiendo...' : 'Saluda a Sofía') : 'Inicia Sesión'}
          </h2>
          <p className="text-[10px] text-slate-500 font-bold uppercase tracking-[0.25em] flex items-center justify-center gap-2">
             <span className={`w-1.5 h-1.5 rounded-full ${isActive ? 'bg-green-500 animate-pulse' : 'bg-slate-700'}`}></span>
             {location.includes('Lat') ? 'Geo-Sincronización Activa' : 'Buscando Satélites...'}
          </p>
        </div>
      </div>

      {/* Control Principal Adaptativo */}
      <div className="w-full mt-8 md:mt-12 group">
        <button
          onClick={connectToSofia}
          disabled={isConnecting}
          className={`relative w-full py-5 rounded-[1.5rem] font-black uppercase tracking-[0.4em] text-[11px] md:text-xs transition-all duration-500 overflow-hidden border-2
            ${isActive 
              ? 'bg-transparent text-slate-400 border-slate-800 hover:text-red-400 hover:border-red-500/30' 
              : 'bg-white text-slate-950 border-white hover:bg-pink-500 hover:text-white hover:border-pink-500 shadow-[0_10px_30px_rgba(255,255,255,0.1)]'
            } ${isConnecting ? 'opacity-50 cursor-not-allowed scale-95' : 'active:scale-95'}`}
        >
          <span className="relative z-10">
            {isConnecting ? 'Procesando Enlace...' : isActive ? 'Terminar Conexión' : 'Despertar a Sofía'}
          </span>
          {!isActive && !isConnecting && (
            <div className="absolute inset-0 bg-gradient-to-r from-pink-500 to-purple-500 opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>
          )}
        </button>
      </div>

      <style>{`
        .perspective-2000 { perspective: 2000px; }
        
        @keyframes sofia-breath { 
          0%, 100% { transform: scale(1) translateY(0); } 
          50% { transform: scale(1.015) translateY(-3px); } 
        }

        @keyframes sofia-head-organic {
          0%, 100% { transform: rotateX(0deg) rotateY(0deg) scale(1.02); }
          20% { transform: rotateX(1.5deg) rotateY(2.5deg) scale(1.02); }
          40% { transform: rotateX(-1deg) rotateY(-1.5deg) scale(1.02); }
          60% { transform: rotateX(0.5deg) rotateY(2deg) scale(1.02); }
          80% { transform: rotateX(-0.5deg) rotateY(-1deg) scale(1.02); }
        }

        @keyframes sofia-blink { 
          0%, 88%, 92%, 96%, 100% { opacity: 0; transform: scaleY(0.1); } 
          90%, 94% { opacity: 0.9; transform: scaleY(1); }
        }

        @keyframes sofia-mouth-fluid { 
          0%, 100% { height: 2px; transform: translateX(-50%) scaleX(0.7); opacity: 0.2; } 
          25% { height: 12px; transform: translateX(-50%) scaleX(1.2); opacity: 0.5; } 
          50% { height: 18px; transform: translateX(-50%) scaleX(1.4); opacity: 0.7; } 
          75% { height: 14px; transform: translateX(-50%) scaleX(1.3); opacity: 0.4; } 
        }

        @keyframes sofia-cheeks {
          0%, 100% { transform: translateY(0) scale(1); opacity: 0.1; }
          50% { transform: translateY(-2px) scale(1.1); opacity: 0.3; }
        }

        @keyframes music-bar-1 { 0%, 100% { height: 30%; } 50% { height: 100%; } }
        @keyframes music-bar-2 { 0%, 100% { height: 100%; } 50% { height: 40%; } }
        @keyframes music-bar-3 { 0%, 100% { height: 50%; } 50% { height: 80%; } }
        
        .animate-sofia-breath { animation: sofia-breath 7s ease-in-out infinite; }
        .animate-sofia-head-organic { animation: sofia-head-organic 18s ease-in-out infinite; }
        .animate-sofia-blink { animation: sofia-blink 8s ease-in-out infinite; }
        .animate-sofia-mouth-fluid { animation: sofia-mouth-fluid 0.12s ease-in-out infinite; }
        .animate-music-bar-1 { animation: music-bar-1 0.7s ease-in-out infinite; }
        .animate-music-bar-2 { animation: music-bar-2 0.9s ease-in-out infinite; }
        .animate-music-bar-3 { animation: music-bar-3 0.6s ease-in-out infinite; }

        @media (max-width: 768px) {
          .perspective-2000 { perspective: 1500px; }
        }
      `}</style>
    </div>
  );
};

export default VoiceInterface;
