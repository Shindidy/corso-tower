'use strict';
const $ = s => document.querySelector(s), body = document.body;
const stage = $('#stage'), cv = $('#gl'), tip = $('#tip'), track = $('#track'), room = $('#room'), pan = $('#pan'), vid = $('#vid'), pop = $('#pop');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };

/* ---------- words ---------- */
document.documentElement.lang = LANG; document.documentElement.dir = T.dir;
document.querySelectorAll('[data-t]').forEach(e => { e.textContent = T[e.dataset.t]; });
for (const [q, k] of [['#gl', 'turn'], ['#track', 'wipe'], ['#lamp', 'lamp'], ['#back', 'shut'], ['#shut', 'shut'], ['#mute', 'sound'], ['#vol', 'volume']]) $(q).setAttribute('aria-label', T[k]);

/* ---------- places that open ----------
   xy = on the picture (2000 x 1125 units; none where the picture does not show it). The place on the drawing is in m/tower.json.
   models = its 3D views, films = for each of its models in turn, the scenes inside [clip, where the view starts, where it ends: 0 left, 1 right].
   On a tall screen the camera travels across the frame while the clip moves in, and rests on the people or the window; a finger can take over.
   Only types with approved pictures of that very type have scenes. */
const SPOTS = [
  { id: 'lobby', models: ['lobby-3d2'], films: [[['lobby', 0.22, 0.76]]] },
  { id: 'gym', xy: [1307, 818], models: ['gym-3d'], films: [[['gym', 0.22, 0.74]]] },
  { id: 'studio', xy: [1031, 534], models: ['sta', 'stb', 'stc'], films: [[['studio2', 0.25, 0.78]]] },
  { id: 'one', xy: [898, 452], models: ['1a', '1b', '1c'], films: [[['cups', 0.28, 0.76], ['living', 0.78, 0.24], ['bed', 0.24, 0.78], ['bath', 0.80, 0.32]]] },
  { id: 'two', xy: [1198, 469], models: ['2a', '2b', '2c'], films: [] },
  { id: 'pool', xy: [833, 713], models: ['pool-3d'], films: [[['pool', 0.24, 0.78]]] },
  { id: 'poolLobby', xy: [1095, 652], models: [], films: [[['poollobby', 0.36, 0.70], ['poolmeet', 0.30, 0.62]]] },
  { id: 'play', xy: [1180, 692], models: [], films: [[['play', 0.30, 0.66]]] },
  { id: 'lounge', xy: [1234, 760], models: ['lounge-3d'], films: [[['lounge', 0.24, 0.78]]] },
  { id: 'large', xy: [1299, 333], models: ['la', 'lb'], films: [[['dining', 0.22, 0.76], ['birthday', 0.20, 0.74], ['dusk', 0.22, 0.78]]] },
  { id: 'shopsWest', xy: [1346, 951], models: [], films: [[['shopswest', .28, .70]]] },
  { id: 'shopsSouth', models: [], films: [[['shopssouth', .17, .53]]] },
  { id: 'shopsEast', models: [], films: [[['shopseast4', .5]]] }
].filter(s => s.models.length || s.films.length);
const scenes = (s, t) => s.films[t] || [];

/* ---------- state ---------- */
let W = 1, H = 1, dpr = 1, view = null, set = '', gl, pic, fill, wire, tower = null, tex = {}, bound = [], vaoP, vaoF, vaoW;
let cut = 1, cutTo = 1;                 // 0 = all drawing, 1 = all render
let yaw = 0, yawV = 0, pitch = 0, zoom = 1; // the drawing turns; at 0,0,1 it lies exactly on the picture
let night = 0, nightTo = 0, grow = calm ? 1 : 0, opened = null, inRoom = null, dirty = true;

/* ---------- graphics ---------- */
const V1 = `#version 300 es
in vec2 a;out vec2 v;void main(){v=a*.5+.5;v.y=1.-v.y;gl_Position=vec4(a,0.,1.);}`;
const F1 = `#version 300 es
precision highp float;in vec2 v;out vec4 o;uniform sampler2D N,D,L,Z,O,A,B;uniform vec4 R,C;uniform float night;
float s(float a,float b){return smoothstep(a,b,night);}
void main(){
  vec2 u=C.xy+v*C.zw,t=(u-R.xy)/R.zw;
  vec3 n=texture(N,t).rgb,d=texture(D,t).rgb,l=texture(L,t).rgb,z=texture(Z,t).rgb;
  if(night<=0.){o=vec4(d,1.);return;}
  float sky=step(.04,z.g)*step(z.g,.12)*smoothstep(735.,610.,u.y)*s(0.,.06)*(1.-s(.90,1.));
  if(sky>0.){vec2 e=vec2(560.,700.);vec2 p=(e+(u-e)*(1.-.30*night)-R.xy)/R.zw,q=(e+(u-e)*(1.+.30*(1.-night))-R.xy)/R.zw;
    d=mix(d,texture(A,p).rgb,sky);n=mix(n,texture(B,1.-abs(1.-mod(q,2.))).rgb,sky);}
  float low=s(.0,.20)*(1.-s(.30,.46)),shade=smoothstep(-160.,160.,u.y-mix(1200.,-250.,s(.04,.38)));
  d*=mix(vec3(1.),mix(vec3(1.13,.96,.80),vec3(.72,.74,.86),shade*step(z.g,.04)+shade*step(.12,z.g)),low);
  float day=1.-s(.06,.44),up=mix(1060.,20.,s(.34,.60)),street=s(.34,.42),full=s(.60,.92),apt=.25+.75*s(.42,1.);
  float run=.55+.9*pow(.5+.5*sin(u.x*.021-night*95.),3.);
  float home=step(.12,z.g),hour=smoothstep(z.g,z.g+.03,apt*1.05);
  n=mix(n,mix(texture(O,t).rgb,n*mix(run,1.,max(s(.80,1.),step(u.y,960.))),street),z.b);
  n*=mix(vec3(1.),vec3(1.75,1.5,1.2),home*hour*(1.-sky));
  float on=smoothstep(up-30.,up+30.,u.y);on=mix(max(on,z.r),max(hour,on*.6),home);
  vec3 c=mix(mix(n*.92,mix(d*vec3(.34,.37,.52),n,on),l.r),n,full*(1.-home*(1.-hour)*.4*(1.-s(.92,1.))));
  float quick=smoothstep(780.,900.,u.y);
  o=vec4(mix(c,d,mix(day,smoothstep(.44,.56,day),quick)*(1.-s(.02,.14)*z.r)),1.);
}`;
const HEAD = `#version 300 es
precision highp float;uniform mat4 M;uniform vec2 near;uniform vec3 S,B;
vec4 put(vec3 p){vec4 q=M*vec4(p*S.x+B,1.);q.z=(near.y+near.x)/(near.y-near.x)*q.w-2.*near.x*near.y/(near.y-near.x);return q;}`;
const V2 = HEAD + `
in vec4 p;out vec3 w;out float k;void main(){w=p.xyz*S.x+B;k=p.w;gl_Position=put(p.xyz);}`;
const F2 = `#version 300 es
precision highp float;in vec3 w;in float k;out vec4 o;
void main(){if(w.z<-.02)discard;vec3 n=normalize(cross(dFdx(w),dFdy(w)));int t=int(k+.5);
  float s=.5+.5*abs(dot(n,normalize(vec3(.35,.80,.48))));vec3 c=mix(vec3(.055,.180,.330),vec3(.130,.330,.530),s);
  if(t==1)c*=.74;                                   // glass
  if(t==2)c=mix(vec3(.34,.20,.12),vec3(.74,.47,.29),s); // the bronze line
  if(t==3)c=vec3(.93,.96,1.);                       // R. and the name
  if(t==4)c=vec3(.20,.52,.74);                      // water
  if(t==6)c=mix(vec3(.10,.30,.36),vec3(.16,.42,.46),s);
  if(t==5){vec2 q=vec2(abs(n.x)>abs(n.y)?w.y:w.x,w.z)/.30;q.x+=.5*step(.5,fract(q.y*.5));float f=length(fwidth(q)),d=length(fract(q)-.5);c=mix(c,c*1.55,smoothstep(.30+f,.30-f,d)*clamp(1.-f*1.1,0.,1.));}
  o=vec4(c,1.);}`;
