// 04c.6承認済みの歩幅・角度・左右を保持する。時刻は秒。
export const footsteps = [
  [68,466,-6,0], [91,421,8,.52], [66,370,-9,1.01], [92,326,5,1.58],
  [69,273,-5,2.06], [94,226,10,2.58], [67,179,-7,3.04],
  [91,127,6,3.59], [70,83,-4,4.08], [92,33,8,4.60],
].map(([x,y,angle,start],i)=>({x:x!,y:y!,angle:angle!,start:start!,end:5.04+i*.14,side:i%2===0?'left':'right'} as const));
export const ENTRANCE_FALLBACK_MS=7600;
export const REDUCED_ENTRANCE_MS=100;

export const ENTRANCE_FADE_MS=550;
export const ENTRANCE_FADE_FALLBACK_MS=ENTRANCE_FADE_MS+200;

// Last footprint's walk-in completes at 4.82s; use the same deadline in FE and presentation.
export const COUNTER_ARRIVAL_MS=Math.round((footsteps.at(-1)!.start+.22)*1000);
export const COUNTER_ROLL_MS=380;
