import { GeneratedWorkDay } from '../types/schedule';

export interface MonthlyWorkSummary {
  month: number;
  totalShifts: number;
  totalHours: number;
  effectiveHours: number;
  ondaShifts: number;
  ondaHours: number;
  rohaShifts: number;
  rohaHours: number;
  multiplierShiftsCount: number;
}

export function computeMonthlySummary(
  days: readonly GeneratedWorkDay[],
  month: number,
): MonthlyWorkSummary {
  const monthDays = days.filter((d) => d.month === month);
  let totalShifts = 0;
  let totalHours = 0;
  let effectiveHours = 0;
  let ondaShifts = 0;
  let ondaHours = 0;
  let rohaShifts = 0;
  let rohaHours = 0;
  let multiplierShiftsCount = 0;

  for (const day of monthDays) {
    if (day.status === 'off' || day.hours <= 0) continue;
    totalShifts += 1;
    totalHours += day.hours;
    effectiveHours += day.effectiveHours;
    if (day.payMultiplier > 1) {
      multiplierShiftsCount += 1;
    }

    if (day.segments.length > 0) {
      const seenSpas = new Set<string>();
      for (const seg of day.segments) {
        const segSpa = seg.spa ?? day.spa;
        if (segSpa === 'ONDA') {
          ondaHours += seg.hours;
          if (!seenSpas.has('ONDA')) {
            ondaShifts += 1;
            seenSpas.add('ONDA');
          }
        } else {
          rohaHours += seg.hours;
          if (!seenSpas.has('ROHA')) {
            rohaShifts += 1;
            seenSpas.add('ROHA');
          }
        }
      }
    } else if (day.spa === 'ONDA') {
      ondaShifts += 1;
      ondaHours += day.hours;
    } else {
      rohaShifts += 1;
      rohaHours += day.hours;
    }
  }

  return {
    month,
    totalShifts,
    totalHours: Math.round(totalHours * 100) / 100,
    effectiveHours: Math.round(effectiveHours * 100) / 100,
    ondaShifts,
    ondaHours: Math.round(ondaHours * 100) / 100,
    rohaShifts,
    rohaHours: Math.round(rohaHours * 100) / 100,
    multiplierShiftsCount,
  };
}

export function computeYear2027MonthlySummaries(
  days: readonly GeneratedWorkDay[],
): MonthlyWorkSummary[] {
  const list: MonthlyWorkSummary[] = [];
  for (let month = 1; month <= 12; month += 1) {
    list.push(computeMonthlySummary(days, month));
  }
  return list;
}

