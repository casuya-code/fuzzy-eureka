/**
 * LightningEffect (Persistent)
 * Stores bolt data to allow for continuous rendering.
 */
const LightningEffect = {
    bolts: [],
    onTrigger(p, x, y, params) {
        this.bolts.push({x, y, life: 10});
    },
    draw(p, params) {
        // Use lastPos if available
        const origin = this.lastPos || { x: p.width / 2, y: p.height / 2 };
        p.stroke(200, 200, 255);
        p.strokeWeight(2);
        for (let b of this.bolts) {
            p.line(b.x || origin.x, b.y || origin.y, (b.x || origin.x) + p.random(-20, 20), (b.y || origin.y) + 50);
            b.life--;
        }
        this.bolts = this.bolts.filter(b => b.life > 0);
    }
};
