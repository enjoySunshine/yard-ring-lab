import assert from "node:assert";
import {it} from "vitest";
import {contours} from "d3-contour";
import area from "../src/area.js";

// 7 columns x 7 rows. Most posts are height 1; the 3x3 block at x,y = 2..4 is
// special: its eight outer posts are height 9 and its center (3,3) is height 0.
const values = [];
for (let y = 0; y < 7; ++y) {
  for (let x = 0; x < 7; ++x) {
    const inRing = x >= 2 && x <= 4 && y >= 2 && y <= 4;
    values.push(inRing ? (x === 3 && y === 3 ? 0 : 9) : 1);
  }
}

const feature = contours().size([7, 7]).thresholds([5])(values)[0];
const [outer, courtyard] = feature.coordinates[0];

// d3-contour's shoelace sum is twice the signed geometric area.
const geometricArea = ring => Math.abs(area(ring)) / 2;
const outerArea = geometricArea(outer);
const courtyardArea = geometricArea(courtyard);
const walkableArea = outerArea - courtyardArea;

it("yard ring keeps height 0 at 3,3 so the courtyard survives the level-5 cut", () => {
  assert.deepStrictEqual(values.reduce((h, d, i) => (h[`${i % 7},${Math.floor(i / 7)}`] = d, h), {}), {
    "0,0": 1, "1,0": 1, "2,0": 1, "3,0": 1, "4,0": 1, "5,0": 1, "6,0": 1,
    "0,1": 1, "1,1": 1, "2,1": 1, "3,1": 1, "4,1": 1, "5,1": 1, "6,1": 1,
    "0,2": 1, "1,2": 1, "2,2": 9, "3,2": 9, "4,2": 9, "5,2": 1, "6,2": 1,
    "0,3": 1, "1,3": 1, "2,3": 9, "3,3": 0, "4,3": 9, "5,3": 1, "6,3": 1,
    "0,4": 1, "1,4": 1, "2,4": 9, "3,4": 9, "4,4": 9, "5,4": 1, "6,4": 1,
    "0,5": 1, "1,5": 1, "2,5": 1, "3,5": 1, "4,5": 1, "5,5": 1, "6,5": 1,
    "0,6": 1, "1,6": 1, "2,6": 1, "3,6": 1, "4,6": 1, "5,6": 1, "6,6": 1
  });
});

it("yard ring has one polygon with two rings (outer ground and courtyard)", () => {
  assert.deepStrictEqual(feature.coordinates.length, 1);
  assert.deepStrictEqual(feature.coordinates[0].length, 2);
  assert.strictEqual(area(outer), 17); // counterclockwise, positive
  assert.strictEqual(courtyardArea.toFixed(4), "0.6173"); // matching clockwise hole
  assert.strictEqual(outerArea - courtyardArea, walkableArea);
});

it("yard ring records outer 8.5000, courtyard 0.6173, walkable 7.8827", () => {
  assert.strictEqual(outerArea.toFixed(4), "8.5000");
  assert.strictEqual(courtyardArea.toFixed(4), "0.6173");
  assert.strictEqual(walkableArea.toFixed(4), "7.8827");
  assert.strictEqual(walkableArea.toFixed(4), (outerArea - courtyardArea).toFixed(4));
});

it("yard ring outer boundary folds at the posts' outer sides, x/y = 2 and 5", () => {
  // The cut runs along the outer sides of the eight 9s, so every outer-ring
  // point lies on x = 2, x = 5, y = 2 or y = 5; the mid-folds reach 2.5 and 4.5.
  for (const [x, y] of outer) {
    assert(x === 2 || x === 5 || y === 2 || y === 5);
    assert(x >= 2 && x <= 5 && y >= 2 && y <= 5);
  }
  // The ring is closed, so skip the repeated last point.
  const folds = outer.slice(0, -1).filter(([x, y]) => x === 2.5 || x === 4.5 || y === 2.5 || y === 4.5);
  assert.deepStrictEqual(folds.map(([x, y]) => [x, y]), [
    [5, 4.5], [5, 2.5], [4.5, 2], [2.5, 2],
    [2, 2.5], [2, 4.5], [2.5, 5], [4.5, 5]
  ]);
  // The ring runs counterclockwise: along x = 5 upward, then y = 5, then x = 2
  // downward, then y = 2 back to the start.
  assert.deepStrictEqual(outer, [
    [5, 4.5], [5, 3.5], [5, 2.5], [4.5, 2], [3.5, 2], [2.5, 2], [2, 2.5],
    [2, 3.5], [2, 4.5], [2.5, 5], [3.5, 5], [4.5, 5], [5, 4.5]
  ]);
});

it("yard ring courtyard is the four-corner diamond around 3,3", () => {
  assert.deepStrictEqual(courtyard, [
    [3.5, 4.055555555555555],
    [2.9444444444444446, 3.5],
    [3.5, 2.9444444444444446],
    [4.055555555555555, 3.5],
    [3.5, 4.055555555555555]
  ]);
  // Its corners stay inside the outer ring's 2.5..4.5 folds; they never touch
  // the outer x/y = 2 and 5 sides.
  for (const [x, y] of courtyard) {
    assert(x > 2.5 && x < 4.5 && y > 2.5 && y < 4.5);
  }
});

it("yard ring walkable area is the outer ground minus the courtyard, not the unchecked ring", () => {
  assert.strictEqual((outerArea - 1).toFixed(4), "7.5000"); // the whole-cell mistake
  assert.notStrictEqual(walkableArea.toFixed(4), "7.5000");
  assert.notStrictEqual(walkableArea.toFixed(4), "8.5000"); // courtyard never subtracted
});
