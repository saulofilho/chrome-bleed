// CHROME BLEED — the six loops.
// Every field here is a plain number or string so a later editor can change
// them live: motif picks the pattern, the rest are shader uniforms.
//
//   motif    dashes | columns | drips | hourglass | fan
//   aspect   [w, h]
//   row      pieces with the same row sit side by side
//   period   seconds per loop (seamless)
//   disp     smear length: how far the colour gradient stretches
//   dens     pattern density (rows, columns, wedges… depends on motif)
//   warp     amount of bend / swirl / tearing
//   size     circle radius (fan only)
//   white    0..1, how much fully-covered signal burns to white
//   palette  key in PALETTES
//   flip     true reverses the ramp (warm side first)
//   seed     changes the random layout

// Ten evenly spaced stops, cold end first. 'bleed' is sampled from the
// reference loops: navy, electric blue, cyan, mint, lime, yellow, orange,
// red, dark brown.
window.PALETTES = {
  bleed:   ['#04052a', '#0b2ad8', '#2f6bff', '#55c4ff', '#a8ffe0', '#d9ff8c', '#ffd23a', '#ff8a1f', '#d4320a', '#300600'],
  ember:   ['#0a0010', '#3a0a6e', '#8a1f9e', '#e0337a', '#ff6a3a', '#ffa82e', '#ffe066', '#fff3c4', '#ffd0a0', '#401000'],
  phosphor:['#000a04', '#003a1c', '#00804a', '#22d07a', '#9cff9c', '#e8ffd0', '#9cff9c', '#22d07a', '#006038', '#000a04'],
};

window.PIECES = [
  { id: 'tracking', title: 'Tracking', motif: 'dashes',    aspect: [16, 9], row: 0, period: 10, disp: 0.10, dens: 30, warp: 1.0, size: 0,    white: 0.15, palette: 'bleed', flip: false, seed: 1.3 },
  { id: 'macro',    title: 'Macro',    motif: 'columns',   aspect: [9, 16], row: 1, period: 10, disp: 0.10, dens: 9,  warp: 1.0, size: 0,    white: 0.0,  palette: 'bleed', flip: false, seed: 2.1 },
  { id: 'micro',    title: 'Micro',    motif: 'drips',     aspect: [9, 16], row: 1, period: 10, disp: 0.09, dens: 12, warp: 1.0, size: 0,    white: 0.0,  palette: 'bleed', flip: false, seed: 3.7 },
  { id: 'cramp',    title: 'Cramp',    motif: 'hourglass', aspect: [9, 16], row: 1, period: 10, disp: 0.09, dens: 9,  warp: 1.0, size: 0,    white: 0.0,  palette: 'bleed', flip: false, seed: 4.2 },
  { id: 'fan',      title: 'Fan',      motif: 'fan',       aspect: [4, 5],  row: 2, period: 20, disp: 0.05, dens: 22, warp: 1.4, size: 0.36, white: 0.55, palette: 'bleed', flip: false, seed: 5.9 },
  { id: 'star',     title: 'Star',     motif: 'fan',       aspect: [4, 5],  row: 2, period: 16, disp: 0.05, dens: 12, warp: 0.0, size: 0.17, white: 0.45,  palette: 'bleed', flip: false, seed: 6.4 },
];