const V3 = HEAD + `
uniform vec2 px,zr;uniform float dp,glow,grow;in vec2 c;in vec4 p,q;out float k;out float e;out float far;
void main(){vec4 a=put(p.xyz),b=put(q.xyz);k=p.w;
  float m=near.x;if(a.w<m||b.w<m){gl_Position=vec4(2.,2.,2.,1.);return;}
  if(glow>0.&&k<1.5){gl_Position=vec4(2.,2.,2.,1.);return;}
  float ord=clamp((p.z*S.x+B.z-zr.x)/(zr.y-zr.x),0.,1.)*.62+fract(sin(p.x*.013+p.y*.027+q.z*.011)*437.5)*.18+(k>1.5?.12:0.);b=mix(a,b,clamp((grow-ord)/.08,0.,1.));if(grow<=ord){gl_Position=vec4(2.,2.,2.,1.);return;}
  vec2 s=(b.xy/b.w-a.xy/a.w)*px;float l=length(s);vec2 d=l>1e-4?s/l:vec2(1.,0.),n=vec2(-d.y,d.x);
  float half_=glow>0.?glow*dp:(k>1.5?1.1:k>.5?.55:.34)*dp+.6;e=c.y*half_;
  vec4 g=mix(a,b,c.x);far=g.w;g.xy+=(n*c.y*half_+d*(c.x*2.-1.)*.3)/px*g.w;g.z-=.0009*g.w;gl_Position=g;}`;
const F3 = `#version 300 es
precision highp float;uniform float dp,mid,glow;uniform vec3 tap;in float k,e,far;out vec4 o;
void main(){float w=tap.z*exp(-dot(gl_FragCoord.xy-tap.xy,gl_FragCoord.xy-tap.xy)/(9000.*dp*dp));
  if(glow>0.){float x=1.-abs(e)/(glow*dp);o=vec4(vec3(1.,.62,.28),x*x*(.16+.75*w));return;}
  float h=(k>1.5?1.1:k>.5?.55:.34)*dp;float a=clamp(h+.5-abs(e),0.,1.);
  a*=k>1.5?1.:k>.5?.85:.42;a*=mix(1.,.45,clamp((far-mid)/70.,0.,1.));
  o=vec4(k>1.5?mix(vec3(1.,.76,.46),vec3(1.,.95,.84),w):vec3(.90,.96,1.),a);}`;
const FB = `#version 300 es
precision highp float;in vec2 v;out vec4 o;uniform vec4 C;uniform float px;
float g(vec2 u,float s){vec2 q=abs(fract(u/s-.5)-.5)*s/px;return clamp(1.-min(q.x,q.y),0.,1.);}
void main(){vec2 u=C.xy+v*C.zw;vec3 c=mix(vec3(.115,.310,.510),vec3(.065,.205,.370),smoothstep(.05,.90,distance(v,vec2(.5,.45))));
  c+=vec3(.55,.75,1.)*(g(u,125.)*.05+g(u,25.)*.022);o=vec4(c,1.);}`;
let grid;
function program(v, f, attrs) {
  const p = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) throw Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); }
  attrs.forEach((a, i) => gl.bindAttribLocation(p, i, a)); gl.linkProgram(p);
  const u = {}; for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0; i--;) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); }
  return { p, u };
}
const buffer = (data, t = gl.ARRAY_BUFFER) => { gl.bindBuffer(t, gl.createBuffer()); gl.bufferData(t, data, gl.STATIC_DRAW); };
function boot() {
  gl = cv.getContext('webgl2', { alpha: false, antialias: true, powerPreference: 'high-performance' }); if (!gl) return false;
  pic = program(V1, F1, ['a']); grid = program(V1, FB, ['a']); fill = program(V2, F2, ['p']); wire = program(V3, F3, ['c', 'p', 'q']);
  vaoP = gl.createVertexArray(); gl.bindVertexArray(vaoP); buffer(new Float32Array([-1, -1, 3, -1, -1, 3])); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.useProgram(pic.p); ['N', 'D', 'L', 'Z', 'O', 'A', 'B'].forEach((k, i) => gl.uniform1i(pic.u[k], i));
  if (tower) mesh(); return true;
}
function mesh() {                       // solid faces hide what is behind them; edges are drawn as fine quads
  const { vert, tri, line, bin } = tower; let o = 0;
  vaoF = gl.createVertexArray(); gl.bindVertexArray(vaoF); buffer(new Int16Array(bin, o, vert * 4)); o += vert * 8;
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.SHORT, false, 8, 0); buffer(new Uint32Array(bin, o, tri * 3), gl.ELEMENT_ARRAY_BUFFER); o += tri * 12;
  vaoW = gl.createVertexArray(); gl.bindVertexArray(vaoW); buffer(new Float32Array([0, -1, 1, -1, 0, 1, 1, 1])); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  buffer(new Int16Array(bin, o, line * 8)); for (const i of [1, 2]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.SHORT, false, 16, (i - 1) * 8); gl.vertexAttribDivisor(i, 1); }
  gl.bindVertexArray(null);
}
function upload(unit, img) {
  const t = gl.createTexture(), f = unit === 3 ? gl.NEAREST : gl.LINEAR; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
  for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, f], [gl.TEXTURE_MAG_FILTER, f]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  return t;
}

