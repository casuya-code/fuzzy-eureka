/**
 * ProceduralEngine
 * A core manager for generating p5.js effects for Flipbook Studio.
 */
class ProceduralEngine {
    constructor(width, height) {
        this.width = width;
        this.height = height;
        this.activeSketch = null;
    }

    init(containerId, effectClass) {
        // Cleanup existing if necessary
        if (this.activeSketch) this.activeSketch.remove();

        this.activeSketch = new p5((p) => {
            p.setup = () => {
                p.createCanvas(this.width, this.height);
                effectClass.setup(p);
            };
            p.draw = () => {
                effectClass.draw(p);
            };
        }, containerId);
    }

    exportSequence(prefix, totalFrames) {
        let frameCount = 0;
        const interval = setInterval(() => {
            if (frameCount >= totalFrames) {
                clearInterval(interval);
                console.log("Export complete.");
                return;
            }
            this.activeSketch.saveCanvas(`${prefix}_${String(frameCount).padStart(3, '0')}`, 'png');
            frameCount++;
        }, 1000 / 30); // 30 FPS
    }
}
