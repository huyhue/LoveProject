import { Coins, Dices, Lock, Swords, Trophy } from 'lucide-react';
import { useAuthGate } from '../../context/AuthGateContext';
import { useLoveApp } from '../../context/LoveAppContext';
import {
  getRpsOptionMeta,
  MiniGameCardData,
  resolveChatDisplayName,
  resolveRpsOutcome,
  RPS_OPTIONS,
} from '../../services/chatGameService';

export interface MiniGameCardBubbleProps {
  readonly messageId: string;
  readonly minigame: MiniGameCardData;
  readonly isMine: boolean;
}

export function MiniGameCardBubble({
  messageId,
  minigame,
  isMine,
}: MiniGameCardBubbleProps) {
  const { activePersona } = useAuthGate();
  const { state, getPartnerName, submitRpsChoice } = useLoveApp();

  const partnerPersona = activePersona === 'gia_huy' ? 'thanh_yen' : 'gia_huy';
  const customization = state.theme.chatCustomization;
  const myName = resolveChatDisplayName(activePersona, getPartnerName(activePersona), customization);
  const partnerName = resolveChatDisplayName(
    partnerPersona,
    getPartnerName(partnerPersona),
    customization,
  );

  if (minigame.game === 'coin') {
    const isHeads = minigame.coinResult === 'heads';
    const playerName = minigame.playedBy
      ? resolveChatDisplayName(minigame.playedBy, getPartnerName(minigame.playedBy), customization)
      : myName;

    return (
      <div
        data-testid={`minigame-card-${messageId}`}
        className={`min-w-[215px] rounded-xl border p-3 ${
          isMine
            ? 'border-on-primary/25 bg-black/20 text-on-primary'
            : 'border-amber-400/40 bg-amber-500/15 text-tertiary'
        }`}
      >
        <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider opacity-90">
          <Coins className="h-3.5 w-3.5" />
          <span>🪙 Tung đồng xu · {playerName}</span>
        </div>
        <div className="mt-2 flex items-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-black/25 text-lg">
            {isHeads ? '🌞' : '🌙'}
          </span>
          <div>
            <p className="font-display text-base font-bold">
              {isHeads ? 'Mặt Ngửa' : 'Mặt Sấp'}
            </p>
            {minigame.stake && <p className="text-[11px] opacity-85">Kèo: {minigame.stake}</p>}
          </div>
        </div>
      </div>
    );
  }

  if (minigame.game === 'dice') {
    const roll = minigame.diceRoll ?? 1;
    const playerName = minigame.playedBy
      ? resolveChatDisplayName(minigame.playedBy, getPartnerName(minigame.playedBy), customization)
      : myName;

    return (
      <div
        data-testid={`minigame-card-${messageId}`}
        className={`min-w-[215px] rounded-xl border p-3 ${
          isMine
            ? 'border-on-primary/25 bg-black/20 text-on-primary'
            : 'border-violet-400/40 bg-violet-500/15 text-tertiary'
        }`}
      >
        <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider opacity-90">
          <Dices className="h-3.5 w-3.5" />
          <span>🎲 Đổ xúc xắc · {playerName}</span>
        </div>
        <div className="mt-2 flex items-center gap-2.5">
          <span className="tabular-nums flex h-10 w-10 items-center justify-center rounded-xl border border-white/20 bg-black/25 font-display text-xl font-bold">
            {roll}
          </span>
          <div>
            <p className="font-display text-base font-bold">Ra {roll} nút</p>
            {minigame.stake && <p className="text-[11px] opacity-85">Kèo: {minigame.stake}</p>}
          </div>
        </div>
      </div>
    );
  }

  // Oẳn tù tì (2-player hidden-until-both-pick RPS)
  const myChoice = minigame.choices?.[activePersona];
  const partnerChoice = minigame.choices?.[partnerPersona];
  const outcome = resolveRpsOutcome(minigame.choices);
  const myMeta = getRpsOptionMeta(myChoice);
  const partnerMeta = getRpsOptionMeta(partnerChoice);

  const winnerName =
    outcome.winner !== undefined
      ? resolveChatDisplayName(outcome.winner, getPartnerName(outcome.winner), customization)
      : '';

  return (
    <div
      data-testid={`minigame-card-${messageId}`}
      className={`min-w-[230px] rounded-xl border p-3 ${
        isMine
          ? 'border-on-primary/25 bg-black/20 text-on-primary'
          : 'border-sky-400/40 bg-sky-500/15 text-tertiary'
      }`}
    >
      <div className="flex items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-wider opacity-90">
        <span className="inline-flex items-center gap-1">
          <Swords className="h-3.5 w-3.5" />
          <span>✌️ Oẳn tù tì</span>
        </span>
        <span>{outcome.state === 'waiting' ? 'Đang đấu' : 'Đã mở kết quả'}</span>
      </div>

      {minigame.stake && <p className="mt-1 text-[11px] font-medium">Kèo: {minigame.stake}</p>}

      {outcome.state !== 'waiting' ? (
        <div className="mt-2.5 space-y-2">
          <div className="grid grid-cols-2 gap-1.5 text-center text-[11px]">
            <div className="rounded-lg bg-black/25 px-2 py-1.5">
              <p className="truncate opacity-80">{myName}</p>
              <p className="mt-0.5 text-sm font-semibold">
                {myMeta?.emoji} {myMeta?.label}
              </p>
            </div>
            <div className="rounded-lg bg-black/25 px-2 py-1.5">
              <p className="truncate opacity-80">{partnerName}</p>
              <p className="mt-0.5 text-sm font-semibold">
                {partnerMeta?.emoji} {partnerMeta?.label}
              </p>
            </div>
          </div>

          <div className="flex items-center justify-center gap-1.5 rounded-full bg-black/30 px-3 py-1 text-xs font-semibold">
            <Trophy className="h-3.5 w-3.5 text-amber-300" />
            <span>
              {outcome.state === 'draw' ? 'Hòa nhau! Làm ván nữa nha' : `${winnerName} thắng! 🎉`}
            </span>
          </div>
        </div>
      ) : (
        <div className="mt-2.5 space-y-2">
          <div className="flex items-center justify-between rounded-lg bg-black/20 px-2.5 py-1.5 text-[11px]">
            <span>
              {partnerName}:{' '}
              {partnerChoice ? (
                <span className="inline-flex items-center gap-1 font-semibold">
                  <Lock className="h-3 w-3" /> Đã chọn bí mật
                </span>
              ) : (
                'Đang chờ chọn...'
              )}
            </span>
          </div>

          {myChoice ? (
            <p className="text-[11px] font-medium">
              Bạn đã chọn: {myMeta?.emoji} {myMeta?.label} · Đang chờ {partnerName} ra chiêu...
            </p>
          ) : (
            <div className="grid grid-cols-3 gap-1.5">
              {RPS_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => submitRpsChoice(messageId, opt.id)}
                  className={`rounded-lg px-2 py-1.5 text-[11px] font-semibold transition hover:brightness-110 ${
                    isMine ? 'bg-black/30 text-on-primary' : 'bg-white/15 text-tertiary'
                  }`}
                >
                  {opt.emoji} {opt.label}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
