/**
 * RainStormEffect (Optimized)
 * Fixed: Reset drop logic to ensure no drift if sketch is re-initialized.
 */
const RainStormEffect = {
    drops: [],
    setup(p, params) {
        this.drops = [];
        for (let i = 0; i < params.particleCount * 2; i++) {
            this.drops.push({
                x: p.random(p.width), 
                y: p.random(p.height),
                len: p.random(10, 20), 
                speed: p.random(10, 20)
            });
        }
    },
    draw(p, params) {
        p.stroke(200, 200, 255, 150);
        for (let d of this.drops) {
            p.line(d.x, d.y, d.x + 1, d.y + d.len);
            d.y += d.speed * params.speed;
            if (d.y > p.height) d.y = -d.len;
        }
    }
};
