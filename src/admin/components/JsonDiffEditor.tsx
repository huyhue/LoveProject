import { useEffect, useState } from 'react';
import { Check, Code2, RotateCcw, Save } from 'lucide-react';

export interface JsonDiffEditorProps {
  readonly label: string;
  readonly initialValue: Record<string, unknown>;
  readonly readOnly?: boolean;
  readonly saving?: boolean;
  readonly onSave: (nextJson: Record<string, unknown>) => Promise<void>;
}

export function JsonDiffEditor({
  label,
  initialValue,
  readOnly = false,
  saving = false,
  onSave,
}: JsonDiffEditorProps) {
  const [draft, setDraft] = useState(() => JSON.stringify(initialValue, null, 2));
  const [parseError, setParseError] = useState<string | null>(null);
  const [savedFlag, setSavedFlag] = useState(false);

  useEffect(() => {
    setDraft(JSON.stringify(initialValue, null, 2));
    setParseError(null);
  }, [initialValue]);

  const originalText = JSON.stringify(initialValue, null, 2);
  const isDirty = draft !== originalText;

  const handleValidateAndSave = async () => {
    if (readOnly || saving) return;
    let parsed: unknown;
    try {
      parsed = JSON.parse(draft);
    } catch (err) {
      setParseError(err instanceof Error ? err.message : 'JSON không hợp lệ.');
      return;
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      setParseError('Giá trị gốc phải là JSON Object.');
      return;
    }
    setParseError(null);
    await onSave(parsed as Record<string, unknown>);
    setSavedFlag(true);
    window.setTimeout(() => setSavedFlag(false), 2000);
  };

  return (
    <div className="space-y-2.5 rounded-2xl border border-white/10 bg-black/25 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-tertiary">
          <Code2 className="h-3.5 w-3.5 text-primary" />
          <span>{label}</span>
          {isDirty && (
            <span className="rounded-full bg-amber-400/15 px-2 py-0.5 text-[10px] text-amber-200">
              Chưa lưu
            </span>
          )}
        </span>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={!isDirty || saving}
            onClick={() => {
              setDraft(originalText);
              setParseError(null);
            }}
            className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] text-on-surface-variant hover:text-tertiary disabled:opacity-40"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Hoàn tác</span>
          </button>
          <button
            type="button"
            disabled={readOnly || !isDirty || saving}
            onClick={() => void handleValidateAndSave()}
            className="inline-flex items-center gap-1 rounded-full bg-primary px-3 py-1 text-[11px] font-semibold text-on-primary transition hover:brightness-105 disabled:opacity-50"
          >
            {savedFlag ? <Check className="h-3 w-3" /> : <Save className="h-3 w-3" />}
            <span>{saving ? 'Đang lưu...' : savedFlag ? 'Đã lưu' : `Lưu ${label}`}</span>
          </button>
        </div>
      </div>

      <textarea
        value={draft}
        readOnly={readOnly}
        onChange={(e) => {
          setDraft(e.target.value);
          setParseError(null);
        }}
        spellCheck={false}
        rows={12}
        aria-label={`Trình sửa JSON ${label}`}
        className="w-full rounded-xl border border-white/15 bg-black/50 p-3 font-mono text-[11px] leading-relaxed text-tertiary focus:border-primary focus:outline-none"
      />

      {parseError && (
        <p className="text-xs text-rose-300" role="alert">
          Lỗi cú pháp JSON: {parseError}
        </p>
      )}
    </div>
  );
}
