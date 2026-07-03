import RNFS from 'react-native-fs';
import ImageResizer from '@bam.tech/react-native-image-resizer';
import {Tensor} from 'onnxruntime-react-native';
import jpeg from 'jpeg-js';
import {Buffer} from 'buffer';

// ImageNet normalization constants — update if your model used a different scheme.
const MEAN = [0.485, 0.456, 0.406];
const STD = [0.229, 0.224, 0.225];

/**
 * Resize the image, decode JPEG pixels, normalize and return an ONNX tensor
 * in NCHW float32 format: [1, 3, targetHeight, targetWidth].
 *
 * If your model expects NHWC, swap the loop to write [pixel * 3 + channel].
 */
export async function preprocessImage(
  imagePath: string,
  targetHeight: number,
  targetWidth: number,
): Promise<Tensor> {
  const cleanUri = imagePath.startsWith('file://') ? imagePath : `file://${imagePath}`;

  // keepAspectRatio=false forces exact targetWidth×targetHeight output.
  // Without this, the resizer preserves aspect ratio (e.g. 168×224 for a 4:3
  // photo), causing out-of-bounds reads in the pixel loop → NaN tensor.
  const resized = await ImageResizer.createResizedImage(
    cleanUri,
    targetWidth,
    targetHeight,
    'JPEG',
    90,
    0,
    undefined,
    false,
  );

  const resizedPath = resized.uri.replace('file://', '');
  const base64 = await RNFS.readFile(resizedPath, 'base64');
  const buffer = Buffer.from(base64, 'base64');

  const decoded = jpeg.decode(buffer, {useTArray: true});
  const {data, width: decodedW, height: decodedH} = decoded;

  if (decodedW !== targetWidth || decodedH !== targetHeight) {
    console.warn(
      `[Preprocess] Decoded ${decodedW}×${decodedH} ≠ target ${targetWidth}×${targetHeight}. Using actual size.`,
    );
  }

  const pixels = decodedH * decodedW;
  const float32 = new Float32Array(3 * pixels);

  for (let i = 0; i < pixels; i++) {
    // Fallback to 0 guards against any remaining out-of-bounds access.
    const r = (data[i * 4] ?? 0) / 255;
    const g = (data[i * 4 + 1] ?? 0) / 255;
    const b = (data[i * 4 + 2] ?? 0) / 255;

    float32[i] = (r - MEAN[0]) / STD[0];
    float32[pixels + i] = (g - MEAN[1]) / STD[1];
    float32[2 * pixels + i] = (b - MEAN[2]) / STD[2];
  }

  await RNFS.unlink(resizedPath).catch(() => {});

  return new Tensor('float32', float32, [1, 3, decodedH, decodedW]);
}
