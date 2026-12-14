import { useState } from 'react';
import {
  Brain,
  Check,
  ChevronDown,
  ChevronUp,
  Coins,
  Dices,
  Lock,
  Sparkles,
  Swords,
  Trophy,
} from 'lucide-react';
import { useAuthGate } from '../../context/AuthGateContext';
import { useLoveApp } from '../../context/LoveAppContext';
import {
  CoupleQuizData,
  getRpsOptionMeta,
  MiniGameCardData,
  resolveChatDisplayName,
  resolveRpsOutcome,
  RPS_OPTIONS,
} from '../../services/chatGameService';
import { evaluateCoupleQuizResult } from '../../services/coupleQuizService';
import { PersonaId } from '../../types/app';

export interface MiniGameCardBubbleProps {
  readonly messageId: string;
  readonly minigame: MiniGameCardData;
  readonly isMine: boolean;
}

interface CoupleQuizBubbleProps {
  readonly messageId: string;
  readonly quiz: CoupleQuizData;
  readonly stake?: string;
  readonly isMine: boolean;
  readonly activePersona: PersonaId;
  readonly myName: string;
  readonly partnerName: string;
  readonly partnerAName: string;
  readonly partnerBName: string;
  readonly onSubmitPicks: (messageId: string, picks: number[]) => void;
}