/* ---------- loading, with real progress ---------- */
async function grab(url, tick) {
  const r = await fetch(url); if (!r.ok) throw Error(url);
  if (!r.body || !r.body.getReader) { const b = await r.blob(); tick(b.size); return b; }
  const parts = [], rd = r.body.getReader();
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); tick(value.length); }
  return new Blob(parts, { type: url.endsWith('.mp4') ? 'video/mp4' : url.endsWith('.png') ? 'image/png' : url.endsWith('.webp') ? 'image/webp' : 'image/jpeg' });
}
const image = blob => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = URL.createObjectURL(blob); });
const SETS = { tall: { rect: [395, -604.2, 1200, 2132.8] }, wide: { rect: [0, 0, 2000, 1125] } };
let got = 0; const tick = n => { got += n; const b = $('#load b'); if (b) b.style.width = clamp(got / TOTAL) * 100 + '%'; };
async function loadSet(n) {
  if (!tex[n]) tex[n] = Promise.all([`night-${n}.jpg`, `day-${n}.jpg`, `light-${n}.jpg`, `zones-${n}.png`, `off-${n}.jpg`, `sky-day-${n}.jpg`, `sky-night-${n}.jpg`].map(k => grab('m/' + k, tick).then(image)));
  return tex[n];
}
async function packed() {                // the geometry travels as text, so every kind of link can load it
  const zip = !!window.DecompressionStream, t = await (await grab(zip ? 'm/tower-gz.json' : 'm/tower-raw.json', tick)).text(), s = atob(JSON.parse(t).d), u = new Uint8Array(s.length);
  for (let i = 0; i < u.length; i++) u[i] = s.charCodeAt(i);
  return zip ? new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : u.buffer;
}
async function loadTower() {
  const [j, b] = await Promise.all([fetch('m/tower-16.json').then(r => r.json()), packed()]);
  tower = { ...j, bin: b };
}
const files = {};
const model = m => files[m] || (files[m] = grab(`m/u-${m}.webp`, () => {}).then(b => URL.createObjectURL(b), () => `m/u-${m}.webp`));
const PLAIN = ['shopswest', 'shopssouth', 'shopseast4'];  // every other clip has a slower twin, -p, made for the travel
const UPRIGHT = ['shopswest', 'shopssouth', 'shopseast4'];           // made upright for phones, -u3, with the camera's own travel in it; a wide screen gets the wide clip
const upright = c => UPRIGHT.includes(c) && (innerHeight > innerWidth || c === 'shopseast4');  // the east side has no wide clip
const film = c => PLAIN.includes(c) ? c + (upright(c) ? '-u3' : '') : c + '-p';
const clip = c => { const n = film(c); return files['f' + n] || (files['f' + n] = grab(`m/v-${n}.mp4`, () => {}).then(b => (files['r' + n] = URL.createObjectURL(b)), () => {})); };

/* ---------- framing: the drawing and the picture share one frame ---------- */
function layout() {
  const r = stage.getBoundingClientRect(); W = r.width; H = r.height; dpr = Math.min(devicePixelRatio || 1, 2.5);
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  const n = W / H < .95 ? 'tall' : 'wide', R = SETS[n].rect; let w, h, x, y;
  if (n === 'tall') { w = Math.min(905, 2060 * W / H); h = w * H / W; x = clamp(995 - w / 2, R[0], R[0] + R[2] - w); y = clamp(470 - h * .455, R[1], R[1] + R[3] - h); }
  else { w = Math.min(2000, 1125 * W / H); h = w * H / W; if (h > 1125) { h = 1125; w = h * W / H; } x = clamp(1000 - w / 2, 0, 2000 - w); y = (1125 - h) * .45; }
  view = { x, y, w, h, R };
  if (set !== n) { set = n; bound = []; loadSet(n).then(im => { if (set === n) use(im); }); }
  dirty = true; placeRoom();
}
let held = [];
function use(im) { held.forEach(t => gl.deleteTexture(t)); held = bound = im.map((i, k) => upload(k, i)); dirty = true; }
const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
const move = (x, y, z) => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]);
function about([x, y, z], t) { const c = Math.cos(t), s = Math.sin(t), d = 1 - c; return new Float32Array([c + x * x * d, y * x * d + z * s, z * x * d - y * s, 0, x * y * d - z * s, c + y * y * d, z * y * d + x * s, 0, x * z * d + y * s, y * z * d - x * s, c + z * z * d, 0, 0, 0, 0, 1]); }
function turned() { const [x, y, z] = tower.pivot; return mul(mul(mul(move(x, y, z), about(tower.right, pitch)), about([0, 0, 1], yaw)), move(-x, -y, -z)); }
function lens() {                       // the camera of the approved picture, then the turn of the finger
  const P = tower.P, m = new Float32Array(16), sx = 2 / view.w, sy = 2 / view.h, z = zoom;
  const cx = tower.mid[0], cy = tower.mid[1], ax = cx - (cx - view.x) / z, ay = cy - (cy - view.y) / z;
  for (let c = 0; c < 4; c++) { m[c * 4] = (P[0][c] - ax * P[2][c]) * sx * z - P[2][c]; m[c * 4 + 1] = P[2][c] - (P[1][c] - ay * P[2][c]) * sy * z; m[c * 4 + 2] = 0; m[c * 4 + 3] = P[2][c]; }
  const M = mul(m, turned()), k = ease(0, 1, Math.abs(Math.sin(yaw / 2)) * 4 + Math.abs(pitch) * 4);
  if (k > 0) {                         // once it turns, it stays centred and whole, whichever side faces us
    let a = 9, b = -9, c = 9, d = -9; for (const [x, y, z] of tower.hull) { const w = M[3] * x + M[7] * y + M[11] * z + M[15], u = (M[0] * x + M[4] * y + M[8] * z + M[12]) / w, v = (M[1] * x + M[5] * y + M[9] * z + M[13]) / w; a = Math.min(a, u); b = Math.max(b, u); c = Math.min(c, v); d = Math.max(d, v); }
    const wide = W > H, top = 1 - (wide ? 70 : 190) / H, low = -1 + (wide ? 210 : 300) / H, s = 1 + (Math.min(1.84 / ((b - a) / zoom), (top - low) / ((d - c) / zoom)) - 1) * k, ox = -(a + b) / 2 * s * k, oy = ((top + low) / 2 - (c + d) / 2 * s) * k;
    for (let i = 0; i < 4; i++) { M[i * 4] = M[i * 4] * s + ox * M[i * 4 + 3]; M[i * 4 + 1] = M[i * 4 + 1] * s + oy * M[i * 4 + 3]; }
  }
  return M;
}
const show = (m, [x, y, z]) => { const w = m[3] * x + m[7] * y + m[11] * z + m[15]; return [((m[0] * x + m[4] * y + m[8] * z + m[12]) / w * .5 + .5) * W, (.5 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w * .5) * H]; };

