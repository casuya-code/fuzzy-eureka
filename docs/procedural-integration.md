# Procedural Asset Generation Pipeline

## Adding New Effects
To add a new procedural effect to the suite:

1.  **Define the effect**: Create a new file in the appropriate directory (`js/procedural/effects/combat/`, `energy/`, `environment/`, or `audio/`).
2.  **Follow the Interface**:
    ```javascript
    const MyEffect = {
        setup(p, params) { /* Initialize arrays, variables */ },
        onTrigger(p, x, y, params) { /* Optional: handle user input */ },
        draw(p, params) { /* Main render loop using params.speed/particleCount */ }
    };
    ```
3.  **Register**: Import your script in `procedural-suite.html` and add a `<button>` to the control panel.

## Best Practices
- **Persistence**: Always store state in the effect object (e.g., `this.particles = []`), not in global variables.
- **Resilience**: Use `const origin = this.lastPos || { x: p.width/2, y: p.height/2 };` to ensure effects work both when attached to rigs and when triggered independently.
- **Cleanup**: Always reset arrays in the `setup()` method to prevent state leak when switching effects.
- **Syncing**: Use `params.speed` to scale velocities and `params.particleCount` to manage emission rates, ensuring visual consistency across the suite.

## Testing & Quality Assurance
Run these checks before committing new FX:
1.  **Context Leak Check**: Open `procedural-suite.html`, switch between all effects 5 times. If the browser memory footprint doesn't explode, the `remove()` logic is working.
2.  **Export Consistency**: Hit the "Export" button on a new effect. Verify that exactly 30 frames were created in your Downloads folder without visual glitches.
3.  **Rig-Joint Test**: In your development environment, manually inject a `lastPos` object into the effect and verify it tracks correctly with the `RigBridge`.
