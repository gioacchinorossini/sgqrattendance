import { NextResponse, type NextRequest } from 'next/server';
import { attendanceBackgroundLimit, attendanceBackgroundTypes } from '@/lib/attendance-background';
import { readAttendanceBackgroundImage, saveAttendanceBackground } from '@/lib/data/attendance-background';
import { ApiError, fail } from '@/lib/data/shared';
import { getSession } from '@/lib/session';

const tooLarge = 'Choose an image up to 5 MB.';
const invalidImage = 'Choose a valid JPEG, PNG, or WebP image of up to 20 megapixels.';

async function readUpload(request: NextRequest) {
  if (Number(request.headers.get('content-length')) > attendanceBackgroundLimit) fail(413, tooLarge);
  const reader = request.body?.getReader();
  if (!reader) fail(400, invalidImage);

  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > attendanceBackgroundLimit) {
        void reader.cancel().catch(() => undefined);
        fail(413, tooLarge);
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  return Buffer.concat(chunks, size);
}

export async function GET(request: NextRequest) {
  const version = request.nextUrl.searchParams.get('v');
  if (!version || !/^[a-f0-9]{64}$/.test(version)) return new Response(null, { status: 404 });
  const image = await readAttendanceBackgroundImage(version);
  if (!image) return new Response(null, { status: 404, headers: { 'Cache-Control': 'no-store' } });
  return new Response(new Uint8Array(image), { headers: {
    'Content-Type': 'image/webp',
    'Cache-Control': 'public, max-age=31536000, immutable',
    'X-Content-Type-Options': 'nosniff',
  } });
}

export async function PUT(request: NextRequest) {
  try {
    const origin = request.headers.get('origin');
    if (origin && URL.parse(origin)?.host !== request.headers.get('host')) fail(403, 'Origin does not match this application.');
    if ((await getSession())?.role !== 'admin') fail(403, 'Administrator privileges required.');
    const type = request.headers.get('content-type');
    if (!type || !attendanceBackgroundTypes.includes(type)) fail(415, invalidImage);

    const input = await readUpload(request);
    const { default: sharp } = await import('sharp');
    const image = sharp(input, { limitInputPixels: 20_000_000 });
    const { format } = await image.metadata().catch(() => fail(400, invalidImage));
    if (format !== 'jpeg' && format !== 'png' && format !== 'webp') fail(415, invalidImage);
    const output = await image
      .rotate().resize({ width: 1920, height: 1920, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 85 }).toBuffer().catch(() => fail(400, invalidImage));
    return NextResponse.json({ url: await saveAttendanceBackground(output) });
  } catch (error) {
    if (error instanceof ApiError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error('Unable to upload attendance background', error instanceof Error ? error.name : 'Unknown error');
    return NextResponse.json({ error: 'Unable to save the background. Try again.' }, { status: 503 });
  }
}
