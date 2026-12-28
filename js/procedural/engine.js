/**
 * ProceduralEngine
 * Now featuring live parameter controls and an improved export system.
 */
class ProceduralEngine {
    constructor(width, height, containerId) {
        this.width = width;
        this.height = height;
        this.containerId = containerId;
        this.activeSketch = null;
        
        // Default Parameters
        this.params = {
            color: '#ff9900',
            speed: 1.0,
            particleCount: 50,
            gravity: 0.2
        };
    }

    init(effectClass) {
        if (this.activeSketch) this.activeSketch.remove();
        
        this.activeSketch = new p5((p) => {
            p.setup = () => {
                p.createCanvas(this.width, this.height);
                if (effectClass.setup) effectClass.setup(p, this.params);
            };
            p.draw = () => {
                p.clear();
                p.loop(); // Ensure loop is active
                if (effectClass.draw) effectClass.draw(p, this.params);
                
                // Synchronized export inside draw loop
                if (this.isRecording) {
                    p.saveCanvas(`${this.exportPrefix}_${String(this.recordFrame).padStart(3, '0')}`, 'png');
                    this.recordFrame++;
                    if (this.recordFrame >= this.totalFrames) {
                        this.isRecording = false;
                    }
                }
            };
            p.mousePressed = () => {
                if (effectClass.onTrigger) effectClass.onTrigger(p, p.mouseX, p.mouseY, this.params);
            };
        }, this.containerId);
    }

    updateParam(key, value) {
        this.params[key] = parseFloat(value);
    }

    exportSequence(prefix, totalFrames) {
        this.exportPrefix = prefix;
        this.totalFrames = totalFrames;
        this.recordFrame = 0;
        this.isRecording = true;
    }
}
