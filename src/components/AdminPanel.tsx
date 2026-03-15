import React, { useState, useEffect } from 'react';
import { useFirebase } from '../contexts/FirebaseContext';
import { Weapon, Attachment, subscribeToWeapons, subscribeToAttachments, saveWeapon, deleteWeapon, saveAttachment, deleteAttachment } from '../services/databaseService';
import { Shield, Plus, Trash2, Edit2, X, Save } from 'lucide-react';

export default function AdminPanel() {
  const { isAdmin } = useFirebase();
  const [weapons, setWeapons] = useState<Weapon[]>([]);
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  
  const [editingWeapon, setEditingWeapon] = useState<Partial<Weapon> | null>(null);
  const [editingAttachment, setEditingAttachment] = useState<Partial<Attachment> | null>(null);

  useEffect(() => {
    if (!isAdmin) return;
    
    const unsubWeapons = subscribeToWeapons(setWeapons);
    const unsubAttachments = subscribeToAttachments(setAttachments);
    
    return () => {
      unsubWeapons();
      unsubAttachments();
    };
  }, [isAdmin]);

  if (!isAdmin) {
    return null;
  }

  const handleSaveWeapon = async () => {
    if (!editingWeapon?.name || !editingWeapon?.category) return;
    
    try {
      const { id, ...data } = editingWeapon as Weapon;
      await saveWeapon({
        name: data.name || '',
        category: data.category || 'AR',
        damage: Number(data.damage) || 1,
        fireRate: Number(data.fireRate) || 1,
        range: Number(data.range) || 1,
        recoilVertical: Number(data.recoilVertical) || 1,
        recoilHorizontal: Number(data.recoilHorizontal) || 1
      }, id);
      setEditingWeapon(null);
    } catch (e) {
      console.error(e);
      alert('Erro ao salvar arma');
    }
  };

  const handleSaveAttachment = async () => {
    if (!editingAttachment?.name || !editingAttachment?.type) return;
    
    try {
      const { id, ...data } = editingAttachment as Attachment;
      await saveAttachment({
        name: data.name || '',
        type: data.type || 'Muzzle',
        recoilReduction: Number(data.recoilReduction) || 0,
        rangeIncrease: Number(data.rangeIncrease) || 0
      }, id);
      setEditingAttachment(null);
    } catch (e) {
      console.error(e);
      alert('Erro ao salvar anexo');
    }
  };

  return (
    <div className="bg-[#141e3c]/80 p-6 rounded-2xl border border-[#a855f7]/30 mt-6 w-full max-w-4xl mx-auto">
      <h2 className="text-[#a855f7] text-xl font-bold mb-6 flex items-center gap-2">
        <Shield className="w-6 h-6" /> Painel de Administração (Banco de Dados)
      </h2>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* Weapons Section */}
        <div>
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-[#6ee7ff] font-semibold text-lg">Armas</h3>
            <button 
              onClick={() => setEditingWeapon({})}
              className="bg-[#6ee7ff]/20 text-[#6ee7ff] p-2 rounded-lg hover:bg-[#6ee7ff]/30 transition"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
          
          {editingWeapon !== null && (
            <div className="bg-[#0a0f28] p-4 rounded-xl border border-[#6ee7ff]/30 mb-4 space-y-3">
              <input type="text" placeholder="Nome" value={editingWeapon.name || ''} onChange={e => setEditingWeapon({...editingWeapon, name: e.target.value})} className="w-full p-2 bg-[#141e3c] rounded text-white text-sm border border-[#6ee7ff]/20" />
              <input type="text" placeholder="Categoria (AR, SMG...)" value={editingWeapon.category || ''} onChange={e => setEditingWeapon({...editingWeapon, category: e.target.value})} className="w-full p-2 bg-[#141e3c] rounded text-white text-sm border border-[#6ee7ff]/20" />
              <div className="grid grid-cols-2 gap-2">
                <input type="number" placeholder="Dano" value={editingWeapon.damage || ''} onChange={e => setEditingWeapon({...editingWeapon, damage: Number(e.target.value)})} className="w-full p-2 bg-[#141e3c] rounded text-white text-sm border border-[#6ee7ff]/20" />
                <input type="number" placeholder="Taxa de Tiro" value={editingWeapon.fireRate || ''} onChange={e => setEditingWeapon({...editingWeapon, fireRate: Number(e.target.value)})} className="w-full p-2 bg-[#141e3c] rounded text-white text-sm border border-[#6ee7ff]/20" />
                <input type="number" placeholder="Alcance" value={editingWeapon.range || ''} onChange={e => setEditingWeapon({...editingWeapon, range: Number(e.target.value)})} className="w-full p-2 bg-[#141e3c] rounded text-white text-sm border border-[#6ee7ff]/20" />
                <input type="number" placeholder="Recuo V." value={editingWeapon.recoilVertical || ''} onChange={e => setEditingWeapon({...editingWeapon, recoilVertical: Number(e.target.value)})} className="w-full p-2 bg-[#141e3c] rounded text-white text-sm border border-[#6ee7ff]/20" />
                <input type="number" placeholder="Recuo H." value={editingWeapon.recoilHorizontal || ''} onChange={e => setEditingWeapon({...editingWeapon, recoilHorizontal: Number(e.target.value)})} className="w-full p-2 bg-[#141e3c] rounded text-white text-sm border border-[#6ee7ff]/20" />
              </div>
              <div className="flex justify-end gap-2 mt-3">
                <button onClick={() => setEditingWeapon(null)} className="p-2 text-gray-400 hover:text-white"><X className="w-4 h-4" /></button>
                <button onClick={handleSaveWeapon} className="p-2 text-[#6ee7ff] hover:text-white"><Save className="w-4 h-4" /></button>
              </div>
            </div>
          )}

          <div className="space-y-2 max-h-96 overflow-y-auto pr-2">
            {weapons.map(w => (
              <div key={w.id} className="bg-[#0a1432]/70 p-3 rounded-xl border border-[#6ee7ff]/20 flex justify-between items-center">
                <div>
                  <div className="text-[#e6f7ff] font-semibold text-sm">{w.name} <span className="text-xs text-gray-400">({w.category})</span></div>
                  <div className="text-xs text-[#90caf9]">Dano: {w.damage} | Recuo: {w.recoilVertical}v {w.recoilHorizontal}h</div>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => setEditingWeapon(w)} className="text-blue-400 hover:text-blue-300"><Edit2 className="w-4 h-4" /></button>
                  <button onClick={() => deleteWeapon(w.id)} className="text-red-400 hover:text-red-300"><Trash2 className="w-4 h-4" /></button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Attachments Section */}
        <div>
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-[#a855f7] font-semibold text-lg">Anexos</h3>
            <button 
              onClick={() => setEditingAttachment({})}
              className="bg-[#a855f7]/20 text-[#a855f7] p-2 rounded-lg hover:bg-[#a855f7]/30 transition"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
          
          {editingAttachment !== null && (
            <div className="bg-[#0a0f28] p-4 rounded-xl border border-[#a855f7]/30 mb-4 space-y-3">
              <input type="text" placeholder="Nome" value={editingAttachment.name || ''} onChange={e => setEditingAttachment({...editingAttachment, name: e.target.value})} className="w-full p-2 bg-[#141e3c] rounded text-white text-sm border border-[#a855f7]/20" />
              <input type="text" placeholder="Tipo (Muzzle, Grip...)" value={editingAttachment.type || ''} onChange={e => setEditingAttachment({...editingAttachment, type: e.target.value})} className="w-full p-2 bg-[#141e3c] rounded text-white text-sm border border-[#a855f7]/20" />
              <div className="grid grid-cols-2 gap-2">
                <input type="number" placeholder="Redução Recuo (%)" value={editingAttachment.recoilReduction || ''} onChange={e => setEditingAttachment({...editingAttachment, recoilReduction: Number(e.target.value)})} className="w-full p-2 bg-[#141e3c] rounded text-white text-sm border border-[#a855f7]/20" />
                <input type="number" placeholder="Aumento Alcance (%)" value={editingAttachment.rangeIncrease || ''} onChange={e => setEditingAttachment({...editingAttachment, rangeIncrease: Number(e.target.value)})} className="w-full p-2 bg-[#141e3c] rounded text-white text-sm border border-[#a855f7]/20" />
              </div>
              <div className="flex justify-end gap-2 mt-3">
                <button onClick={() => setEditingAttachment(null)} className="p-2 text-gray-400 hover:text-white"><X className="w-4 h-4" /></button>
                <button onClick={handleSaveAttachment} className="p-2 text-[#a855f7] hover:text-white"><Save className="w-4 h-4" /></button>
              </div>
            </div>
          )}

          <div className="space-y-2 max-h-96 overflow-y-auto pr-2">
            {attachments.map(a => (
              <div key={a.id} className="bg-[#0a1432]/70 p-3 rounded-xl border border-[#a855f7]/20 flex justify-between items-center">
                <div>
                  <div className="text-[#e6f7ff] font-semibold text-sm">{a.name} <span className="text-xs text-gray-400">({a.type})</span></div>
                  <div className="text-xs text-[#d8b4fe]">Recuo: -{a.recoilReduction}% | Alcance: +{a.rangeIncrease}%</div>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => setEditingAttachment(a)} className="text-blue-400 hover:text-blue-300"><Edit2 className="w-4 h-4" /></button>
                  <button onClick={() => deleteAttachment(a.id)} className="text-red-400 hover:text-red-300"><Trash2 className="w-4 h-4" /></button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
