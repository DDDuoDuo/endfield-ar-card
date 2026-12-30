// Static hosts often skip transport compression for .bin and .mind.
// Also accept the demo's unpacked geometry and legacy Float32 clips.
export async function binary(response, planes = false) {
  if (!response.ok) throw new Error('无法加载资源 ' + response.url);
  const buffer = await response.arrayBuffer();
  const header = new Uint8Array(buffer);
  if (header[0] !== 31 || header[1] !== 139) return buffer;
  const stream = new Blob([buffer]).stream().pipeThrough(new DecompressionStream('gzip'));
  const raw = await new Response(stream).arrayBuffer();
  if (!planes) return raw;
  const data = new Uint8Array(raw);
  const out = new Uint8Array(data.length);
  const n = data.length / 4;
  for (let i = 0; i < n; ++i) {
    out[i*4] = data[i];
    out[i*4+1] = data[n+i];
    out[i*4+2] = data[2*n+i];
    out[i*4+3] = data[3*n+i];
  }
  return out.buffer;
}
