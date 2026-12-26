/* Variable-Width Art-Brush Library & Procedural Stroke Engine (Beyond Basic Vectors) */
(function(){
  const ART_BRUSHES = {
    calligraphy: { name: 'Calligraphy Taper', angle: 45, ratio: 0.3, taperStart: 0.2, taperEnd: 0.2 },
    chisel: { name: 'Chisel Marker', angle: 30, ratio: 0.5, taperStart: 0.05, taperEnd: 0.05 },
    inkSplash: { name: 'Ink Splash', angle: 0, ratio: 0.8, noise: 0.25, taperStart: 0.1, taperEnd: 0.3 },
    neonGlow: { name: 'Neon Streak', angle: 0, ratio: 1.0, glow: 15, taperStart: 0.15, taperEnd: 0.15 },
    doubleLine: { name: 'Double Parallel', angle: 90, ratio: 0.9, double: true, gap: 6 }
  };

  function applyArtBrushToStroke(stroke, brushKey){
    const def = ART_BRUSHES[brushKey] || ART_BRUSHES.calligraphy;
    if(!stroke || !Array.isArray(stroke.p)) return stroke;
    stroke.artBrush = brushKey;
    const pts = stroke.p;
    const n = pts.length;
    stroke.widths = pts.map((pt, i)=>{
      const t = i / Math.max(1, n - 1);
      let w = pt[2] != null ? pt[2] : 0.6;
      if(t < def.taperStart) w *= (t / Math.max(0.01, def.taperStart));
      else if(t > (1 - def.taperEnd)) w *= ((1 - t) / Math.max(0.01, def.taperEnd));
      if(def.noise) w *= (1 + (Math.random() - 0.5) * def.noise);
      return Math.max(0.5, +(w * 2).toFixed(2));
    });
    return stroke;
  }

  window.AvaArtBrushes = {
    brushes: ART_BRUSHES,
    apply: applyArtBrushToStroke
  };
})();
