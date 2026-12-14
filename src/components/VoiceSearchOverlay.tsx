import React, { useState } from 'react';
import { Mic, Search, Sparkles, X } from 'lucide-react';
import { AppMode } from '../data/stvCatalog';

interface VoiceSearchOverlayProps {
  open: boolean;
  onClose: () => void;
  onVoiceNavigate: (mode: AppMode, note: string) => void;
}

const VOICE_PRESETS: { label: string; mode: AppMode; note: string; grad: string }[] = [
  { label: 'Play Aaj Tak Live', mode: 'STV', note: 'Opening S.TV · Aaj Tak Live', grad: 'linear-gradient(90deg, #0284c7, #6366f1)' },
  { label: 'Open Ad-Free YouTube', mode: 'YTTV', note: 'Opening YT TV Ad-Free', grad: 'linear-gradient(90deg, #e11d48, #9333ea)' },
  { label: 'Launch IPTV Channels', mode: 'IPTV', note: 'Opening IPTV Live Pro', grad: 'linear-gradient(90deg, #4f46e5, #06b6d4)' },
  { label: 'Play 4K Cinema Movie', mode: 'CINEMA', note: 'Opening S.Cinema+ HD', grad: 'linear-gradient(90deg, #d97706, #e11d48)' },
  { label: 'Open Jio TV+ Live', mode: 'JIOTV', note: 'Opening Jio TV+ Crystal', grad: 'linear-gradient(90deg, #be123c, #7c3aed)' },
  { label: 'Play Live Radio Cosmos', mode: 'RADIO', note: 'Opening Radio & Music Cosmos', grad: 'linear-gradient(90deg, #059669, #0284c7)' },
  { label: 'Open Message+ Hub', mode: 'MESSAGE', note: 'Opening Message+ All-in-One Chat', grad: 'linear-gradient(90deg, #0284c7, #2563eb)' },
];

export const VoiceSearchOverlay: React.FC<VoiceSearchOverlayProps> = ({
  open,
  onClose,
  onVoiceNavigate,
}) => {
  const [query, setQuery] = useState('');
  const [listening, setListening] = useState(true);

  if (!open) return null;

  const handleSubmit = (text: string) => {
    const q = text.trim().toLowerCase();
    if (!q) return;
    if (q.includes('youtube') || q.includes('yt')) onVoiceNavigate('YTTV', text);
    else if (q.includes('jio')) onVoiceNavigate('JIOTV', text);
    else if (q.includes('iptv')) onVoiceNavigate('IPTV', text);
    else if (q.includes('cinema') || q.includes('movie')) onVoiceNavigate('CINEMA', text);
    else if (q.includes('radio') || q.includes('fm')) onVoiceNavigate('RADIO', text);
    else if (q.includes('music')) onVoiceNavigate('SMUSIC', text);
    else if (
      q.includes('message') ||
      q.includes('whatsapp') ||
      q.includes('telegram') ||
      q.includes('discord') ||
      q.includes('insta') ||
      q.includes('facebook') ||
      q.includes('chat') ||
      q.includes('mail')
    )
      onVoiceNavigate('MESSAGE', text);
    else if (q.includes('ott') || q.includes('netflix')) onVoiceNavigate('SOTT', text);
    else if (q.includes('video')) onVoiceNavigate('OFFVIDEO', text);
    else onVoiceNavigate('STV', text);
    setQuery('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-indigo-950/45 backdrop-blur-md flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="crystal-glass w-full max-w-md rounded-[30px] border border-white/55 p-6 text-white space-y-5 shadow-2xl"
        style={{
          background:
            'linear-gradient(145deg, rgba(14,116,144,0.84), rgba(79,70,229,0.84), rgba(162,28,175,0.82))',
        }}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-200" />
            <span className="text-sm font-black">S.TV+ 8D Voice Command</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="crystal-orb w-8 h-8 rounded-full flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-col items-center gap-3">
          <button
            type="button"
            onClick={() => setListening((l) => !l)}
            className={`crystal-poly-btn w-20 h-20 rounded-full flex items-center justify-center cursor-pointer ${
              listening ? 'animate-pulse' : ''
            }`}
            style={{
              background: 'linear-gradient(135deg, #06b6d4, #6366f1, #ec4899)',
            }}
          >
            <Mic className="w-9 h-9 text-white drop-shadow" />
          </button>
          <div className="text-xs font-bold text-cyan-100">
            {listening ? 'Listening… Say a channel, movie, or app' : 'Tap mic to speak'}
          </div>
        </div>

        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-white/80 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSubmit(query)}
              placeholder="Type or speak: YouTube, IPTV, Aaj Tak, Cinema…"
              className="w-full h-10 pl-10 pr-3 rounded-full bg-white/18 border border-white/45 text-xs font-bold text-white placeholder:text-white/75 focus:outline-none focus:border-cyan-200"
            />
          </div>
          <button
            type="button"
            onClick={() => handleSubmit(query)}
            className="crystal-poly-btn h-10 px-4 rounded-full text-xs font-black cursor-pointer"
            style={{ background: 'linear-gradient(90deg, #10b981, #06b6d4)' }}
          >
            Go
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {VOICE_PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => {
                onVoiceNavigate(p.mode, p.note);
                onClose();
              }}
              className="crystal-poly-btn rounded-2xl px-3 py-2.5 text-[11px] font-extrabold text-left cursor-pointer"
              style={{ background: p.grad }}
            >
              “{p.label}”
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
