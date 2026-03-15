import React, { useState, useRef, useEffect } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { 
  Globe, Crosshair, Smartphone, PersonStanding, Target, 
  Calculator, Star, UploadCloud, Lightbulb, AlertCircle, Check, Info, LogIn, LogOut, ShieldAlert
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { calculateSensitivity, ConfigInputs, SensitivityResults } from './utils/calculator';
import { FirebaseProvider, useFirebase } from './contexts/FirebaseContext';
import { signInWithGoogle, logout } from './firebase';
import AdminPanel from './components/AdminPanel';
import { Weapon, Attachment, subscribeToWeapons, subscribeToAttachments } from './services/databaseService';

function CalculatorApp() {
  const { user, isAdmin, isAuthReady } = useFirebase();
  
  const [dpi, setDpi] = useState<number | ''>('');
  const [pullMode, setPullMode] = useState<string>('');
  const [pullSpeed, setPullSpeed] = useState<string>('');
  const [stickMode, setStickMode] = useState<string>('');
  const [stickTime, setStickTime] = useState<number>(300);
  const [fireTime, setFireTime] = useState<number>(200);
  const [closeRange, setCloseRange] = useState<string>('');
  const [longRange, setLongRange] = useState<string>('');
  const [headshotRatio, setHeadshotRatio] = useState<number>(50);

  // Database data
  const [weapons, setWeapons] = useState<Weapon[]>([]);
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  
  // Selected weapon/attachments
  const [selectedWeaponId, setSelectedWeaponId] = useState<string>('');
  const [selectedAttachmentIds, setSelectedAttachmentIds] = useState<string[]>([]);

  const [results, setResults] = useState<SensitivityResults | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const unsubWeapons = subscribeToWeapons(setWeapons);
    const unsubAttachments = subscribeToAttachments(setAttachments);
    return () => {
      unsubWeapons();
      unsubAttachments();
    };
  }, []);

  const handleAttachmentToggle = (id: string) => {
    setSelectedAttachmentIds(prev => 
      prev.includes(id) ? prev.filter(aId => aId !== id) : [...prev, id]
    );
  };

  const handleCalculate = () => {
    if (!dpi || !pullMode || !pullSpeed || !stickMode || !closeRange || !longRange) {
      alert('Por favor, preencha todos os campos obrigatórios.');
      return;
    }

    // Apply weapon and attachment modifiers if selected
    let weaponModifier = 1;
    if (selectedWeaponId) {
      const weapon = weapons.find(w => w.id === selectedWeaponId);
      if (weapon) {
        // Higher recoil means we need slightly lower sensitivity to control it better
        // This is a simplified heuristic
        const avgRecoil = (weapon.recoilVertical + weapon.recoilHorizontal) / 2;
        weaponModifier = 1 - (avgRecoil * 0.05); // 5% reduction per unit of recoil
      }
    }

    let attachmentModifier = 1;
    if (selectedAttachmentIds.length > 0) {
      const selectedAttachments = attachments.filter(a => selectedAttachmentIds.includes(a.id));
      const totalRecoilReduction = selectedAttachments.reduce((sum, a) => sum + a.recoilReduction, 0);
      // Recoil reduction allows for slightly higher sensitivity
      attachmentModifier = 1 + (totalRecoilReduction * 0.005);
    }

    const config: ConfigInputs = {
      dpi: Number(dpi),
      pullMode: pullMode as any,
      pullSpeed: pullSpeed as any,
      stickMode: stickMode as any,
      stickTime,
      fireTime,
      closeRange: closeRange as any,
      longRange: longRange as any,
      headshotRatio
    };

    const baseResults = calculateSensitivity(config);
    
    // Apply modifiers
    const finalModifier = weaponModifier * attachmentModifier;
    const newResults: SensitivityResults = {
      general: Math.round(baseResults.general * finalModifier),
      redDot: Math.round(baseResults.redDot * finalModifier),
      scope2x: Math.round(baseResults.scope2x * finalModifier),
      scope4x: Math.round(baseResults.scope4x * finalModifier),
      awm: Math.round(baseResults.awm * finalModifier),
      freeLook: Math.round(baseResults.freeLook * finalModifier)
    };

    setResults(newResults);

    setTimeout(() => {
      resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 100);
  };

  const handleSave = () => {
    if (!results) {
      alert('Calcule primeiro a sensibilidade antes de salvar!');
      return;
    }

    setIsSaving(true);

    const saveData = {
      config: {
        dpi: Number(dpi),
        pullMode,
        pullSpeed,
        stickMode,
        stickTime,
        fireTime,
        closeRange,
        longRange,
        headshotRatio,
        selectedWeaponId,
        selectedAttachmentIds
      },
      results,
      metadata: {
        app: "HEADSHOT CELESTIAL",
        version: "3.0",
        date: new Date().toISOString(),
        precision: "ultra",
        algorithm: "cosmic_headshot_v3"
      }
    };

    const jsonData = JSON.stringify(saveData, null, 2);
    const dateStr = new Date().toISOString().slice(0,10).replace(/-/g,'');
    const timeStr = new Date().toISOString().slice(11,19).replace(/:/g,'');
    const fileName = `headshot_celestial_${dateStr}_${timeStr}.wg`;

    const blob = new Blob([jsonData], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    setTimeout(() => setIsSaving(false), 2000);
  };

  const handleLoad = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file || !file.name.endsWith('.wg')) {
      alert('Arquivo .wg inválido!');
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = JSON.parse(e.target?.result as string);
        const config = data.config;
        
        setDpi(config.dpi);
        setPullMode(config.pullMode);
        setPullSpeed(config.pullSpeed);
        setStickMode(config.stickMode);
        setStickTime(config.stickTime);
        setFireTime(config.fireTime);
        setCloseRange(config.closeRange);
        setLongRange(config.longRange);
        setHeadshotRatio(config.headshotRatio);
        setSelectedWeaponId(config.selectedWeaponId || '');
        setSelectedAttachmentIds(config.selectedAttachmentIds || []);

        if (data.results) {
          setResults(data.results);
        }

        setIsLoading(true);
        setTimeout(() => setIsLoading(false), 2000);
        
        if (fileInputRef.current) {
          fileInputRef.current.value = '';
        }
      } catch (error: any) {
        alert('Erro ao carregar arquivo: ' + error.message);
      }
    };
    reader.readAsText(file);
  };

  if (!isAuthReady) {
    return <div className="min-h-screen flex justify-center items-center text-white">Carregando...</div>;
  }

  return (
    <div className="min-h-screen flex flex-col items-center p-5 relative z-10">
      {/* Header / Auth */}
      <div className="w-full max-w-4xl flex justify-end mb-4">
        {user ? (
          <div className="flex items-center gap-4 bg-[#141e3c]/80 px-4 py-2 rounded-full border border-[#6ee7ff]/30">
            <span className="text-sm text-[#e6f7ff]">{user.email}</span>
            {isAdmin && <span className="text-xs bg-[#a855f7] px-2 py-1 rounded text-white font-bold">Admin</span>}
            <button onClick={logout} className="text-red-400 hover:text-red-300 flex items-center gap-1 text-sm">
              <LogOut className="w-4 h-4" /> Sair
            </button>
          </div>
        ) : (
          <button onClick={signInWithGoogle} className="flex items-center gap-2 bg-white text-gray-900 px-4 py-2 rounded-full font-semibold hover:bg-gray-100 transition">
            <LogIn className="w-4 h-4" /> Entrar com Google
          </button>
        )}
      </div>

      {isAdmin && <AdminPanel />}

      <div className="bg-[#0a0f28]/85 backdrop-blur-md p-8 rounded-2xl shadow-[0_15px_35px_rgba(0,20,100,0.4),inset_0_1px_0_rgba(255,255,255,0.1)] max-w-md w-full border border-[#6ee7ff]/30 relative overflow-hidden mt-6">
        
        {/* Glow behind container */}
        <div className="absolute -top-1/2 -left-1/2 w-[200%] h-[200%] bg-[radial-gradient(circle,rgba(110,231,255,0.05)_0%,transparent_70%)] -z-10 pointer-events-none" />

        <Globe className="absolute right-5 top-5 text-[#6ee7ff]/30 w-8 h-8 animate-float" />
        
        <h1 className="text-center text-[#6ee7ff] mb-4 text-2xl tracking-wide font-bold flex items-center justify-center gap-2 drop-shadow-[0_0_10px_rgba(110,231,255,0.5)] bg-gradient-to-r from-[#6ee7ff] to-[#a855f7] bg-clip-text text-transparent">
          <Crosshair className="w-6 h-6 text-[#6ee7ff]" /> HEADSHOT CELESTIAL
        </h1>
        <div className="text-center text-[#b3e5fc] mb-6 text-sm opacity-90 font-light">
          Sensibilidade cósmica para puxadas precisas e headshots estelares
        </div>

        {/* Arma e Anexos (Database Integration) */}
        <div className="mb-6 pb-5 border-b border-[#6ee7ff]/20">
          <div className="text-[#a855f7] mb-4 text-base flex items-center font-semibold drop-shadow-[0_0_5px_rgba(168,85,247,0.3)]">
            <ShieldAlert className="w-5 h-5 mr-3 text-[#6ee7ff]" /> Equipamento (Database)
          </div>
          
          <label className="block mb-2 font-semibold text-[#90caf9] text-sm">
            Arma Principal <span className="inline-block px-2 py-0.5 bg-[#6ee7ff]/15 rounded-md text-[11px] text-[#6ee7ff] ml-2 font-semibold tracking-wide border border-[#6ee7ff]/30">RECUO</span>
          </label>
          <select 
            value={selectedWeaponId}
            onChange={(e) => setSelectedWeaponId(e.target.value)}
            className="w-full p-3.5 mb-5 border-[1.5px] border-[#6ee7ff]/30 rounded-xl bg-[#141e3c]/70 text-[#e6f7ff] text-sm focus:border-[#6ee7ff] focus:outline-none focus:ring-2 focus:ring-[#6ee7ff]/20 transition-all appearance-none"
          >
            <option value="" className="bg-[#0a0a2a]">Geral (Sem arma específica)</option>
            {weapons.map(w => (
              <option key={w.id} value={w.id} className="bg-[#0a0a2a]">{w.name} ({w.category})</option>
            ))}
          </select>

          {attachments.length > 0 && (
            <>
              <label className="block mb-2 font-semibold text-[#90caf9] text-sm">
                Anexos Equipados
              </label>
              <div className="flex flex-wrap gap-2 mb-2">
                {attachments.map(a => (
                  <button
                    key={a.id}
                    onClick={() => handleAttachmentToggle(a.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                      selectedAttachmentIds.includes(a.id) 
                        ? 'bg-[#a855f7]/30 border-[#a855f7] text-white' 
                        : 'bg-[#141e3c] border-[#6ee7ff]/20 text-gray-400 hover:border-[#6ee7ff]/50'
                    }`}
                  >
                    {a.name}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Configuração do Dispositivo */}
        <div className="mb-6 pb-5 border-b border-[#6ee7ff]/20">
          <div className="text-[#a855f7] mb-4 text-base flex items-center font-semibold drop-shadow-[0_0_5px_rgba(168,85,247,0.3)]">
            <Smartphone className="w-5 h-5 mr-3 text-[#6ee7ff]" /> Configuração do Dispositivo
          </div>
          <label className="block mb-2 font-semibold text-[#90caf9] text-sm">
            DPI do Celular <span className="inline-block px-2 py-0.5 bg-[#6ee7ff]/15 rounded-md text-[11px] text-[#6ee7ff] ml-2 font-semibold tracking-wide border border-[#6ee7ff]/30">CRÍTICO</span>
          </label>
          <input 
            type="number" 
            value={dpi}
            onChange={(e) => setDpi(e.target.value ? Number(e.target.value) : '')}
            min="100" max="2000" 
            placeholder="Ex: 320, 480, 640" 
            className="w-full p-3.5 mb-5 border-[1.5px] border-[#6ee7ff]/30 rounded-xl bg-[#141e3c]/70 text-[#e6f7ff] text-sm focus:border-[#6ee7ff] focus:outline-none focus:ring-2 focus:ring-[#6ee7ff]/20 transition-all"
          />
        </div>

        {/* Estilo de Puxada */}
        <div className="mb-6 pb-5 border-b border-[#6ee7ff]/20">
          <div className="text-[#a855f7] mb-4 text-base flex items-center font-semibold drop-shadow-[0_0_5px_rgba(168,85,247,0.3)]">
            <PersonStanding className="w-5 h-5 mr-3 text-[#6ee7ff]" /> Estilo de Puxada
          </div>
          
          <label className="block mb-2 font-semibold text-[#90caf9] text-sm">
            Modo da Puxada <span className="inline-block px-2 py-0.5 bg-[#6ee7ff]/15 rounded-md text-[11px] text-[#6ee7ff] ml-2 font-semibold tracking-wide border border-[#6ee7ff]/30">AGILIDADE</span>
          </label>
          <select 
            value={pullMode}
            onChange={(e) => setPullMode(e.target.value)}
            className="w-full p-3.5 mb-5 border-[1.5px] border-[#6ee7ff]/30 rounded-xl bg-[#141e3c]/70 text-[#e6f7ff] text-sm focus:border-[#6ee7ff] focus:outline-none focus:ring-2 focus:ring-[#6ee7ff]/20 transition-all appearance-none"
          >
            <option value="" className="bg-[#0a0a2a]">Selecione seu estilo</option>
            <option value="aggressive" className="bg-[#0a0a2a]">🚀 Agressivo (Movimento rápido)</option>
            <option value="balanced" className="bg-[#0a0a2a]">🪐 Balanceado (Controle médio)</option>
            <option value="precise" className="bg-[#0a0a2a]">🌠 Preciso (Movimento lento)</option>
          </select>
          
          <label className="block mb-2 font-semibold text-[#90caf9] text-sm">
            Velocidade da Puxada <span className="inline-block px-2 py-0.5 bg-[#6ee7ff]/15 rounded-md text-[11px] text-[#6ee7ff] ml-2 font-semibold tracking-wide border border-[#6ee7ff]/30">VELOCIDADE</span>
          </label>
          <select 
            value={pullSpeed}
            onChange={(e) => setPullSpeed(e.target.value)}
            className="w-full p-3.5 mb-5 border-[1.5px] border-[#6ee7ff]/30 rounded-xl bg-[#141e3c]/70 text-[#e6f7ff] text-sm focus:border-[#6ee7ff] focus:outline-none focus:ring-2 focus:ring-[#6ee7ff]/20 transition-all appearance-none"
          >
            <option value="" className="bg-[#0a0a2a]">Selecione a velocidade</option>
            <option value="very_fast" className="bg-[#0a0a2a]">⚡⚡ Muito Rápida</option>
            <option value="fast" className="bg-[#0a0a2a]">⚡ Rápida</option>
            <option value="medium" className="bg-[#0a0a2a]">☄️ Média</option>
            <option value="slow" className="bg-[#0a0a2a]">🛸 Lenta</option>
          </select>
        </div>

        {/* Grudar e Timing */}
        <div className="mb-6 pb-5 border-b border-[#6ee7ff]/20">
          <div className="text-[#a855f7] mb-4 text-base flex items-center font-semibold drop-shadow-[0_0_5px_rgba(168,85,247,0.3)]">
            <Target className="w-5 h-5 mr-3 text-[#6ee7ff]" /> Grudar e Timing
          </div>
          
          <label className="block mb-2 font-semibold text-[#90caf9] text-sm">
            Modo de Grudar no Corpo <span className="inline-block px-2 py-0.5 bg-[#6ee7ff]/15 rounded-md text-[11px] text-[#6ee7ff] ml-2 font-semibold tracking-wide border border-[#6ee7ff]/30">PRECISÃO</span>
          </label>
          <select 
            value={stickMode}
            onChange={(e) => setStickMode(e.target.value)}
            className="w-full p-3.5 mb-5 border-[1.5px] border-[#6ee7ff]/30 rounded-xl bg-[#141e3c]/70 text-[#e6f7ff] text-sm focus:border-[#6ee7ff] focus:outline-none focus:ring-2 focus:ring-[#6ee7ff]/20 transition-all appearance-none"
          >
            <option value="" className="bg-[#0a0a2a]">Como você gruda?</option>
            <option value="strong" className="bg-[#0a0a2a]">🪐 Forte (Gruda muito no corpo)</option>
            <option value="medium" className="bg-[#0a0a2a]">🌍 Médio (Gruda moderado)</option>
            <option value="weak" className="bg-[#0a0a2a]">☄️ Fraco (Gruda pouco no corpo)</option>
          </select>
          
          <label className="block mb-2 font-semibold text-[#90caf9] text-sm">
            Tempo de Grudar (ms) <span className="inline-block px-2 py-0.5 bg-[#6ee7ff]/15 rounded-md text-[11px] text-[#6ee7ff] ml-2 font-semibold tracking-wide border border-[#6ee7ff]/30">MS</span>
          </label>
          <div className="text-[13px] text-[#b3e5fc] mb-2 flex justify-between items-center">
            Valor atual: <span className="text-[#6ee7ff] font-bold ml-1">{stickTime}ms</span>
          </div>
          <div className="mb-6 relative">
            <input 
              type="range" 
              min="50" max="800" step="10" 
              value={stickTime}
              onChange={(e) => setStickTime(Number(e.target.value))}
            />
          </div>
          
          <label className="block mb-2 font-semibold text-[#90caf9] text-sm">
            Tempo de Disparo (ms) <span className="inline-block px-2 py-0.5 bg-[#6ee7ff]/15 rounded-md text-[11px] text-[#6ee7ff] ml-2 font-semibold tracking-wide border border-[#6ee7ff]/30">TIRO</span>
          </label>
          <div className="text-[13px] text-[#b3e5fc] mb-2 flex justify-between items-center">
            Valor atual: <span className="text-[#6ee7ff] font-bold ml-1">{fireTime}ms</span>
          </div>
          <div className="mb-6 relative">
            <input 
              type="range" 
              min="50" max="500" step="10" 
              value={fireTime}
              onChange={(e) => setFireTime(Number(e.target.value))}
            />
          </div>
        </div>

        {/* Distância dos Inimigos */}
        <div className="mb-6 pb-5 border-b border-[#6ee7ff]/20">
          <div className="text-[#a855f7] mb-4 text-base flex items-center font-semibold drop-shadow-[0_0_5px_rgba(168,85,247,0.3)]">
            <Crosshair className="w-5 h-5 mr-3 text-[#6ee7ff]" /> Distância dos Inimigos
          </div>
          
          <label className="block mb-2 font-semibold text-[#90caf9] text-sm">
            Inimigos Perto (0-30m) <span className="inline-block px-2 py-0.5 bg-[#6ee7ff]/15 rounded-md text-[11px] text-[#6ee7ff] ml-2 font-semibold tracking-wide border border-[#6ee7ff]/30">CURTA</span>
          </label>
          <select 
            value={closeRange}
            onChange={(e) => setCloseRange(e.target.value)}
            className="w-full p-3.5 mb-5 border-[1.5px] border-[#6ee7ff]/30 rounded-xl bg-[#141e3c]/70 text-[#e6f7ff] text-sm focus:border-[#6ee7ff] focus:outline-none focus:ring-2 focus:ring-[#6ee7ff]/20 transition-all appearance-none"
          >
            <option value="" className="bg-[#0a0a2a]">Frequência de combates perto</option>
            <option value="high" className="bg-[#0a0a2a]">🎯 Muito frequente</option>
            <option value="medium" className="bg-[#0a0a2a]">🎯 Moderado</option>
            <option value="low" className="bg-[#0a0a2a]">🎯 Pouco frequente</option>
          </select>
          
          <label className="block mb-2 font-semibold text-[#90caf9] text-sm">
            Inimigos Longe (50m+) <span className="inline-block px-2 py-0.5 bg-[#6ee7ff]/15 rounded-md text-[11px] text-[#6ee7ff] ml-2 font-semibold tracking-wide border border-[#6ee7ff]/30">LONGA</span>
          </label>
          <select 
            value={longRange}
            onChange={(e) => setLongRange(e.target.value)}
            className="w-full p-3.5 mb-5 border-[1.5px] border-[#6ee7ff]/30 rounded-xl bg-[#141e3c]/70 text-[#e6f7ff] text-sm focus:border-[#6ee7ff] focus:outline-none focus:ring-2 focus:ring-[#6ee7ff]/20 transition-all appearance-none"
          >
            <option value="" className="bg-[#0a0a2a]">Frequência de combates longe</option>
            <option value="high" className="bg-[#0a0a2a]">🎯 Muito frequente</option>
            <option value="medium" className="bg-[#0a0a2a]">🎯 Moderado</option>
            <option value="low" className="bg-[#0a0a2a]">🎯 Pouco frequente</option>
          </select>
          
          <label className="block mb-2 font-semibold text-[#90caf9] text-sm">
            Percentual de Headshots <span className="inline-block px-2 py-0.5 bg-[#6ee7ff]/15 rounded-md text-[11px] text-[#6ee7ff] ml-2 font-semibold tracking-wide border border-[#6ee7ff]/30">% HS</span>
          </label>
          <div className="text-[13px] text-[#b3e5fc] mb-2 flex justify-between items-center">
            Valor atual: <span className="text-[#6ee7ff] font-bold ml-1">{headshotRatio}%</span>
          </div>
          <div className="mb-6 relative">
            <input 
              type="range" 
              min="10" max="90" step="5" 
              value={headshotRatio}
              onChange={(e) => setHeadshotRatio(Number(e.target.value))}
            />
          </div>
        </div>

        <button 
          onClick={handleCalculate}
          className="w-full p-4 bg-gradient-to-br from-[#6ee7ff] to-[#a855f7] text-[#0a0a2a] border-none rounded-xl cursor-pointer text-[17px] font-bold my-4 transition-all relative overflow-hidden tracking-wide hover:-translate-y-1 hover:shadow-[0_10px_25px_rgba(110,231,255,0.4),0_5px_15px_rgba(168,85,247,0.4)] active:-translate-y-px active:shadow-[0_5px_15px_rgba(110,231,255,0.3),0_3px_10px_rgba(168,85,247,0.3)] flex items-center justify-center gap-2"
        >
          <Calculator className="w-5 h-5 drop-shadow-[0_2px_3px_rgba(0,0,0,0.3)]" /> CALCULAR SENSIBILIDADE CÓSMICA
        </button>

        <div className="flex flex-col sm:flex-row gap-3 my-5">
          <button 
            onClick={handleSave}
            className="flex-1 p-4 text-[15px] font-bold border-none rounded-xl cursor-pointer transition-all relative overflow-hidden tracking-wide bg-gradient-to-br from-[#a855f7]/90 to-[#6ee7ff]/90 text-white shadow-[0_4px_15px_rgba(168,85,247,0.3)] hover:-translate-y-1 hover:shadow-[0_10px_25px_rgba(168,85,247,0.5),0_5px_15px_rgba(110,231,255,0.5)] hover:from-[#a855f7] hover:to-[#6ee7ff] animate-pulse-glow flex items-center justify-center gap-2"
          >
            {isSaving ? (
              <><Check className="w-5 h-5 text-[#d8b4fe]" /> SALVO!</>
            ) : (
              <><Star className="w-5 h-5 text-[#d8b4fe] drop-shadow-[0_0_8px_rgba(216,180,254,0.7)]" /> SALVAR CONFIGURAÇÃO</>
            )}
          </button>
          <button 
            onClick={() => fileInputRef.current?.click()}
            className="flex-1 p-4 text-[15px] font-bold border-none rounded-xl cursor-pointer transition-all relative overflow-hidden tracking-wide bg-gradient-to-br from-[#3b82f6]/90 to-[#8b5cf6]/90 text-white shadow-[0_4px_15px_rgba(59,130,246,0.3)] hover:-translate-y-1 hover:shadow-[0_10px_25px_rgba(59,130,246,0.5),0_5px_15px_rgba(139,92,246,0.5)] hover:from-[#3b82f6] hover:to-[#8b5cf6] animate-pulse-glow-blue flex items-center justify-center gap-2"
          >
            {isLoading ? (
              <><Check className="w-5 h-5 text-[#93c5fd]" /> CARREGADO!</>
            ) : (
              <><UploadCloud className="w-5 h-5 text-[#93c5fd] drop-shadow-[0_0_8px_rgba(147,197,253,0.7)]" /> CARREGAR CONFIGURAÇÃO</>
            )}
          </button>
        </div>

        <div className="text-[11px] text-[#90caf9] text-center mt-2 opacity-80 italic flex items-center justify-center gap-1">
          <Info className="w-3 h-3" /> Arquivos .wg contêm suas configurações celestiais para uso futuro
        </div>

        <input 
          type="file" 
          ref={fileInputRef} 
          className="hidden" 
          accept=".wg" 
          onChange={handleLoad} 
        />

        <AnimatePresence>
          {results && (
            <motion.div 
              ref={resultsRef}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="bg-[#141e3c]/80 p-6 rounded-2xl border border-[#6ee7ff]/30 mt-6"
            >
              <h2 className="mt-0 text-[#6ee7ff] text-center mb-6 text-xl drop-shadow-[0_0_8px_rgba(110,231,255,0.3)] flex items-center justify-center gap-2 font-bold">
                <Target className="w-5 h-5" /> SENSIBILIDADES CELESTIAIS
              </h2>
              
              <div className="grid grid-cols-2 gap-3.5">
                {[
                  { name: 'GERAL', value: results.general, desc: 'Para visão geral' },
                  { name: 'RED DOT', value: results.redDot, desc: 'Combates médios' },
                  { name: '2x SCOPE', value: results.scope2x, desc: 'Precisão média' },
                  { name: '4x SCOPE', value: results.scope4x, desc: 'Longa distância' },
                  { name: 'AWM SCOPE', value: results.awm, desc: 'Sniper preciso' },
                  { name: 'FREE LOOK', value: results.freeLook, desc: 'Visão livre' },
                ].map((item) => (
                  <motion.div 
                    key={item.name}
                    whileHover={{ y: -3, borderColor: '#6ee7ff', boxShadow: '0 5px 15px rgba(110,231,255,0.2)' }}
                    className="bg-[#0a1432]/70 p-4 rounded-xl border border-[#6ee7ff]/20 transition-all relative overflow-hidden"
                  >
                    <div className="text-[13px] text-[#90caf9] mb-2 font-semibold tracking-wide">{item.name}</div>
                    <div className="text-[22px] font-bold text-[#6ee7ff] text-center drop-shadow-[0_0_8px_rgba(110,231,255,0.4)] my-2">
                      {item.value}
                    </div>
                    <div className="text-[11px] text-[#b3e5fc] mt-1 text-center opacity-80">{item.desc}</div>
                  </motion.div>
                ))}
              </div>

              <div className="text-[13px] text-[#a855f7] mt-5 p-4 bg-[#a855f7]/10 rounded-xl border-l-4 border-[#a855f7] leading-relaxed">
                <Lightbulb className="w-4 h-4 inline-block mr-1 -mt-1" /> 
                <strong>DICA CÓSMICA:</strong> A sensibilidade foi otimizada para <span className="text-[#6ee7ff] font-bold">{headshotRatio}%</span> de headshots. Ajustes finais de ±3-5 pontos no jogo podem melhorar o conforto.
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="text-xs text-[#90caf9] mt-5 text-center leading-relaxed opacity-90 px-2.5">
          <AlertCircle className="w-4 h-4 inline-block mr-1 -mt-0.5" /> 
          Essas sensibilidades são calculadas com base em física de movimento e algoritmos precisos. 
          Grudar forte requer menos sensibilidade, grudar fraco requer mais sensibilidade. 
          Experimente por 2-3 partidas antes de ajustar.
        </div>

      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <FirebaseProvider>
        <CalculatorApp />
      </FirebaseProvider>
    </ErrorBoundary>
  );
}
