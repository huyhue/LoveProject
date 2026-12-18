import { Wallet, X } from 'lucide-react';
import { ExpenseComposerForm } from '../expenses/ExpenseComposerForm';

export interface ExpenseChatPanelProps {
  readonly onClose: () => void;
}

export function ExpenseChatPanel({ onClose }: ExpenseChatPanelProps) {
  return (
    <div className="space-y-2.5 rounded-2xl border border-primary/35 bg-[#22101a]/95 p-3 text-xs">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-semibold text-primary">
          <Wallet className="h-3.5 w-3.5" />
          <span>Ghi chi tiêu &amp; Quét hóa đơn</span>
        </span>

        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng bảng chi tiêu"
          className="text-on-surface-variant hover:text-tertiary"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <ExpenseComposerForm
        compact
        defaultSendToChat
        hideSendToChatToggle
        submitLabel="Lưu sổ chi tiêu & Gửi vào Chat"
        onSaved={() => onClose()}
      />
    </div>
  );
}
