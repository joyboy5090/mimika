/* Pixel processing shared by preview and export. */
(function (root) {
  'use strict';
  const palettes = {
    neon: ['#0a1726','#102c38','#211a4c','#33214f','#49356a','#583580','#783ca5','#a539bd','#ce33cf','#33496a','#4c6085','#6575a1','#8592b7','#b3bfc5','#e0e1bf','#3a3540','#552639','#743047','#a13b4b','#c9575c','#e18176','#654e35','#9e7d33','#b5a446','#e4cd57','#fbef91','#234e47','#427958','#77a849','#287080','#4e9caa','#87c3ca'],
    original: ['#253b36','#48685a','#738c72','#a4b69a','#dbd7a5','#eabf82','#ce9468','#987760'],
    retro: ['#1a1c2c','#5d275d','#b13e53','#ef7d57','#ffcd75','#a7f070','#38b764','#257179','#29366f','#3b5dc9','#41a6f6','#73eff7','#f4f4f4','#94b0c2','#566c86','#333c57'],
    gameboy: ['#0f380f','#306230','#8bac0f','#9bbc0f'],
    mono: ['#20252a','#67717a','#b1babf','#f3f5ee'],
    sunset: ['#2d2341','#64385a','#a4506d','#db7b78','#efad8d','#f5d7ae']
  };
  const rgb = Object.fromEntries(Object.entries(palettes).map(([key, colors]) => [key, colors.map(hex => [1,3,5].map(i => parseInt(hex.slice(i,i+2),16)))]));
  const bayer = [0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];
  const clamp = value => Math.max(0, Math.min(255, value));
  function process(data, width, height, options = {}) {
    if (data.length !== width * height * 4) throw new RangeError('Invalid pixel dimensions');
    const palette = options.palette || 'neon', colors = rgb[palette];
    if (!colors) throw new RangeError('Unknown palette');
    const contrast = options.contrast ?? 1.15;
    const outline = options.outline ?? .35;
    const dither = options.dither ?? .18;
    const neon = palette === 'neon';
    // Keep the source immutable so neighbors do not depend on processing order.
    const input = new Uint8ClampedArray(data), output = new Uint8ClampedArray(data.length);
    function luma(index) { return input[index] * .2126 + input[index+1] * .7152 + input[index+2] * .0722; }
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4;
        output[i+3] = input[i+3];
        if (!input[i+3]) continue;
        const neighbors = [];
        if (x > 0 && input[i-1]) neighbors.push(i-4);
        if (x+1 < width && input[i+7]) neighbors.push(i+4);
        if (y > 0 && input[i-width*4+3]) neighbors.push(i-width*4);
        if (y+1 < height && input[i+width*4+3]) neighbors.push(i+width*4);
        const lum = luma(i);
        let brightest = lum;
        for (const n of neighbors) brightest = Math.max(brightest, luma(n));
        // Outline only the shadow side of a boundary, preserving flat colors.
        const edge = Math.min(46, Math.max(0, brightest-lum-22)) * outline;
        const noise = palette === 'original' ? 0 : ((bayer[(y%4)*4+x%4]+.5)/16-.5)*dither*64;
        const graded = [0,1,2].map(channel => {
          const average = neighbors.length ? neighbors.reduce((sum,n) => sum+input[n+channel],0)/neighbors.length : input[i+channel];
          const sharp = input[i+channel] + (input[i+channel]-average) * outline * .6;
          const saturated = neon ? lum+(sharp-lum)*1.2 : sharp;
          return clamp((saturated-128)*contrast+128-edge+noise);
        });
        if (neon) {
          const shadow = Math.max(0,1-lum/125);
          graded[0] = clamp(graded[0]-shadow*7);
          graded[2] = clamp(graded[2]+shadow*11);
        }
        let chosen = graded;
        if (palette !== 'original') {
          let best = Infinity;
          for (const color of colors) {
            const redMean = (graded[0]+color[0])/2;
            const distance = (2+redMean/256)*(graded[0]-color[0])**2 + 4*(graded[1]-color[1])**2 + (2+(255-redMean)/256)*(graded[2]-color[2])**2;
            if (distance < best) { best=distance; chosen=color; }
          }
        }
        output[i]=chosen[0]; output[i+1]=chosen[1]; output[i+2]=chosen[2];
      }
    }
    return output;
  }
  const engine = {palettes, process};
  if (typeof module !== 'undefined' && module.exports) module.exports = engine;
  else root.PikselEngine = engine;
})(typeof globalThis !== 'undefined' ? globalThis : this);
