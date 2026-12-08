import { describe, it, expect } from 'vitest';
import { parseYdk, exportToYdk, countCards } from '../src/services/ydkParser';

describe('ydkParser', () => {
  it('parses standard .ydk text into main, extra, side', () => {
    const sample = `
#created by test
#main
34550857
34550857
85431040
#extra
8491961
26973555
!side
10045474
`;
    const parsed = parseYdk(sample);
    expect(countCards(parsed.main)).toBe(3);
    expect(countCards(parsed.extra)).toBe(2);
    expect(countCards(parsed.side)).toBe(1);
    expect(parsed.main.find((c) => c.id === 34550857)?.qty).toBe(2);
  });

  it('round-trips exportToYdk and parseYdk identically', () => {
    const original = {
      main: [
        { id: 34550857, qty: 3 },
        { id: 87209160, qty: 2 },
      ],
      extra: [{ id: 8491961, qty: 2 }],
      side: [],
    };
    const exported = exportToYdk(original, 'UnitTest');
    const reparsed = parseYdk(exported);
    expect(reparsed).toEqual(original);
  });

  it('decodes ydke:// base64 little-endian format', () => {
    const buf = new ArrayBuffer(8);
    const view = new DataView(buf);
    view.setUint32(0, 34550857, true);
    view.setUint32(4, 85431040, true);
    const b64 = btoa(String.fromCharCode(...new Uint8Array(buf)));
    const parsed = parseYdk(`ydke://${b64}!!!`);
    expect(countCards(parsed.main)).toBe(2);
    expect(parsed.main.map((c) => c.id)).toEqual([34550857, 85431040]);
  });
});
