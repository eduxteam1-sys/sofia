
import React from 'react';
import VoiceInterface from './components/VoiceInterface';

const App: React.FC = () => {
  return (
    <div className="min-h-[100dvh] w-full flex flex-col items-center justify-center p-4 md:p-6 relative overflow-hidden bg-[#02040a]">
      {/* Fondo Lava Lamp CSS Puro - Velocidad Incrementada */}
      <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none opacity-60">
        <div className="lava-blob blob-1"></div>
        <div className="lava-blob blob-2"></div>
        <div className="lava-blob blob-3"></div>
        <div className="lava-blob blob-4"></div>
      </div>
      
      <header className="mb-6 md:mb-10 text-center z-10 w-full">
        <h1 className="text-4xl md:text-6xl font-black tracking-tighter text-white uppercase drop-shadow-[0_0_15px_rgba(236,72,153,0.3)]">
          Sofía <span className="text-pink-500">AI</span>
        </h1>
        <div className="flex items-center justify-center gap-3 mt-2">
            <span className="h-[2px] w-8 md:w-16 bg-gradient-to-r from-transparent to-pink-500"></span>
            <p className="text-slate-400 text-[9px] md:text-xs font-bold uppercase tracking-[0.4em] whitespace-nowrap">Deep Voice Experience</p>
            <span className="h-[2px] w-8 md:w-16 bg-gradient-to-l from-transparent to-pink-500"></span>
        </div>
      </header>
      
      <main className="w-full max-w-md md:max-w-lg z-10 flex items-center justify-center">
        <VoiceInterface />
      </main>

      <footer className="mt-8 md:mt-12 z-10 opacity-30 text-slate-500 text-[10px] font-bold uppercase tracking-[0.2em]">
        Holographic Interface v3.0
      </footer>

      <style>{`
        .lava-blob {
          position: absolute;
          filter: blur(80px);
          mix-blend-mode: screen;
          will-change: transform, border-radius;
        }

        .blob-1 {
          width: 500px;
          height: 500px;
          background: radial-gradient(circle, rgba(30, 58, 138, 0.8) 0%, transparent 70%);
          top: -10%;
          left: -10%;
          animation: move-1 12s infinite alternate ease-in-out, morph 8s infinite alternate ease-in-out;
        }

        .blob-2 {
          width: 600px;
          height: 600px;
          background: radial-gradient(circle, rgba(88, 28, 135, 0.6) 0%, transparent 70%);
          bottom: -15%;
          right: -10%;
          animation: move-2 15s infinite alternate ease-in-out, morph 10s infinite alternate ease-in-out;
        }

        .blob-3 {
          width: 400px;
          height: 400px;
          background: radial-gradient(circle, rgba(131, 24, 67, 0.5) 0%, transparent 70%);
          top: 30%;
          right: 5%;
          animation: move-3 10s infinite alternate ease-in-out, morph 7s infinite alternate ease-in-out;
        }

        .blob-4 {
          width: 350px;
          height: 350px;
          background: radial-gradient(circle, rgba(49, 46, 129, 0.7) 0%, transparent 70%);
          bottom: 20%;
          left: 10%;
          animation: move-1 14s infinite reverse ease-in-out, morph 9s infinite alternate-reverse ease-in-out;
        }

        @keyframes move-1 {
          0% { transform: translate(0, 0) scale(1) rotate(0deg); }
          100% { transform: translate(30vw, 20vh) scale(1.2) rotate(90deg); }
        }

        @keyframes move-2 {
          0% { transform: translate(0, 0) scale(1.1) rotate(0deg); }
          100% { transform: translate(-25vw, -30vh) scale(1) rotate(-45deg); }
        }

        @keyframes move-3 {
          0% { transform: translate(0, 0) scale(1) rotate(0deg); }
          100% { transform: translate(-15vw, 15vh) scale(1.3) rotate(120deg); }
        }

        @keyframes morph {
          0% { border-radius: 40% 60% 60% 40% / 40% 40% 60% 60%; }
          33% { border-radius: 70% 30% 50% 50% / 30% 30% 70% 70%; }
          66% { border-radius: 30% 70% 70% 30% / 50% 60% 40% 40%; }
          100% { border-radius: 40% 60% 60% 40% / 40% 40% 60% 60%; }
        }

        @media (max-width: 768px) {
          .lava-blob {
            filter: blur(60px);
            width: 300px;
            height: 300px;
          }
        }
      `}</style>
    </div>
  );
};

export default App;
