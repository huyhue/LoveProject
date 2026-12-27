export interface VietnamHolidayInfo {
  date: string;
  name: string;
  shortLabel: string;
  suggestedMultiplier: 2 | 3;
}

const FIXED_SOLAR_HOLIDAYS: Record<
  string,
  { name: string; shortLabel: string; suggestedMultiplier: 2 | 3 }
> = {
  '01-01': {
    name: 'Tết Dương lịch',
    shortLabel: 'Tết DL',
    suggestedMultiplier: 3,
  },
  '04-30': {
    name: 'Ngày Giải phóng 30/4',
    shortLabel: 'Lễ 30/4',
    suggestedMultiplier: 3,
  },
  '05-01': {
    name: 'Quốc tế Lao động 1/5',
    shortLabel: 'Lễ 1/5',
    suggestedMultiplier: 3,
  },
  '09-02': {
    name: 'Quốc khánh 2/9',
    shortLabel: 'Lễ 2/9',
    suggestedMultiplier: 3,
  },
};

const lunarFormatter =
  typeof Intl !== 'undefined'
    ? new Intl.DateTimeFormat('en-u-ca-chinese', {
        month: 'numeric',
        day: 'numeric',
        timeZone: 'Asia/Ho_Chi_Minh',
      })
    : null;

function getLunarMonthDay(dateStr: string): { month: string; day: number } | null {
  if (!lunarFormatter) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  const utc = new Date(Date.UTC(y, m - 1, d, 5, 0, 0));

  try {
    const parts = lunarFormatter.formatToParts(utc);
    const monthPart = parts.find((p) => p.type === 'month')?.value ?? '';
    const dayPart = parts.find((p) => p.type === 'day')?.value ?? '';
    const dayNum = Number(dayPart);
    if (!monthPart || !Number.isFinite(dayNum)) return null;
    return { month: monthPart, day: dayNum };
  } catch {
    return null;
  }
}

export function getVietnamHoliday(dateStr: string): VietnamHolidayInfo | null {
  const mmdd = dateStr.slice(5, 10);
  const fixed = FIXED_SOLAR_HOLIDAYS[mmdd];
  if (fixed) {
    return {
      date: dateStr,
      ...fixed,
    };
  }

  const lunar = getLunarMonthDay(dateStr);
  if (!lunar) return null;

  if (lunar.month === '1') {
    if (lunar.day >= 1 && lunar.day <= 5) {
      return {
        date: dateStr,
        name: `Tết Nguyên Đán (Mùng ${lunar.day})`,
        shortLabel: `Mùng ${lunar.day} Tết`,
        suggestedMultiplier: 3,
      };
    }
  }

  if (lunar.month === '12' && (lunar.day === 29 || lunar.day === 30)) {
    const [y, m, d] = dateStr.split('-').map(Number);
    const nextDate = new Date(Date.UTC(y, m - 1, d + 1));
    const nextStr = `${nextDate.getUTCFullYear()}-${String(nextDate.getUTCMonth() + 1).padStart(2, '0')}-${String(nextDate.getUTCDate()).padStart(2, '0')}`;
    const nextLunar = getLunarMonthDay(nextStr);
    if (nextLunar?.month === '1' && nextLunar.day === 1) {
      return {
        date: dateStr,
        name: 'Giao thừa Tết Nguyên Đán',
        shortLabel: 'Giao thừa',
        suggestedMultiplier: 3,
      };
    }
  }

  if (lunar.month === '3' && lunar.day === 10) {
    return {
      date: dateStr,
      name: 'Giỗ Tổ Hùng Vương (10/3 ÂL)',
      shortLabel: 'Giỗ Tổ',
      suggestedMultiplier: 3,
    };
  }

  return null;
}