function CoupleQuizBubble({
  messageId,
  quiz,
  stake,
  isMine,
  activePersona,
  myName,
  partnerName,
  partnerAName,
  partnerBName,
  onSubmitPicks,
}: CoupleQuizBubbleProps) {
  const [step, setStep] = useState(0);
  const [draftPicks, setDraftPicks] = useState<number[]>([]);
  const [showDetails, setShowDetails] = useState(false);

  const partnerPersona: PersonaId = activePersona === 'gia_huy' ? 'thanh_yen' : 'gia_huy';
  const total = quiz.questions.length;
  const mySaved = quiz.answers?.[activePersona];
  const partnerSaved = quiz.answers?.[partnerPersona];
  const myDone = (mySaved?.length ?? 0) >= total && total > 0;
  const partnerDone = (partnerSaved?.length ?? 0) >= total && total > 0;
  const evaluated = evaluateCoupleQuizResult(quiz);
  const currentQuestion = quiz.questions[Math.min(step, Math.max(0, total - 1))];

  const handleChooseOption = (optIdx: number) => {
    const nextPicks = [...draftPicks];
    nextPicks[step] = optIdx;
    setDraftPicks(nextPicks);

    if (step + 1 < total) {
      setStep(step + 1);
    } else {
      onSubmitPicks(messageId, nextPicks);
    }
  };

  return (
    <div
      data-testid={`quiz-card-${messageId}`}
      className={`min-w-[245px] max-w-[320px] rounded-xl border p-3 ${
        isMine
          ? 'border-on-primary/25 bg-black/25 text-on-primary'
          : 'border-violet-300/40 bg-gradient-to-br from-violet-950/75 via-indigo-950/65 to-black/60 text-tertiary'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-1.5 text-[10px] font-semibold uppercase tracking-wider opacity-90">
        <span className="inline-flex items-center gap-1">
          <Brain className="h-3.5 w-3.5" />
          <span>🧠 Đoán ý nhau · {quiz.topic ?? 'Couple Quiz'}</span>
        </span>
        {quiz.aiGenerated && (
          <span className="inline-flex items-center gap-0.5 rounded-full bg-white/15 px-1.5 py-0.5 text-[9px]">
            <Sparkles className="h-2.5 w-2.5" /> Gemini
          </span>
        )}
      </div>

      {stake && <p className="mt-1 text-[11px] font-medium">Kèo: {stake}</p>}

      {evaluated.state === 'completed' ? (
        <div className="mt-2.5 space-y-2">
          <div className="rounded-xl bg-black/30 p-2.5 text-center">
            <p className="text-[11px] opacity-85">Độ hiểu nhau giữa hai bạn</p>
            <p className="font-display text-2xl font-bold tabular-nums">
              {evaluated.compatibilityPercent}%
            </p>
            <p className="text-[11px] font-semibold">
              {evaluated.rankLabel} ({evaluated.matchCount}/{evaluated.total} câu trùng ý)
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowDetails((prev) => !prev)}
            className="inline-flex w-full items-center justify-center gap-1 rounded-full bg-white/15 px-3 py-1 text-[11px] font-medium transition hover:bg-white/25"
          >
            {showDetails ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            <span>{showDetails ? 'Thu gọn chi tiết' : 'Xem đáp án từng câu'}</span>
          </button>

          {showDetails && (
            <div className="space-y-1.5 text-[11px]">
              {evaluated.details.map((d, idx) => (
                <div key={idx} className="rounded-lg bg-black/25 p-2">
                  <p className="font-semibold leading-snug">
                    {idx + 1}. {d.question}
                  </p>
                  <p className="mt-1 opacity-90">
                    {partnerAName}: <strong>{d.optionA ?? '—'}</strong> · {partnerBName}:{' '}
                    <strong>{d.optionB ?? '—'}</strong> {d.matched ? '✅' : '💬'}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : myDone ? (
        <div className="mt-2.5 space-y-1.5 rounded-xl bg-black/25 p-2.5 text-[11px]">
          <p className="inline-flex items-center gap-1 font-semibold">
            <Check className="h-3.5 w-3.5 text-emerald-300" />
            <span>
              {myName} đã xong {total}/{total} câu!
            </span>
          </p>
          <p className="opacity-85">Đang chờ {partnerName} trả lời để mở điểm hợp cạ...</p>
        </div>
      ) : currentQuestion ? (
        <div className="mt-2.5 space-y-2">
          <div className="flex items-center justify-between text-[10px] opacity-85">
            <span className="font-semibold">
              Câu {step + 1}/{total}
            </span>
            <span>
              {partnerDone ? (
                <span className="inline-flex items-center gap-0.5 font-semibold">
                  <Lock className="h-2.5 w-2.5" /> {partnerName} đã xong
                </span>
              ) : (
                `${partnerName} chưa xong`
              )}
            </span>
          </div>

          <p className="text-xs font-semibold leading-snug">{currentQuestion.question}</p>

          <div className="space-y-1">
            {currentQuestion.options.map((opt, optIdx) => {
              const selected = draftPicks[step] === optIdx;
              return (
                <button
                  key={`${step}-${optIdx}`}
                  type="button"
                  onClick={() => handleChooseOption(optIdx)}
                  className={`block w-full rounded-lg border px-2.5 py-1.5 text-left text-[11px] font-medium transition ${
                    selected
                      ? 'border-white/50 bg-white/25'
                      : isMine
                        ? 'border-on-primary/20 bg-black/25 hover:bg-black/40'
                        : 'border-white/15 bg-white/10 hover:bg-white/20'
                  }`}
                >
                  {opt}
                </button>
              );
            })}
          </div>

          {step > 0 && (
            <button
              type="button"
              onClick={() => setStep((s) => Math.max(0, s - 1))}
              className="text-[10px] underline opacity-80 hover:opacity-100"
            >
              ← Quay lại câu trước
            </button>
          )}
        </div>
      ) : null}
    </div>
  );
}

export function MiniGameCardBubble({
  messageId,
  minigame,
  isMine,
}: MiniGameCardBubbleProps) {
  const { activePersona } = useAuthGate();
  const { state, getPartnerName, submitRpsChoice, submitQuizAnswers } = useLoveApp();

  const partnerPersona = activePersona === 'gia_huy' ? 'thanh_yen' : 'gia_huy';
  const customization = state.theme.chatCustomization;
  const myName = resolveChatDisplayName(activePersona, getPartnerName(activePersona), customization);
  const partnerName = resolveChatDisplayName(
    partnerPersona,
    getPartnerName(partnerPersona),
    customization,
  );

  if (minigame.game === 'quiz' && minigame.quiz) {
    return (
      <CoupleQuizBubble
        messageId={messageId}
        quiz={minigame.quiz}
        stake={minigame.stake}
        isMine={isMine}
        activePersona={activePersona}
        myName={myName}
        partnerName={partnerName}
        partnerAName={resolveChatDisplayName('gia_huy', getPartnerName('gia_huy'), customization)}
        partnerBName={resolveChatDisplayName('thanh_yen', getPartnerName('thanh_yen'), customization)}
        onSubmitPicks={submitQuizAnswers}
      />
    );
  }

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
