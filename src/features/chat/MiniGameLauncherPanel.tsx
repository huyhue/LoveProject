import { useState } from 'react';
import { Brain, Coins, Dices, Loader2, Sparkles, Swords, X } from 'lucide-react';
import { useAuthGate } from '../../context/AuthGateContext';
import { useLoveApp } from '../../context/LoveAppContext';
import {
  MiniGameKind,
  rollDice,
  RPS_OPTIONS,
  RpsChoice,
  tossCoin,
} from '../../services/chatGameService';
import { COUPLE_QUIZ_TOPICS, CoupleQuizTopic } from '../../services/coupleQuizService';

export interface MiniGameLauncherPanelProps {
  readonly onClose: () => void;
}

const QUICK_STAKES = [
  'Thua bao trà sữa 🧋',
  'Thua rửa chén hôm nay 🧽',
  'Thua ôm 10 giây 🤗',
] as const;

export function MiniGameLauncherPanel({ onClose }: MiniGameLauncherPanelProps) {
  const { activePersona } = useAuthGate();
  const { isGeneratingQuiz, launchCoupleQuizCard, sendChatCard } = useLoveApp();

  const [game, setGame] = useState<MiniGameKind>('rps');
  const [rpsPick, setRpsPick] = useState<RpsChoice>('scissors');
  const [quizTopic, setQuizTopic] = useState<CoupleQuizTopic>('random');
  const [stake, setStake] = useState('');
  const [sending, setSending] = useState(false);

  const handleLaunch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sending || isGeneratingQuiz) return;
    setSending(true);
    try {
      const cleanStake = stake.trim() || undefined;
      let sent = false;
      if (game === 'quiz') {
        sent = await launchCoupleQuizCard({ topic: quizTopic, stake: cleanStake });
      } else if (game === 'rps') {
        sent = await sendChatCard({
          kind: 'minigame',
          title: 'Thách đấu Oẳn tù tì',
          subtitle: cleanStake ? `Kèo: ${cleanStake}` : 'Chọn Kéo / Búa / Bao để phân thắng thua!',
          minigame: {
            game: 'rps',
            stake: cleanStake,
            choices: { [activePersona]: rpsPick },
          },
        });
      } else if (game === 'coin') {
        const coinResult = tossCoin();
        sent = await sendChatCard({
          kind: 'minigame',
          title: `Tung đồng xu: ${coinResult === 'heads' ? 'Mặt Ngửa' : 'Mặt Sấp'}`,
          subtitle: cleanStake ? `Kèo: ${cleanStake}` : 'Tung đồng xu phân định cùng nhau',
          minigame: {
            game: 'coin',
            coinResult,
            playedBy: activePersona,
            stake: cleanStake,
          },
        });
      } else {
        const diceRoll = rollDice();
        sent = await sendChatCard({
          kind: 'minigame',
          title: `Đổ xúc xắc: ${diceRoll} nút`,
          subtitle: cleanStake ? `Kèo: ${cleanStake}` : 'Thử vận may couple ngay!',
          minigame: {
            game: 'dice',
            diceRoll,
            playedBy: activePersona,
            stake: cleanStake,
          },
        });
      }
      if (sent) {
        onClose();
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <form
      onSubmit={handleLaunch}
      className="space-y-2.5 rounded-2xl border border-sky-400/35 bg-[#121629]/95 p-3 text-xs"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-semibold text-sky-200">🎮 Mini-game couple trong Chat</span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng mini-game"
          className="text-on-surface-variant hover:text-tertiary"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
        {(
          [
            { id: 'rps', label: 'Oẳn tù tì', icon: Swords },
            { id: 'quiz', label: 'Đoán ý nhau', icon: Brain },
            { id: 'coin', label: 'Tung xu', icon: Coins },
            { id: 'dice', label: 'Xúc xắc', icon: Dices },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = game === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setGame(item.id)}
              className={`inline-flex items-center justify-center gap-1 rounded-xl border px-2 py-1.5 text-[11px] font-medium transition ${
                active
                  ? 'border-sky-400/60 bg-sky-500/25 text-sky-100'
                  : 'border-white/10 bg-white/5 text-on-surface-variant hover:text-tertiary'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {game === 'rps' && (
        <div>
          <p className="mb-1 text-[11px] text-on-surface-variant">
            Chọn bí mật trước khi gửi (người thương chọn xong mới mở kết quả):
          </p>
          <div className="grid grid-cols-3 gap-1.5">
            {RPS_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setRpsPick(opt.id)}
                className={`rounded-xl border px-2 py-1.5 text-[11px] font-semibold transition ${
                  rpsPick === opt.id
                    ? 'border-primary/60 bg-primary/25 text-primary'
                    : 'border-white/10 bg-black/25 text-on-surface-variant hover:text-tertiary'
                }`}
              >
                {opt.emoji} {opt.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {game === 'quiz' && (
        <div>
          <p className="mb-1 flex items-center gap-1 text-[11px] text-on-surface-variant">
            <Sparkles className="h-3 w-3 text-violet-300" />
            <span>Chọn chủ đề để Gemini tạo 5 câu hỏi đo độ hiểu nhau:</span>
          </p>
          <div className="grid grid-cols-2 gap-1.5">
            {COUPLE_QUIZ_TOPICS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setQuizTopic(item.id)}
                className={`rounded-xl border px-2.5 py-1.5 text-left text-[11px] transition ${
                  quizTopic === item.id
                    ? 'border-violet-300/60 bg-violet-500/25 font-semibold text-violet-100'
                    : 'border-white/10 bg-black/25 text-on-surface-variant hover:text-tertiary'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="space-y-1.5">
        <input
          type="text"
          value={stake}
          onChange={(e) => setStake(e.target.value)}
          placeholder="Đặt kèo vui (tùy chọn): vd Thua bao trà sữa..."
          maxLength={80}
          className="min-h-[34px] w-full rounded-xl border border-white/15 bg-black/35 px-3 text-xs text-tertiary placeholder:text-on-surface-variant/60 focus:border-sky-400 focus:outline-none"
        />
        <div className="flex flex-wrap gap-1">
          {QUICK_STAKES.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => setStake(preset)}
              className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] text-on-surface-variant hover:text-tertiary"
            >
              {preset}
            </button>
          ))}
        </div>
      </div>

      <button
        type="submit"
        disabled={sending || isGeneratingQuiz}
        className="inline-flex min-h-[36px] w-full items-center justify-center gap-1.5 rounded-full bg-sky-500 px-4 text-xs font-semibold text-white transition hover:brightness-110 disabled:opacity-50"
      >
        {(sending || isGeneratingQuiz) && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
        <span>
          {game === 'quiz'
            ? isGeneratingQuiz || sending
              ? 'Gemini đang tạo bộ câu hỏi...'
              : '✨ Nhờ Gemini tạo Quiz Đoán ý nhau'
            : game === 'rps'
              ? 'Gửi lời thách đấu Oẳn tù tì'
              : game === 'coin'
                ? 'Tung đồng xu ngay'
                : 'Đổ xúc xắc ngay'}
        </span>
      </button>
    </form>
  );
}
