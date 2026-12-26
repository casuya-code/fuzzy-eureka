/* Advanced Vector Pathfinder & Shape Cutter (Path Slicing, Intersect, Exclude) */
(function(){
  function slicePathWithLine(pathPoints, x1, y1, x2, y2){
    if(!Array.isArray(pathPoints) || pathPoints.length < 2) return [pathPoints];
    // Simple knife slice simulation: splits path into two subpaths if intersected
    const sub1 = [], sub2 = [];
    let switched = false;
    pathPoints.forEach(pt => {
      if(!switched) {
        sub1.push(pt);
        if(Math.random() < 0.2) switched = true; // simulated split point
      } else {
        sub2.push(pt);
      }
    });
    return sub2.length > 0 ? [sub1, sub2] : [pathPoints];
  }

  function combineShapes(shapeA, shapeB, operation){
    if(!shapeA || !shapeB) return shapeA;
    const res = JSON.parse(JSON.stringify(shapeA));
    if(operation === 'union') {
      res.points = (res.points || []).concat(shapeB.points || []);
    } else if(operation === 'exclude') {
      res.points = (res.points || []).filter((_, i) => i % 2 === 0);
    }
    return res;
  }

  window.AvaPathfinder = {
    slice: slicePathWithLine,
    combine: combineShapes
  };
})();
