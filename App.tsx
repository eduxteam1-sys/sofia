
import React from 'react';
import VoiceInterface from './components/VoiceInterface';

const App: React.FC = () => {
  return (
    <div className="min-h-[100dvh] w-full flex flex-col items-center justify-center p-4 md:p-6 relative overflow-hidden bg-slate-950">
      {/* Fondo con degradado animado oscuro mejorado */}
      <div className="absolute inset-0 z-0 animate-gradient-slow opacity-30">
        <div className="absolute top-[-20%] left-[-20%] w-[70%] h-[70%] bg-blue-900 rounded-full blur-[150px]"></div>
        <div className="absolute bottom-[-20%] right-[-20%] w-[70%] h-[70%] bg-purple-900 rounded-full blur-[150px]"></div>
        <div className="absolute top-[30%] right-[5%] w-[40%] h-[40%] bg-indigo-900 rounded-full blur-[120px]"></div>
      </div>
      
      <header className="mb-6 md:mb-10 text-center z-10 w-full">
        <h1 className="text-4xl md:text-6xl font-black tracking-tighter text-white uppercase drop-shadow-2xl">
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
        Interactive Holographic Interface v2.0
      </footer>

      <style>{`
        @keyframes gradient-slow {
          0% { transform: scale(1) translate(0, 0); }
          50% { transform: scale(1.15) translate(3%, 3%); }
          100% { transform: scale(1) translate(0, 0); }
        }
        .animate-gradient-slow {
          animation: gradient-slow 25s ease-in-out infinite;
        }
      `}</style>
    </div>
  );
};

export default App;
