/* AvA Action FX & Impact Generator (Speed lines, shockwaves, slashes, energy auras) */
(function(){
  function drawSpeedLines(ctx, cx, cy, count, radius, color){
    ctx.save();
    ctx.strokeStyle = color || 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 2;
    for(let i=0; i<(count||12); i++){
      const ang = (i / (count||12)) * Math.PI * 2 + Math.random() * 0.1;
      const r0 = radius * 0.6 + Math.random() * (radius * 0.2);
      const r1 = radius + Math.random() * (radius * 0.4);
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang)*r0, cy + Math.sin(ang)*r0);
      ctx.lineTo(cx + Math.cos(ang)*r1, cy + Math.sin(ang)*r1);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawImpactShockwave(ctx, x, y, radius, color){
    ctx.save();
    ctx.strokeStyle = color || '#ffd166';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x, y, Math.max(1, radius), 0, Math.PI*2);
    ctx.stroke();
    // inner ring
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x, y, Math.max(1, radius * 0.7), 0, Math.PI*2);
    ctx.stroke();
    ctx.restore();
  }

  function drawSlashArc(ctx, x, y, angle, radius, color){
    ctx.save();
    ctx.strokeStyle = color || '#7df9ff';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(x, y, radius, angle - 0.8, angle + 0.8);
    ctx.stroke();
    ctx.restore();
  }

  window.AvAActionFX = {
    speedLines: drawSpeedLines,
    shockwave: drawImpactShockwave,
    slash: drawSlashArc
  };
})();