/* ---------- draw ---------- */
const edge = () => cut <= 0 ? 0 : cut >= 1 ? W : cut < .06 ? (30 + (W - 60) * .06) * cut / .06 : cut > .94 ? W - (30 + (W - 60) * .06) * (1 - cut) / .06 : 30 + (W - 60) * cut;   // the wipe line stands exactly over the knob
function draw() {
  const x = edge(), px = Math.round(x * dpr), M = lens();
  gl.viewport(0, 0, cv.width, cv.height); gl.enable(gl.SCISSOR_TEST); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
  if (px < cv.width) {
    gl.scissor(px, 0, cv.width - px, cv.height); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.depthMask(false);
    gl.useProgram(grid.p); gl.uniform4f(grid.u.C, view.x, view.y, view.w, view.h); gl.uniform1f(grid.u.px, view.w / cv.width); gl.bindVertexArray(vaoP); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true);
    for (const g of [fill, wire]) { gl.useProgram(g.p); gl.uniformMatrix4fv(g.u.M, false, M); gl.uniform2f(g.u.near, tower.near, tower.far); gl.uniform3f(g.u.S, tower.q, 0, 0); gl.uniform3f(g.u.B, ...tower.off); }
    gl.useProgram(fill.p); gl.bindVertexArray(vaoF); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1, 1); gl.drawElements(gl.TRIANGLES, tower.tri * 3, gl.UNSIGNED_INT, 0); gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.useProgram(wire.p); gl.uniform2f(wire.u.px, cv.width / 2, cv.height / 2); gl.uniform1f(wire.u.dp, dpr); gl.uniform1f(wire.u.mid, tower.dist); gl.depthMask(false);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.bindVertexArray(vaoW); gl.uniform2f(wire.u.zr, ...tower.zr); gl.uniform1f(wire.u.grow, grow); gl.uniform3f(wire.u.tap, warm.x * dpr, (H - warm.y) * dpr, warm.k);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE); gl.uniform1f(wire.u.glow, 7); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, tower.led);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.uniform1f(wire.u.glow, 0); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, tower.line); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
  }
  if (px > 0 && bound.length) {
    gl.scissor(0, 0, px, cv.height); gl.useProgram(pic.p); gl.bindVertexArray(vaoP); gl.uniform4f(pic.u.R, ...view.R); gl.uniform4f(pic.u.C, view.x, view.y, view.w, view.h); gl.uniform1f(pic.u.night, night); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  $('#knob').style.transform = `translateX(${(W - 60) * cut}px)`;
  const c = $('#cut'); c.style.transform = `translateX(${x}px)`; c.style.opacity = cut > 0 && cut < 1 ? 1 : 0;
  place(M, x); arrow(M);
}
const dots = SPOTS.map(s => { const b = document.createElement('button'); b.innerHTML = '<i></i><span></span>'; b.lastChild.textContent = T.stops[s.id]; b.className = 'off'; b.addEventListener('click', () => { if (!swallow) open(s); }); $('#spots').append(b); return b; });
let hits = [];
const spin = $('#spin');
function arrow(M) {                     // a part of an ellipse under the tower: it can be turned
  if (cut >= 1) spin.classList.remove('known');   // the words come back for the next pair of hands
  const on = cut <= 0 && grow >= 1 && !grip.size && Math.abs(yawV) < 2e-4; spin.classList.toggle('show', on); if (!on) return;
  let y = 0, a = W, b = 0; for (const p of tower.hull) { const q = show(M, p); y = Math.max(y, q[1]); a = Math.min(a, q[0]); b = Math.max(b, q[0]); }
  spin.style.transform = `translate(${((a + b) / 2).toFixed(1)}px,${Math.min(y - 6, H - 124).toFixed(1)}px)`;
}
function place(M, x) {
  const still = Math.abs(yaw) + Math.abs(pitch) + Math.abs(zoom - 1) < .002, t = turned(); hits = [];
  SPOTS.forEach((s, i) => {
    const b = dots[i], ks = [tower.spots[s.id]].filter(Boolean); let q = null;
    if (s.xy && cut > 0 && still && (s.xy[0] - view.x) / view.w * W < x) { hits.push([s, [(s.xy[0] - view.x) / view.w * W, (s.xy[1] - view.y) / view.h * H], b]); }
    else if (s.xy && still) q = [(s.xy[0] - view.x) / view.w * W, (s.xy[1] - view.y) / view.h * H];
    else if (cut < 1) {                  // shown only while its side faces us
      const at = p => [0, 1, 2].map(r => t[r] * p[0] + t[4 + r] * p[1] + t[8 + r] * p[2] + t[12 + r]);
      let best = .12; for (const k of ks) { const a = at(k), n = at([k[0] + k[3], k[1] + k[4], k[2] + (k[5] || 0)]).map((v, j) => v - a[j]);
      const e = tower.eye.map((v, j) => v - a[j]), f = (n[0] * e[0] + n[1] * e[1] + n[2] * e[2]) / Math.hypot(...e); if (f > best) { best = f; q = show(M, k); } }
      if (q && still && q[0] < x) q = null;
    }
    const on = q && grow > .8 && cut < 1 && q[0] > 12 && q[0] < W - 12 && q[1] > 90 && q[1] < H - (W > H ? 80 : 120);
    b.classList.toggle('off', !on); if (on) { b.style.transform = `translate(${q[0].toFixed(1)}px,${q[1].toFixed(1)}px)`; b.classList.toggle('left', q[0] > W * .62 || (q[0] < W * .45 && q[0] > 115)); hits.push([s, q]); }
  });
}
let last = 0, idle = 0, shown = 0;
function loop(now) {
  requestAnimationFrame(loop); const dt = Math.min(50, now - last); last = now;
  if (!view || !tower || document.hidden) return;
  if (inRoom) return drift(dt);
  if (opened) { if (!dirty) return; }
  let busy = dirty;
  if (cut !== cutTo) { const d = cutTo - cut; cut = Math.abs(d) < .004 ? cutTo : cut + d * (1 - Math.exp(-dt / (slide ? 30 : teased === 1 ? 330 : 170))); busy = true; }
  if (cut > 0 || cutTo > 0) {          // the drawing returns to the picture's own view
    if (yaw || pitch || zoom !== 1) { const k = Math.exp(-dt / 90); yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw)) * k; pitch *= k; zoom = 1 + (zoom - 1) * k; if (Math.abs(yaw) + Math.abs(pitch) + Math.abs(zoom - 1) < .0015) { yaw = pitch = 0; zoom = 1; } busy = true; } yawV = 0;
  } else if (!grip.size) {
    if (Math.abs(yawV) > 1e-5) { yaw += yawV * dt; yawV *= Math.exp(-dt / 780); busy = true; }
  }
  if (night !== nightTo) { const v = dt / (nightTo ? 4600 : 2600); night = nightTo ? Math.min(1, night + v) : Math.max(0, night - v); busy = true; }
  const wk = grip.size && cutTo === 0 ? 1 : 0; if (Math.abs(warm.k - wk) > .004) { warm.k += (wk - warm.k) * (1 - Math.exp(-dt / (wk ? 120 : 600))); busy = true; } else warm.k = wk;
  if (grow < 1 && cut < 1) { grow = Math.min(1, grow + dt / 900); busy = true; }
  if (busy) { dirty = false; draw(); }
  else if (cut <= 0 && !spin.classList.contains('show') && !grip.size) dirty = true;
}
let teased = false; const warm = { x: 0, y: 0, k: 0 };

