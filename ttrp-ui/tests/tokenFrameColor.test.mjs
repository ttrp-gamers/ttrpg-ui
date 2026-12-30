import assert from "node:assert/strict";
import test from "node:test";
import { getContrastingTokenFrameColor } from "../src/pages/map/helper/tokenFrameColor.js";

function imageContext(color) {
  return {
    getImageData(x, y, width, height) {
      const data = new Uint8ClampedArray(width * height * 4);
      for (let index = 0; index < data.length; index += 4) {
        data[index] = color[0];
        data[index + 1] = color[1];
        data[index + 2] = color[2];
        data[index + 3] = 255;
      }
      return { data, width, height };
    },
  };
}

test("token frame is light over a dark map background", () => {
  assert.equal(
    getContrastingTokenFrameColor(imageContext([24, 32, 40]), 20, 20, 8),
    "#ffffff",
  );
});

test("token frame is dark over a light map background", () => {
  assert.equal(
    getContrastingTokenFrameColor(imageContext([230, 220, 200]), 20, 20, 8),
    "#000000",
  );
});
