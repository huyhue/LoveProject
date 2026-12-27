import { describe, expect, it } from 'vitest';
import { getVietnamHoliday } from '../services/vietnamHolidaysService';

describe('vietnamHolidaysService', () => {
  it('detects fixed solar Vietnam holidays in any year', () => {
    expect(getVietnamHoliday('2027-01-01')).toMatchObject({
      name: 'Tết Dương lịch',
      shortLabel: 'Tết DL',
      suggestedMultiplier: 3,
    });
    expect(getVietnamHoliday('2027-04-30')?.shortLabel).toBe('Lễ 30/4');
    expect(getVietnamHoliday('2027-05-01')?.shortLabel).toBe('Lễ 1/5');
    expect(getVietnamHoliday('2028-09-02')?.shortLabel).toBe('Lễ 2/9');
    expect(getVietnamHoliday('2027-06-15')).toBeNull();
  });

  it('detects Lunar Tet and Hung Kings Commemoration Day accurately for 2027 and 2028', () => {
    // 2027: Giao Thừa 06/02, Mùng 1 Tết 07/02, Giỗ Tổ 16/04
    expect(getVietnamHoliday('2027-02-06')?.shortLabel).toBe('Giao thừa');
    expect(getVietnamHoliday('2027-02-07')?.shortLabel).toBe('Mùng 1 Tết');
    expect(getVietnamHoliday('2027-02-09')?.shortLabel).toBe('Mùng 3 Tết');
    expect(getVietnamHoliday('2027-04-16')?.shortLabel).toBe('Giỗ Tổ');

    // 2028: Mùng 1 Tết 26/01/2028
    expect(getVietnamHoliday('2028-01-26')?.shortLabel).toBe('Mùng 1 Tết');
  });
});
