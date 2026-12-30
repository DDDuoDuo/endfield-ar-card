"""Build the MindAR 1.2.5 runtime from the pinned, self-hosted distribution.
Run with esbuild 0.28.2 on PATH. The Three bridge supplies the video and filters poses.
"""
from pathlib import Path
import subprocess

root = Path(__file__).resolve().parents[1]
if root.name == 'endfield-ar-card-demo':
    root = root.parent / 'endfield-ar-card-deploy'
src = subprocess.check_output(['git', 'show', '21775dcec70e82ee86d35076832bc71040c23d56:vendor/controller-mGt1s8dJ.js'], cwd=root).decode()
# Tracker-only entry point, no TensorFlow re-export or compile-time worker.
src = src[:src.rindex('\nexport {')] + '\nexport { QQ as Controller };\n'
src = src[src.index('\n')+1:]
src = src[:src.index('class DY extends LY')] + src[src.index('class FY {'):]
src = src.replace('new DY().importData(t)', 'new LY().importData(t)')
# Avoid truncation when round-tripping reference feature coordinates.
src = src.replace('* markerScale);', '* markerScale + 0.5);')
# Bilinear sampling on the warped target avoids whole input pixel jumps.
start = src.index('ux = floor(ux * oneOverUz')
end = src.index('setOutput(getPixel(int(uy), int(ux)));', start)
src = src[:start] + '''ux *= oneOverUz;
              uy *= oneOverUz;
              int ix = int(floor(ux));
              int iy = int(floor(uy));
              if (ix < 0 || iy < 0 || ix >= ${e.shape[1]-1} || iy >= ${e.shape[0]-1}) {
                setOutput(0.);
              } else {
                setOutput(mix(mix(getPixel(iy,ix),getPixel(iy,ix+1),fract(ux)),
                              mix(getPixel(iy+1,ix),getPixel(iy+1,ix+1),fract(ux)),fract(uy)));
              }''' + src[end+len('setOutput(getPixel(int(uy), int(ux)));'):]
# Refine the NCC peak on each axis using the already-computed 3 adjacent scores.
src = src.replace('["featurePoints", "markerProperties", "maxIndex"]', '["featurePoints", "markerProperties", "maxIndex", "scores"]')
src = src.replace('f[1], [t, s, g]', 'f[1], [t, s, g, m]')
start = src.index('int searchLocationIndex = maxIndex')
end = src.index('\n\t  }\n\t`',start)
src = src[:start] + '''int axis = coords[1];
            int stepSize = axis == 0 ? 1 : ${u};
            int peak = axis == 0 ? imod(maxIndex, ${u}) : maxIndex / ${u};
            float delta = 0.;
            if (peak > 0 && peak < ${u-1}) {
              float a = getScores(featureIndex, maxIndex-stepSize);
              float b = getScores(featureIndex, maxIndex);
              float c = getScores(featureIndex, maxIndex+stepSize);
              float curvature = 2. * b - a - c;
              if (a >= -1. && c >= -1. && curvature > 0.0001)
                delta = clamp(0.5 * (c-a) / curvature, -0.5, 0.5);
            }
            setOutput(getFeaturePoints(featureIndex, axis) + (float(peak-${l})+delta) / markerScale);''' + src[end:]
# Scale to the actual processing surface, including when the video turns.
src = src.replace('t.width === this.height && t.height === this.width', 'this.width !== this.height && t.width === this.height && t.height === this.width')
src = src.replace('e.drawImage(t, -t.width / 2, -t.height / 2)', 'e.drawImage(t, -t.width / 2, -t.height / 2, t.width, t.height)')
src = src.replace('t.width === this.inputHeight && t.height === this.inputWidth', 'this.inputWidth !== this.inputHeight && t.width === this.inputHeight && t.height === this.inputWidth')
src = src.replace('filter: new WC({ minCutOff: this.filterMinCF, beta: this.filterBeta })','')
src = src.replace(', i.filter.reset()', '')
src = src.replace('i.trackingMatrix = i.filter.filter(Date.now(), a);', 'if (!i.isTracking) continue; i.trackingMatrix = a;')
src = src.replace('await rd.nextFrame();','await nextVideoFrame;')
src = src.replace('for (; this.processingVideo; ) {','for (; this.processingVideo; ) {\n        if (t.readyState < 2) { await rd.nextFrame(); continue; }\n        const nextVideoFrame = t.requestVideoFrameCallback ? new Promise(resolve => t.requestVideoFrameCallback(resolve)) : rd.nextFrame();')
# Keep failed worker/WebGL initialization on the same error path as failed asset loads.
src = src.replace('    })();\n  }\n  stopProcessVideo()', '    })().catch(error => this.onUpdate({ type: "error", error }));\n  }\n  stopProcessVideo()')
src = src.replace('this.inputHeight / 2 / Math.tan(h / 2)', 'Math.min(this.inputWidth, this.inputHeight) / 2 / Math.tan(h / 2)')
subprocess.run(['esbuild', '--bundle', '--packages=external', '--minify', '--format=esm', '--target=es2020',
                '--banner:js=/*! MindAR 1.2.5 (MIT), TensorFlow.js (Apache-2.0). See build_tracker.py for changes. */',
                '--outfile=vendor/tracker.js'], input=src.encode(), cwd=root, check=True)
# esbuild preserves trailing blanks in the embedded GLSL templates.
bundle = root / "vendor/tracker.js"
bundle.write_text("\n".join(line.rstrip(" \t") for line in bundle.read_text().split("\n")))
