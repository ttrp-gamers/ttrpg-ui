const FRAME_DARK = "#000000";
const FRAME_LIGHT = "#ffffff";
const SAMPLE_COUNT = 32;
const SAMPLE_OFFSET = 3;

function linearize(channel) {
  return channel <= 0.04045
    ? channel / 12.92
    : ((channel + 0.055) / 1.055) ** 2.4;
}

export function getContrastingTokenFrameColor(context, centerX, centerY, radius) {
  if (!context || radius <= 0) return null;

  const sampleRadius = radius + SAMPLE_OFFSET;
  const x = Math.floor(centerX - sampleRadius);
  const y = Math.floor(centerY - sampleRadius);
  const size = Math.ceil(sampleRadius * 2 + 1);
  let pixels;

  try {
    pixels = context.getImageData(x, y, size, size);
  } catch (error) {
    if (error?.name !== "SecurityError") throw error;
    console.error("Unable to sample the map background for token frame contrast:", error);
    return null;
  }

  let totalLuminance = 0;
  let sampledPixels = 0;

  for (let index = 0; index < SAMPLE_COUNT; index++) {
    const angle = (index / SAMPLE_COUNT) * Math.PI * 2;
    const pixelX = Math.round(centerX + Math.cos(angle) * sampleRadius) - x;
    const pixelY = Math.round(centerY + Math.sin(angle) * sampleRadius) - y;
    const pixelIndex = (pixelY * pixels.width + pixelX) * 4;
    const alpha = pixels.data[pixelIndex + 3] / 255;
    if (alpha === 0) continue;

    const red = (pixels.data[pixelIndex] * alpha + 240 * (1 - alpha)) / 255;
    const green = (pixels.data[pixelIndex + 1] * alpha + 240 * (1 - alpha)) / 255;
    const blue = (pixels.data[pixelIndex + 2] * alpha + 240 * (1 - alpha)) / 255;
    totalLuminance +=
      0.2126 * linearize(red) +
      0.7152 * linearize(green) +
      0.0722 * linearize(blue);
    sampledPixels++;
  }

  if (sampledPixels === 0) return null;

  const averageLuminance = totalLuminance / sampledPixels;
  return averageLuminance > 0.179 ? FRAME_DARK : FRAME_LIGHT;
}
