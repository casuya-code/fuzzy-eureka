/**
 * RigBridge
 * Bridges procedural effects to specific rig joints.
 */
const RigBridge = {
    // Call this inside your rig loop to update the effect position
    updateEffectToJoint(effect, rigLayerIndex, jointName, frame) {
        // Access rigPoseFor from the global scope/engine
        const pose = (typeof rigPoseFor === 'function') ? rigPoseFor(frame, rigLayerIndex) : null;
        if (pose && pose.j && pose.j[jointName]) {
            const joint = pose.j[jointName];
            effect.lastPos = { x: joint.x, y: joint.y };
        }
    }
};