/* ---------- one line of help at a time ---------- */
let tipT; function say(t, ms = 3200) { clearTimeout(tipT); if (t) { tip.textContent = t; } tip.classList.toggle('show', !!t); if (t && ms) tipT = setTimeout(() => tip.classList.remove('show'), ms); }
function mode() {
  const r = cutTo >= .5; body.classList.toggle('blue', cutTo <= .001); body.classList.toggle('live', cutTo > .5);
  $('#toB').setAttribute('aria-pressed', !r); $('#toR').setAttribute('aria-pressed', r); track.setAttribute('aria-valuenow', Math.round(cutTo * 100));
}

/* ---------- the slider ---------- */
let slide = null;
let demo = 0; const later = ms => new Promise(f => setTimeout(f, ms)), until = async f => { while (!f()) await later(60); };
async function evening() {
  demo = 1; await later(1300); if (demo !== 1) return; lamp(true); await until(() => night >= 1 || demo !== 1); await later(1100); if (demo !== 1) return;
  lamp(false); await until(() => night <= 0 || demo !== 1); await later(500); if (demo === 1) tease(); demo = 2;
}
function tease() { if (teased || grip.size || slide || opened || cutTo < 1) return; teased = 1; cutTo = .66; setTimeout(() => { if (teased === 1) { cutTo = 1; setTimeout(() => { teased = 2; }, 1500); } }, 1500); }
let met = false;
function wipe(v) { demo = 2; teased = 2; if (v < .05 && !met) { met = true; setTimeout(() => { if (cutTo < .05 && !opened) names(); }, 700); } cutTo = clamp(v); say(''); mode(); }
track.addEventListener('pointerdown', e => { slide = e.pointerId; try { track.setPointerCapture(slide); } catch (_) {} wipe((e.clientX - 30) / (W - 60)); });
track.addEventListener('pointermove', e => { if (e.pointerId === slide) wipe((e.clientX - 30) / (W - 60)); });
for (const n of ['pointerup', 'pointercancel']) track.addEventListener(n, e => { if (e.pointerId !== slide) return; slide = null; if (cutTo < .06) wipe(0); else if (cutTo > .94) wipe(1); });
track.addEventListener('keydown', e => { const k = { ArrowRight: .05, ArrowUp: .05, ArrowLeft: -.05, ArrowDown: -.05 }[e.key]; if (k) wipe(cutTo + k); if (e.key === 'Home') wipe(0); if (e.key === 'End') wipe(1); });
$('#toB').addEventListener('click', () => wipe(0)); $('#toR').addEventListener('click', () => wipe(1));

/* ---------- the light switch ---------- */
function lamp(on) { nightTo = on ? 1 : 0; $('#lamp').setAttribute('aria-checked', on); $('#lamp b').textContent = on ? T.night : T.day; }
function click(up) {                       // a soft, dry click, made here so nothing has to load
  if (!air || !on) return; const n = air.sampleRate * .03 | 0, b = air.createBuffer(1, n, air.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / n * 9);
  const s = air.createBufferSource(), f = air.createBiquadFilter(), g = air.createGain(); s.buffer = b; f.type = 'bandpass'; f.frequency.value = up ? 2300 : 1700; f.Q.value = 1.4; g.gain.value = .6; s.connect(f).connect(g).connect(master); s.start();
}
$('#lamp').addEventListener('click', () => { demo = demo && 2; teased = teased || 2; click(!nightTo); lamp(!nightTo); });