function escapeCsv(val: string | number): string {
  const s = String(val ?? '');
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

const DAY_LABELS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

export function exportScheduleCsv(
  days: readonly GeneratedWorkDay[],
  monthFilter?: number,
): string {
  const filtered = monthFilter ? days.filter((d) => d.month === monthFilter) : days;
  const header = [
    'Ngay',
    'Thu',
    'Spa',
    'Trang_thai',
    'Gio_bat_dau',
    'Gio_ket_thuc',
    'So_gio',
    'He_so_luong',
    'Gio_quy_doi',
    'Dong_nghiep',
    'Ghi_chu',
  ];

  const rows = filtered.map((d) => {
    const startCell = d.isSplitShift
      ? d.segments.map((s) => `${s.startTime}-${s.endTime}`).join(' | ')
      : d.startTime;
    const endCell = d.isSplitShift ? 'Ca gay' : d.endTime;
    return [
      escapeCsv(d.date),
      escapeCsv(DAY_LABELS[d.dayOfWeek] ?? ''),
      escapeCsv(d.spa),
      escapeCsv(d.status),
      escapeCsv(startCell),
      escapeCsv(endCell),
      escapeCsv(d.hours),
      escapeCsv(d.payMultiplier),
      escapeCsv(d.effectiveHours),
      escapeCsv(d.colleagueName),
      escapeCsv(d.note),
    ].join(',');
  });

  return `\uFEFF${header.join(',')}\n${rows.join('\n')}`;
}

function escapeHtml(raw: string | number): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildSchedulePdfHtml(
  days: readonly GeneratedWorkDay[],
  monthFilter?: number,
): string {
  const summaries = monthFilter
    ? [computeMonthlySummary(days, monthFilter)]
    : computeYear2027MonthlySummaries(days);

  const totals = summaries.reduce(
    (acc, m) => ({
      shifts: acc.shifts + m.totalShifts,
      hours: Math.round((acc.hours + m.totalHours) * 100) / 100,
      effectiveHours: Math.round((acc.effectiveHours + m.effectiveHours) * 100) / 100,
      ondaHours: Math.round((acc.ondaHours + m.ondaHours) * 100) / 100,
      rohaHours: Math.round((acc.rohaHours + m.rohaHours) * 100) / 100,
    }),
    { shifts: 0, hours: 0, effectiveHours: 0, ondaHours: 0, rohaHours: 0 },
  );

  const activeDays = days.filter(
    (d) => (!monthFilter || d.month === monthFilter) && (d.hours > 0 || Boolean(d.note) || Boolean(d.colleagueName)),
  );

  const yearLabel = days[0]?.date.slice(0, 4) || '2027';
  const title = monthFilter
    ? `BẢNG CHẤM CÔNG THÁNG ${monthFilter} / ${yearLabel}`
    : `BÁO CÁO CHẤM CÔNG CẢ NĂM ${yearLabel}`;

  const exportedAt = new Date().toLocaleString('vi-VN');

  const monthlySummarySection = !monthFilter
    ? `
      <h2 class="section-title">1. Tổng hợp 12 tháng năm ${yearLabel}</h2>
      <table>
        <thead>
          <tr>
            <th>Tháng</th>
            <th class="num">Số ca</th>
            <th class="num">Tổng giờ</th>
            <th class="num">ONDA</th>
            <th class="num">ROHA</th>
            <th class="num">Giờ quy đổi</th>
          </tr>
        </thead>
        <tbody>
          ${summaries
            .map(
              (m) => `
            <tr>
              <td><strong>Tháng ${m.month}/${yearLabel}</strong></td>
              <td class="num">${m.totalShifts}</td>
              <td class="num"><strong>${m.totalHours}h</strong></td>
              <td class="num onda-text">${m.ondaHours}h</td>
              <td class="num roha-text">${m.rohaHours}h</td>
              <td class="num">${m.effectiveHours}h</td>
            </tr>`,
            )
            .join('')}
        </tbody>
      </table>
    `
    : '';

  const detailRows = activeDays
    .map((d) => {
      const timeDisplay = d.isSplitShift
        ? d.segments
            .map((s) => `${escapeHtml(s.startTime)}–${escapeHtml(s.endTime)} (${s.spa ?? d.spa})`)
            .join('<br/>')
        : d.hours > 0
          ? `${escapeHtml(d.startTime)}–${escapeHtml(d.endTime)}`
          : 'Nghỉ';

      const badgeClass = d.isSplitShift
        ? 'badge-split'
        : d.shiftColor === 'red'
          ? 'badge-red'
          : d.shiftColor === 'yellow'
            ? 'badge-yellow'
            : 'badge-off';

      const noteParts = [
        d.colleagueName ? `Đồng nghiệp: ${escapeHtml(d.colleagueName)}` : '',
        d.note ? escapeHtml(d.note) : '',
      ]
        .filter(Boolean)
        .join(' · ');

      return `
        <tr>
          <td>${escapeHtml(d.date.split('-').reverse().join('/'))}</td>
          <td>${escapeHtml(DAY_LABELS[d.dayOfWeek] ?? '')}</td>
          <td><span class="spa-pill ${d.spa === 'ONDA' ? 'spa-onda' : 'spa-roha'}">${escapeHtml(d.spa)}</span></td>
          <td><span class="shift-pill ${badgeClass}">${d.isSplitShift ? 'Ca gãy' : d.hours >= 9 ? 'Ca Đỏ' : d.hours > 0 ? 'Ca Vàng' : 'Nghỉ'}</span></td>
          <td>${timeDisplay}</td>
          <td class="num"><strong>${d.hours}h</strong></td>
          <td class="num">${d.payMultiplier > 1 ? `x${d.payMultiplier}` : 'x1'}</td>
          <td class="num">${d.effectiveHours}h</td>
          <td>${noteParts || '—'}</td>
        </tr>`;
    })
    .join('');

  return `<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(title)}</title>
  <style>
    @page { size: A4; margin: 14mm; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    body { font-family: 'Segoe UI', Arial, sans-serif; color: #1f1720; margin: 0; font-size: 11px; line-height: 1.45; }
    .header { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2px solid #be185d; padding-bottom: 10px; margin-bottom: 14px; }
    .header h1 { margin: 0; font-size: 18px; color: #831843; letter-spacing: 0.3px; }
    .header p { margin: 3px 0 0; color: #6b5660; font-size: 11px; }
    .meta { text-align: right; font-size: 10px; color: #6b5660; }
    .kpi-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 16px; }
    .kpi { border: 1px solid #e5dce0; border-radius: 8px; padding: 10px 12px; background: #fdfafb; }
    .kpi .label { font-size: 10px; text-transform: uppercase; color: #6b5660; }
    .kpi .val { font-size: 16px; font-weight: 700; margin-top: 3px; color: #1f1720; }
    .kpi .sub { font-size: 10px; color: #9d174d; margin-top: 2px; }
    .section-title { font-size: 13px; margin: 14px 0 8px; color: #831843; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 14px; }
    th, td { border: 1px solid #e5dce0; padding: 6px 8px; text-align: left; vertical-align: top; }
    th { background: #f8eff3; font-size: 10px; text-transform: uppercase; color: #6b5660; }
    .num { text-align: right; font-variant-numeric: tabular-nums; }
    .spa-pill { display: inline-block; padding: 1px 7px; border-radius: 999px; font-size: 9px; font-weight: 700; }
    .spa-onda { background: #fce7f3; color: #9d174d; }
    .spa-roha { background: #d1fae5; color: #065f46; }
    .onda-text { color: #9d174d; font-weight: 600; }
    .roha-text { color: #065f46; font-weight: 600; }
    .shift-pill { display: inline-block; padding: 1px 6px; border-radius: 4px; font-size: 9px; font-weight: 600; }
    .badge-yellow { background: #fef3c7; color: #92400e; }
    .badge-red { background: #ffe4e6; color: #9f1239; }
    .badge-split { background: #ede9fe; color: #5b21b6; }
    .badge-off { background: #f3f4f6; color: #4b5563; }
    .signatures { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; margin-top: 24px; text-align: center; font-size: 11px; page-break-inside: avoid; }
    .signatures .box { padding-top: 4px; }
    .signatures .line { margin-top: 48px; color: #6b5660; font-style: italic; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <h1>${escapeHtml(title)}</h1>
      <p>Hệ thống Spa luân phiên: ONDA &amp; ROHA · Giờ quy chuẩn: Ca Vàng 6h (17:30–23:30), Ca Đỏ 10h (07:00–17:00)</p>
    </div>
    <div class="meta">Ngày xuất: ${escapeHtml(exportedAt)}</div>
  </div>

  <div class="kpi-grid">
    <div class="kpi">
      <div class="label">Tổng số ca</div>
      <div class="val">${totals.shifts} ca</div>
    </div>
    <div class="kpi">
      <div class="label">Tổng giờ làm</div>
      <div class="val">${totals.hours} giờ</div>
      <div class="sub">Quy đổi hệ số: ${totals.effectiveHours}h</div>
    </div>
    <div class="kpi">
      <div class="label">Spa ONDA</div>
      <div class="val onda-text">${totals.ondaHours} giờ</div>
    </div>
    <div class="kpi">
      <div class="label">Spa ROHA</div>
      <div class="val roha-text">${totals.rohaHours} giờ</div>
    </div>
  </div>

  ${monthlySummarySection}

  <h2 class="section-title">${monthFilter ? 'Chi tiết ngày làm việc' : '2. Chi tiết các ca làm việc trong năm'}</h2>
  <table>
    <thead>
      <tr>
        <th>Ngày</th>
        <th>Thứ</th>
        <th>Spa</th>
        <th>Loại ca</th>
        <th>Khung giờ</th>
        <th class="num">Số giờ</th>
        <th class="num">Hệ số</th>
        <th class="num">Quy đổi</th>
        <th>Ghi chú / Đồng nghiệp</th>
      </tr>
    </thead>
    <tbody>
      ${detailRows || '<tr><td colspan="9" style="text-align:center;color:#6b5660;">Không có ca làm việc nào.</td></tr>'}
    </tbody>
  </table>

  <div class="signatures">
    <div class="box">
      <strong>Người lập bảng</strong>
      <div class="line">(Ký và ghi rõ họ tên)</div>
    </div>
    <div class="box">
      <strong>Xác nhận quản lý Spa</strong>
      <div class="line">(Ký và ghi rõ họ tên)</div>
    </div>
  </div>
</body>
</html>`;
}

export function exportSchedulePdf(
  days: readonly GeneratedWorkDay[],
  monthFilter?: number,
): void {
  const html = buildSchedulePdfHtml(days, monthFilter);
  const popup = window.open('', '_blank', 'width=960,height=720');
  if (popup) {
    popup.document.open();
    popup.document.write(html);
    popup.document.close();
    popup.focus();
    setTimeout(() => {
      popup.print();
    }, 150);
    return;
  }

  // Fallback hidden iframe if browser blocks popups
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);
  const doc = iframe.contentWindow?.document;
  if (doc) {
    doc.open();
    doc.write(html);
    doc.close();
    setTimeout(() => {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
      setTimeout(() => iframe.remove(), 1000);
    }, 150);
  }
}