/* ---------- turning the drawing: one finger turns, two fingers zoom ---------- */
const grip = new Map(); let swallow = false, far = 0, pinch = 0;
stage.addEventListener('pointerdown', e => {
  if (e.button || e.target.closest('#bar,#lamp')) return; swallow = false; far = 0; if (teased === 1) cutTo = 1;
  grip.set(e.pointerId, { x: e.clientX, y: e.clientY, t: e.timeStamp }); yawV = 0; pinch = 0; warm.x = e.clientX; warm.y = e.clientY;
});
stage.addEventListener('pointermove', e => {
  const g = grip.get(e.pointerId); if (!g) return; const dx = e.clientX - g.x, dy = e.clientY - g.y, dt = Math.max(1, e.timeStamp - g.t);
  if (!swallow) { if (Math.hypot(dx, dy) < 7) return; swallow = true; try { stage.setPointerCapture(e.pointerId); } catch (_) {} if (cutTo > 0) say(T.still); else say(''); }
  warm.x = e.clientX; warm.y = e.clientY; g.x = e.clientX; g.y = e.clientY; g.t = e.timeStamp; if (cutTo > 0) return;
  if (grip.size > 1) { const [a, b] = [...grip.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch) zoom = clamp(zoom * d / pinch, .7, 4); pinch = d; dirty = true; return; }
  if (cutTo === 0) spin.classList.add('known');
  const s = 4.2 / Math.min(W, 700); yaw += dx * s; yawV = .6 * yawV + .4 * dx * s / dt; pitch = clamp(pitch + dy * s * .5, tower.tilt[0], tower.tilt[1]); dirty = true;
});
function let_(e) {
  const g = grip.get(e.pointerId); if (!g) return; grip.delete(e.pointerId); pinch = 0; if (e.timeStamp - g.t > 60) yawV = 0; yawV = clamp(yawV, -.006, .006);
  if (!swallow && e.type === 'pointerup' && !e.target.closest('#spots')) {   // a tap near a light opens it; elsewhere it shows the names
    const r = cv.getBoundingClientRect(), n = hits.map(([s, q]) => [Math.hypot(q[0] - e.clientX + r.left, q[1] - e.clientY + r.top), s]).sort((a, b) => a[0] - b[0])[0];
    if (cutTo > .5 || (n && e.clientX - r.left < edge())) { if (n && n[0] < 70) label(n[1]); } else if (n && n[0] < 40) open(n[1]); else names();
  }
}
stage.addEventListener('pointerup', let_); stage.addEventListener('pointercancel', let_);
stage.addEventListener('wheel', e => { e.preventDefault(); if (cutTo > 0) return; zoom = clamp(zoom * Math.exp(-e.deltaY * .0012), .7, 4); dirty = true; }, { passive: false });
cv.addEventListener('keydown', e => { const k = { ArrowLeft: -.12, ArrowRight: .12 }[e.key]; if (k && cutTo === 0) { yaw += k; dirty = true; } });
let labT; function label(s) { const h = hits.find(q => q[0] === s), l = $('#label'); l.textContent = T.stops[s.id]; l.style.left = clamp(h[1][0], 90, W - 90) + 'px'; l.style.top = h[1][1] - 40 + 'px'; l.classList.add('show'); clearTimeout(labT); labT = setTimeout(() => l.classList.remove('show'), 1500); }
let nameT; function names() { $('#spots').classList.add('names'); clearTimeout(nameT); nameT = setTimeout(() => $('#spots').classList.remove('names'), 3500); }
document.addEventListener('touchmove', e => { if (e.cancelable && !e.target.closest('#voice')) e.preventDefault(); }, { passive: false });
for (const n of ['gesturestart', 'dblclick']) document.addEventListener(n, e => e.preventDefault());

/* ---------- a place opens as its 3D model ---------- */
let type = 0;
function open(s, t = 0) {
  if (opened || inRoom) return; if (!s.models.length) return visit(s, t); opened = s; type = t; say(''); clearTimeout(nameT); $('#spots').classList.remove('names');
  const h = hits.find(q => q[0] === s), box = $('#model'); fillPop();
  const g = $('#thread path'); if (h) { g.setAttribute('d', `M${h[1][0]} ${h[1][1]} L${W / 2} ${H * .60}`); $('#thread').style.display = ''; } else $('#thread').style.display = 'none';
  box.style.transition = 'none'; box.style.transform = h ? `translate(${h[1][0] - W / 2}px,${h[1][1] - H * .43}px) scale(.05)` : 'scale(.4)';
  pop.hidden = false; void pop.offsetWidth; box.style.transition = ''; box.style.transform = 'none'; pop.classList.add('show'); $('#shut').focus({ preventScroll: true });
}
const titled = (s, t) => T.stops[s.id] + (s.models.length > 1 ? ` ${T.type} ${'ABC'[t]}` : '');
function fillPop() {
  const s = opened, n = s.models.length, m = s.models[type], im = $('#model img');
  $('#name').textContent = titled(s, type); im.removeAttribute('src'); model(m).then(u => { if (opened === s && s.models[type] === m) im.src = u; });
  $('#types').innerHTML = n > 1 ? s.models.map((_, j) => `<button data-type="${j}" aria-pressed="${j === type}">${'ABC'[j]}</button>`).join('') : '';
  $('#go').hidden = !scenes(s, type).length; s.models.forEach(model);
  scenes(s, type).forEach(([c]) => { clip(c); if (air) load(SOUND[c][0]).catch(() => {}); });
}
function close() { if (!opened) return; pop.classList.remove('show'); opened = null; dirty = true; setTimeout(() => { if (!opened) pop.hidden = true; }, 360); }
pop.addEventListener('click', e => { const b = e.target.closest('button'); if (b && b.dataset.type) { type = +b.dataset.type; fillPop(); } else if (b && b.id === 'go') enter(); else if (!e.target.closest('#types')) close(); });

/* ---------- the scene inside ---------- */
let roomX = .5, roomTo = .5, roomW = 1, looked = false, shape = 16 / 9, clock = 0, path = [.5, .5];
const spot = x => roomW > W ? clamp((x * roomW - W / 2) / (roomW - W)) : .5;
const travel = p => { p = clamp(p); const a = .22, v = 1 / (1 - a); return p < a ? v * p * p / (2 * a) : p > 1 - a ? 1 - v * (1 - p) * (1 - p) / (2 * a) : v * (p - a / 2); };
vid.addEventListener('loadedmetadata', () => { vid.playbackRate = vid.defaultPlaybackRate; shape = vid.videoWidth / vid.videoHeight || 16 / 9; placeRoom(); });
const pace = id => W < H * 1.2 && !upright(id) ? (id === 'cups' ? .78 : .86) : 1;  // more to cross on a phone, so the clip takes its time
function placeRoom() { roomW = shape < 1 && W > H ? H * shape : Math.max(W, H * shape); vid.style.width = roomW + 'px'; pull(); }
const pull = () => { vid.style.transform = `translate3d(${(-(roomW - W) * roomX).toFixed(1)}px,0,0)`; };
function drift(dt) {
  if (!looked) {                       // one clock for the travel, held to the clip's own time. A narrow screen sees the whole room only this way, so it always runs, no finger needed
    const t = vid.currentTime, d = vid.duration; if (!vid.paused && t > 0) clock += dt / 1000 * vid.playbackRate; if (Math.abs(clock - t) > .25) clock = t; else clock += (t - clock) * .04;
    const k = d ? travel(clock / Math.max(1, d - 1)) : 0; roomX = roomTo = spot(path[0]) + (spot(path[1]) - spot(path[0])) * k;
  } else roomX += (roomTo - roomX) * (1 - Math.exp(-dt / 90));
  pull();
  if (here && !here.end && vid.duration - vid.currentTime < .7) { here.end = true; glide(here.g.gain, 0, .7); }
}
let list = [], at = 0, due = '', bye = 0;       // the scenes of this visit, the one playing, the sound that starts with it
function scene(i) {
  const [id, from, to = from] = list[i]; at = i; due = id; over = false; spent = 0; clearTimeout(bye); vid.poster = `m/v-${id}${upright(id) ? '-u3' : ''}.jpg`; vid.src = files['r' + film(id)] || `m/v-${film(id)}.mp4`; vid.muted = true; vid.load(); vid.defaultPlaybackRate = vid.playbackRate = pace(id);
  const go = vid.play(); if (go) go.catch(() => {});
  $('#say').textContent = T.films[id]; $('#where').textContent = T.films[id] === titled(inRoom, type) ? '' : titled(inRoom, type); $('#say').classList.toggle('long', T.films[id].length > 60);
  path = upright(id) ? (id === 'shopssouth' ? [.44, .44] : id === 'shopseast4' ? [.56, .56] : [.5, .5]) : [from, to];  // the south one sits a little left, so the name over the door stays whole; the east one a little right, for the corner
  if (upright(id)) shape = 9 / 16; clock = 0; looked = false; placeRoom(); roomX = roomTo = spot(path[0]); pull();
}
vid.addEventListener('playing', () => { if (inRoom && due) { ambience(due); due = ''; } });
let over = false, spent = 0;
function next() {
  if (!inRoom || over) return; over = true; clearTimeout(bye); ambience('');
  if (!list[at + 1]) { let n = 0; bye = setTimeout(function out() { if (look && ++n < 7) bye = setTimeout(out, 300); else leave(); }, 450); return; }
  room.classList.add('turn'); bye = setTimeout(() => { if (inRoom) scene(at + 1); room.classList.remove('turn'); }, 600);
}
vid.addEventListener('ended', next);
let still = 0, seen = -1, again = '';
function stuck() {
  if (!inRoom || !list[at]) return; const id = list[at][0], key = inRoom.id + type + at; still = 0; seen = -1;
  if (again !== key && !(vid.duration - vid.currentTime < 1.2)) { again = key; delete files['r' + film(id)]; delete files['f' + film(id)]; scene(at); } else next();
}
vid.addEventListener('error', () => setTimeout(() => { if (vid.error) stuck(); }, 50));
setInterval(() => {
  if (!inRoom || document.hidden || over) { still = 0; return; }
  if (vid.ended) return next();          // the browser forgot to say that the clip is over
  if (vid.currentTime > 0 && (spent += .5) > (vid.duration || 9) / (vid.playbackRate || 1) + 5) return next();  // and whatever happens, no scene outlives its own length
  if (vid.currentTime !== seen) { seen = vid.currentTime; still = 0; } else if (++still > (vid.duration - vid.currentTime < 1.2 ? 2 : 11)) stuck();
}, 500);
function enter() { if (opened) visit(opened, type); }
function visit(s, t) { if (inRoom || !scenes(s, t).length) return; say(''); type = t; inRoom = s; list = scenes(s, t); scene(0); room.hidden = false; void room.offsetWidth; room.classList.add('show'); $('#back').focus({ preventScroll: true }); }
function leave() { if (!inRoom) return; clearTimeout(bye); due = ''; room.classList.remove('show', 'turn'); vid.pause(); inRoom = null; look = null; close(); dirty = true; ambience(''); setTimeout(() => { if (!inRoom) room.hidden = true; }, 450); }
$('#back').addEventListener('click', leave);
addEventListener('keydown', e => { if (e.key === 'Escape') inRoom ? leave() : close(); });
let look = null;
pan.addEventListener('pointerdown', e => { look = { id: e.pointerId, x: e.clientX, r: roomTo, m: 0 }; try { pan.setPointerCapture(e.pointerId); } catch (_) {} });
pan.addEventListener('pointermove', e => { if (!look || e.pointerId !== look.id) return; const dx = e.clientX - look.x; look.m = Math.max(look.m, Math.abs(dx)); if (look.m > 6) { if (!looked) { looked = true; look.r = roomX; look.x = e.clientX; return; } roomTo = clamp(look.r - dx / Math.max(1, roomW - W)); } });
for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) pan.addEventListener(n, () => { look = null; });

/* ---------- sound ----------
   Phones stay silent until the first touch, so the page does too. Then: light music under the whole page; behind it a calm street on the picture,
   day or evening with the switch, fainter on the drawing; and each space has its own small sounds. Closed rooms carry no street. */
const LOOPS = /*loops*/{"city": 40.8, "music": 86.0, "calm-street": 14.5, "calm-pool": 9.1, "calm-gym": 12.5, "calm-lobby": 12.5, "calm-air": 12.5}/*end*/;
let air = null, master, tune, street, wall, sides = {}, on = false, level = .7, here = null, nextTrain = 0;
const SOUND = { lobby: ['calm-lobby', 0], gym: ['calm-gym', 0], studio2: ['calm-air', 0], cups: ['calm-air', 0], living: ['calm-air', 0], bed: ['calm-air', 0], bath: ['r-bath', 0], pool: ['calm-pool', 0], poollobby: ['calm-lobby', 0], poolmeet: ['calm-lobby', 0], play: ['calm-street', 0], lounge: ['calm-lobby', 0], dining: ['calm-air', 0], birthday: ['calm-air', 0], dusk: ['calm-air', 0], shopswest: ['calm-street', 0], shopssouth: ['calm-street', 0], shopseast4: ['calm-street', 0] };
const OUTSIDE = ['pool', 'play', 'shopsWest', 'shopsSouth', 'shopsEast'];       // everywhere else the glazing keeps the road and the Metro out: no street at all
const heard = {}, load = k => heard[k] || (heard[k] = fetch(`m/a-${k}.mp3`).then(r => r.arrayBuffer()).then(b => new Promise((ok, no) => air.decodeAudioData(b, ok, no))));
const glide = (p, v, t = .5) => { const n = air.currentTime; p.cancelScheduledValues(n); p.setTargetAtTime(v, n, t / 3); };
async function play(k, to, loop = true, from = 0) {
  const b = await load(k), s = air.createBufferSource(); s.buffer = b;
  if (loop && LOOPS[k]) { s.loop = true; s.loopStart = .1; s.loopEnd = .1 + LOOPS[k]; }
  s.connect(to); s.start(0, .1 + from); return s;
}
function wakeSound() {
  if (air) { if (air.state !== 'running') air.resume(); return; }
  const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
  air = new A(); air.resume(); on = true; master = air.createGain(); master.gain.value = 0; master.connect(air.destination);
  tune = air.createGain(); tune.gain.value = 0; tune.connect(master); play('music', tune).catch(() => {});
  wall = air.createBiquadFilter(); wall.type = 'lowpass'; wall.frequency.value = 700; street = air.createGain(); street.gain.value = 0; wall.connect(street).connect(master);
  for (const k of ['day', 'night']) { const g = sides[k] = air.createGain(); g.gain.value = 0; g.connect(wall); play({ day: 'city', night: 'calm-street' }[k], g).catch(() => {}); }
  nextTrain = performance.now() + 9000; $('#voice').classList.add('on'); glide(master.gain, level, 2.5); mix();
}
function mix() {                         // follows what is on screen
  if (!air) return; const shut = s => s && !OUTSIDE.includes(s.id), r = inRoom || shut(opened) ? 0 : opened ? .05 : .07 + .43 * cut;
  glide(tune.gain, inRoom ? 1.05 : 1.4, 1.2); glide(street.gain, r, .5); glide(wall.frequency, opened || inRoom ? 500 : 600 + 15000 * cut * cut, .4);
  glide(sides.day.gain, Math.cos(night * Math.PI / 2), .3); glide(sides.night.gain, Math.sin(night * Math.PI / 2), .3);
  if (performance.now() > nextTrain && on && !inRoom && !opened && cut > .5) { nextTrain = performance.now() + 38000 + Math.random() * 22000; train(); }
}
async function train() {
  const g = air.createGain(), p = air.createStereoPanner ? air.createStereoPanner() : air.createGain(); g.gain.value = .42; g.connect(p).connect(street);
  try { await play('metro', g, false); } catch (_) { return; }
  if (p.pan) { p.pan.setValueAtTime(-.75, air.currentTime); p.pan.linearRampToValueAtTime(.75, air.currentTime + 11); }
}
async function ambience(k) {             // the space's own sound, only while someone is inside it
  const old = here; here = null; if (!air) return; if (old) { glide(old.g.gain, 0, .7); setTimeout(() => { try { old.s && old.s.stop(); } catch (_) {} }, 1500); }
  mix(); if (!k) return; const me = here = { g: air.createGain(), s: null }; me.g.gain.value = 0; me.g.connect(master);
  try { const s = await play(SOUND[k][0], me.g, true, SOUND[k][1]); me.s = s; if (here !== me) return s.stop(); glide(me.g.gain, 1.3, .9); } catch (_) {}
}
function setOn(v) { on = v; $('#voice').classList.toggle('on', v); glide(master.gain, v ? level : 0, .4); }
let volT; function volume() { $('#voice').classList.add('open'); clearTimeout(volT); volT = setTimeout(() => $('#voice').classList.remove('open'), 3600); }
$('#mute').addEventListener('click', () => { if (!air) { wakeSound(); return volume(); } if (!$('#voice').classList.contains('open') && on) return volume(); setOn(!on); volume(); });
$('#vol').addEventListener('input', e => { level = e.target.value / 100; if (!air) wakeSound(); setOn(level > .01); volume(); });
for (const n of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(n, e => { if (!air && !(e.target.closest && e.target.closest('#voice'))) wakeSound(); }, { capture: true, passive: true });
document.addEventListener('visibilitychange', () => { if (air) document.hidden ? air.suspend() : air.resume(); if (!document.hidden && inRoom && vid.paused && !vid.ended) vid.play().catch(() => {}); });
setInterval(mix, 250);

/* ---------- start ---------- */
const TOTAL = 4107061;
(async () => {
  if (!boot()) { stage.style.background = 'center/cover url(m/day-tall.jpg)'; $('#load').classList.add('gone'); return; }
  const n = innerWidth / innerHeight < .95 ? 'tall' : 'wide'; await Promise.all([loadSet(n), loadTower()]); mesh(); layout(); lamp(false); if (new URLSearchParams(location.search).has('b')) { cut = cutTo = 0; } mode();
  new ResizeObserver(layout).observe(stage);
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); bound = []; }); cv.addEventListener('webglcontextrestored', () => { boot(); tex[set].then(use); });
  requestAnimationFrame(loop); $('#load').classList.add('gone'); setTimeout(() => $('#load').remove(), 1100);
  if (cutTo === 1) evening(); SPOTS.forEach(s => s.models[0] ? model(s.models[0]) : s.xy && clip(scenes(s, 0)[0][0]));
})();
