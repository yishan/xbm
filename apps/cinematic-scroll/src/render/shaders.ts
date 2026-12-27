// apps/cinematic-scroll/src/render/shaders.ts
//
// GLSL ES 3.00 sources for the Ambrel Grid cinematic scroll.
//
// ---- uniform contract -------------------------------------------------------
// FIBRE_VERT / SPRITE_VERT (fragment stages reuse the ones they need):
//   vec2  uRes      drawing-buffer size in px
//   float uDpr      capped device pixel ratio
//   float uTau      story time, 3.2 .. 22.6
//   float uTime     seconds; frozen under prefers-reduced-motion
//   float uIntro    0..1 load-intro progress (1 under reduced motion)
//   float uPortrait 0 desktop .. 1 portrait / narrow
//   float uAlpha    global multiplier for the pass (1)
//   float uWidth    ribbon width in px at depth 6 (1.6)
//   float uDof      depth-of-field strength (0.55)
//   int   uMode     FIBRE: 0 fan, 1 brush, 2 beam, 3 hourglass, 4 tube, 5 iris
//                   SPRITE: 0 fan wall beads, 1 brush wall beads, 2 bokeh
//   vec3  uColHigh / uColMain / uColDeep  linear palette (sRGB channel squared)
//   int   uSegments FIBRE only: ribbon segments (draw (uSegments+1)*2 verts)
// Draw calls: gl.drawArraysInstanced(TRIANGLE_STRIP, 0, (uSegments+1)*2, count)
//             for FIBRE_VERT, (0, 4, count) for SPRITE_VERT, (0, 3, 1) fullscreen.
// Every mode fades itself from uTau, so a pass may always be drawn in full.
// BLUR_FRAG:      sampler2D uTex, vec2 uDir (one texel step, already scaled)
// COMPOSITE_FRAG: sampler2D uScene, uBlur1, uBlur2;
//                 float uBloom, uExposure, uLight (0 dark / 1 light); vec3 uBg
// -----------------------------------------------------------------------------

const VERSION = "#version 300 es\n";

const UNIFORMS = `
precision highp float;

uniform vec2  uRes;
uniform float uDpr;
uniform float uTau;
uniform float uTime;
uniform float uIntro;
uniform float uPortrait;
uniform float uAlpha;
uniform float uWidth;
uniform float uDof;
uniform int   uMode;
uniform vec3  uColHigh;
uniform vec3  uColMain;
uniform vec3  uColDeep;
`;

const LIB = `
const float PI   = 3.14159265;
const float TAU  = 6.28318531;
const float DOWN = 4.71238898;

float gShade = 1.0;

float ramp(float x, float a, float b){ return smoothstep(a, b, x); }
float h11(float p){ p = fract(p*0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
vec2 h21(float p){
  vec3 q = fract(vec3(p)*vec3(0.1031, 0.1030, 0.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.xx + q.yz)*q.zy);
}

float aspectRatio(){ return uRes.x/max(uRes.y, 1.0); }
float worldHW(){ return max(1.6077*aspectRatio(), 1.75); }
float worldHH(){ return worldHW()/aspectRatio(); }

float camDolly(){
  float d = 0.0;
  d = mix(d, 0.4, ramp(uTau, 3.2, 3.6));
  d = mix(d, 1.1, ramp(uTau, 3.6, 4.0));
  d = mix(d, 1.4, ramp(uTau, 4.0, 4.4));
  d = mix(d, 1.5, ramp(uTau, 4.4, 5.4));
  d = mix(d, 0.0, ramp(uTau, 5.7, 7.2));
  return d;
}
float camYaw(){
  float y = 0.0;
  y = mix(y, 0.14, ramp(uTau, 3.6, 5.2));
  y = mix(y, 0.0, ramp(uTau, 5.7, 7.2));
  return y;
}

// world -> clip. Clip xy is the NDC numerator; clipping is disabled.
vec4 toClip(vec3 p){
  p.z -= 6.0 - camDolly();
  float yw = camYaw();
  float cy = cos(yw), sy = sin(yw);
  p = vec3(cy*p.x - sy*p.z, p.y, sy*p.x + cy*p.z);
  float w = max(-p.z, 0.06);
  return vec4(p.x*6.0/worldHW(), p.y*6.0/worldHH(), 0.0, w);
}

// screen-space x in 0..1 of a world point
float screenX(vec3 p){
  vec4 c = toClip(p);
  return c.x/c.w*0.5 + 0.5;
}

float wallX(float id){
  float d = mix(0.0, 0.04, ramp(uTau, 5.2, 6.4));
  return 0.47 + d + (h11(id*2.7 + 13.0) - 0.5)*0.06;
}
float wallMix(){ return ramp(uIntro, 0.55, 0.92); }
float wall2X(float id){
  float x = mix(0.38, 0.49, ramp(uTau, 8.5, 9.1));
  x = mix(x, 0.70, ramp(uTau, 9.1, 11.5));
  return x + (h11(id*3.3 + 5.0) - 0.5)*0.03;
}

struct Strand {
  vec3  org;
  float len;
  float az;
  float p0;
  float p1;
  float p2;
  float p3;
  float p4;
  float p5;
  float alpha;
  float bright;
};

vec3 tubePt(int i){
  if (i <= 0)  return vec3(-2.30, -1.05,  0.00);
  if (i == 1)  return vec3(-1.55, -0.80,  0.22);
  if (i == 2)  return vec3(-0.85, -0.05,  0.30);
  if (i == 3)  return vec3(-0.15,  0.80,  0.18);
  if (i == 4)  return vec3( 0.70,  1.15,  0.00);
  if (i == 5)  return vec3( 1.45,  0.85, -0.18);
  if (i == 6)  return vec3( 1.55,  0.05, -0.28);
  if (i == 7)  return vec3( 0.80, -0.55, -0.20);
  if (i == 8)  return vec3(-0.05, -0.60, -0.05);
  if (i == 9)  return vec3(-0.35,  0.05,  0.12);
  if (i == 10) return vec3( 0.15,  0.55,  0.22);
  if (i == 11) return vec3( 0.95,  0.55,  0.22);
  if (i == 12) return vec3( 1.70,  0.25,  0.14);
  if (i == 13) return vec3( 2.30, -0.10,  0.06);
  if (i == 14) return vec3( 2.85, -0.25,  0.00);
  return vec3( 3.40, -0.30, -0.05);
}
vec3 tubeC(float t){
  float f = clamp(t, 0.0, 1.0)*15.0;
  int i = int(min(floor(f), 14.0));
  float u = f - float(i);
  vec3 a = tubePt(i - 1), b = tubePt(i), c = tubePt(i + 1), d = tubePt(i + 2);
  float u2 = u*u, u3 = u2*u;
  return 0.5*((2.0*b) + (-a + c)*u + (2.0*a - 5.0*b + 4.0*c - d)*u2
              + (-a + 3.0*b - 3.0*c + d)*u3);
}

// Analytic centre-line of a strand. uMode selects the shape.
vec3 posAt(Strand S, float t){
  gShade = 1.0;

  if (uMode == 0) {
    // hero fan: heading sweeps from PI to S.p0, gentle coherent wave, droop
    float s = t*S.len;
    float ang = mix(PI, S.p0, 1.0 - exp(-t*2.4));
    ang += S.p1*sin(t*S.p2*TAU + S.p3 - uTime*S.p4)*t;
    ang = mix(ang, DOWN, clamp(S.p5*t*t, 0.0, 0.90));
    vec2 q = S.org.xy + vec2(cos(ang), sin(ang))*s;
    return vec3(q, S.org.z + (q.x - S.org.x)*S.az);
  }

  if (uMode == 1) {
    // stem from the right edge to the node, then a drooping split
    vec2 node = S.org.xy;
    float stem = S.az;
    float total = max(stem + S.len, 0.001);
    float q = clamp(stem/total, 0.0, 1.0);
    if (t < q) {
      float s = (1.0 - t/q)*stem;
      return vec3(node + vec2(s, 0.0), S.org.z);
    }
    float u = (t - q)/max(1.0 - q, 0.001);
    float s2 = u*S.len;
    float ang = mix(PI, S.p0, 1.0 - exp(-u*2.4));
    ang += S.p1*sin(u*S.p2*TAU + S.p3 - uTime*S.p4)*u;
    ang = mix(ang, DOWN, clamp(S.p5*u*u, 0.0, 0.95));
    vec2 r = node + vec2(cos(ang), sin(ang))*s2;
    return vec3(r, S.org.z + (r.x - node.x)*0.12);
  }

  if (uMode == 2) {
    // beam: tight horn flaring to the left, rolling
    float u = t;
    float a = S.p3 + S.p0;
    float R = 0.018 + S.p1*pow(u, 1.7);
    vec2 q = S.org.xy + vec2(-u*S.len, R*cos(a) + S.p2*u);
    return vec3(q, S.org.z + R*sin(a));
  }

  if (uMode == 3) {
    // hourglass: ruled between two rings offset by a twist
    vec3 A = vec3(-S.p0, S.p1*cos(S.p3), S.p1*sin(S.p3));
    vec3 B = vec3( S.p0, S.p1*cos(S.p3 + S.p2), S.p1*sin(S.p3 + S.p2));
    vec3 p = mix(A, B, t);
    float cy = cos(S.p4), sy = sin(S.p4);
    p = vec3(cy*p.x - sy*p.z, p.y, sy*p.x + cy*p.z);
    float cz = cos(S.p5), sz = sin(S.p5);
    p = vec3(cz*p.x - sz*p.y, sz*p.x + cz*p.y, p.z);
    return p + S.org;
  }

  if (uMode == 4) {
    // satin bundle on a Catmull-Rom path
    vec3 c = tubeC(t);
    vec3 c2 = tubeC(t + 0.012);
    vec3 tg = normalize(c2 - c + 1e-4);
    vec3 n1 = normalize(cross(tg, vec3(0.0, 1.0, 0.0)) + 1e-4);
    vec3 n2 = cross(tg, n1);
    vec3 R = n1*cos(S.p0) + n2*sin(S.p0);
    vec3 p = (c + R*S.p1)*S.p2;
    float cx = cos(S.p4), sx = sin(S.p4);
    vec3 Rt = vec3(R.x, R.y*cx - R.z*sx, R.y*sx + R.z*cx);
    p = vec3(p.x, p.y*cx - p.z*sx, p.y*sx + p.z*cx);
    p += S.org;
    float front = dot(Rt, normalize(vec3(0.0, 0.0, 6.0 - camDolly()) - (c*S.p2 + S.org)));
    gShade = mix(0.14, 1.55, clamp(front*0.5 + 0.5, 0.0, 1.0));
    return p;
  }

  // iris: short radial fibres on a shallow cone
  float rr = mix(S.p0, S.p1, t);
  vec3 p = vec3(cos(S.p2)*rr, sin(S.p2)*rr, -0.10*rr);
  float cx = cos(S.p3), sx = sin(S.p3);
  p = vec3(p.x, p.y*cx - p.z*sx, p.y*sx + p.z*cx);
  return p + S.org;
}

// world point where a strand's centre line crosses the screen-space wall
vec3 wallHit(Strand S, float wx){
  float lo = 0.0, hi = 1.0;
  for (int i = 0; i < 8; i++) {
    float mid = 0.5*(lo + hi);
    if (screenX(posAt(S, mid)) > wx) lo = mid; else hi = mid;
  }
  return posAt(S, 0.5*(lo + hi));
}

Strand mkFan(float id){
  Strand S;
  vec2 h = h21(id + 1.37);
  float r3 = h11(id*2.7 + 13.0);
  float r4 = h11(id*5.3 + 4.11);
  float hw = worldHW(), hh = worldHH();
  float grow = smoothstep(0.0, 0.95, uIntro);
  S.org = vec3(hw, (0.5 - mix(0.55, 0.38, uPortrait))*2.0*hh, 0.0);
  S.org.y -= 0.18*hh*ramp(uTau, 4.2, 5.2);
  float spread = 1.75*mix(1.0, 0.86, uPortrait);
  float u = abs(h.x - 0.5)*2.0;
  float w = sign(h.x - 0.5)*pow(u, 0.75)*0.5 + 0.5;
  float a0 = PI + (w - 0.5)*spread;
  if (r4 < 0.60) a0 = PI + ((floor(w*7.0) + 0.5)/7.0 - 0.5)*spread;
  S.p0 = a0;
  S.len = 2.05*hw*(0.80 + 0.20*h.x)*(0.02 + 0.98*grow);
  S.az  = (r3 - 0.5)*0.16;
  S.p1  = mix(0.06, 0.15, ramp(uTau, 3.2, 4.4))*(0.75 + 0.55*r4);
  S.p2  = mix(0.45, 1.05, r3);
  S.p3  = h.x*3.6 + h.y*0.5;
  S.p4  = 0.35 + 0.35*h.y;
  S.p5  = mix(0.0, 0.30, ramp(uTau, 3.2, 4.6))*(0.5 + 0.7*r4);
  S.bright = 0.45 + 0.75*h.y;
  float a = 1.0;
  a = mix(a, 0.86, ramp(uTau, 4.30, 4.70));
  a = mix(a, 0.17, ramp(uTau, 4.90, 5.65));
  a = mix(a, 0.0,  ramp(uTau, 5.65, 6.60));
  S.alpha = a*grow;
  return S;
}

Strand mkBrush(float id){
  Strand S;
  vec2 h = h21(id + 11.3);
  float r3 = h11(id*7.1 + 2.9);
  float r4 = h11(id*2.3 + 9.4);
  float hw = worldHW(), hh = worldHH();
  float nx = 0.62 + 0.05*ramp(uTau, 7.0, 9.2);
  float ny = mix(0.46, 0.38, ramp(uTau, 7.0, 9.2));
  S.org = vec3((nx - 0.5)*2.0*hw, (0.5 - ny)*2.0*hh, 0.0);
  S.az  = max(hw - S.org.x - 0.01, 0.02)*ramp(uTau, 4.15, 4.62);
  float spread = mix(1.15, 1.85, ramp(uTau, 7.0, 9.2));
  float side = (h.y < 0.5) ? -1.0 : 1.0;
  S.p0 = PI - side*(0.10 + 0.85*h.x)*spread*0.80;
  float rev = 0.0;
  rev = mix(rev, 0.25, ramp(uTau, 4.60, 4.80));
  rev = mix(rev, 0.50, ramp(uTau, 4.80, 5.10));
  rev = mix(rev, 0.78, ramp(uTau, 5.10, 5.45));
  rev = mix(rev, 1.00, ramp(uTau, 5.45, 5.90));
  S.len = 1.45*hw*rev;
  S.p1  = 0.06*(0.5 + 1.0*r4);
  S.p2  = mix(0.55, 1.10, r3);
  S.p3  = h.x*3.0;
  S.p4  = 0.50 + 0.40*h.x;
  S.p5  = mix(0.85, 0.55, ramp(uTau, 7.0, 9.2))*(0.8 + 0.4*r4);
  S.bright = 0.55 + 0.6*h.y;
  float a = ramp(uTau, 4.15, 5.0);
  a = mix(a, 0.0, ramp(uTau, 9.0, 10.2));
  S.alpha = a;
  return S;
}

Strand mkBeam(float id){
  Strand S;
  vec2 h = h21(id + 21.7);
  float hw = worldHW(), hh = worldHH();
  S.org = vec3(0.98*hw, (0.04 + (h.y - 0.5)*0.03)*hh, 0.0);
  float flare = mix(0.02, 0.20, ramp(uTau, 9.1, 10.2));
  flare = mix(flare, 0.07, ramp(uTau, 10.8, 12.4));
  S.p1 = flare*hh*1.6;
  S.p0 = 0.0;
  S.p2 = (h.y - 0.5)*0.05*hh;
  // roll split into an upper and a lower half so the ribbon flares both ways
  S.p3 = PI*floor(h.x*2.0) + (fract(h.x*2.0) - 0.5)*0.9;
  float rev = 0.0;
  rev = mix(rev, 0.20, ramp(uTau, 9.00, 9.30));
  rev = mix(rev, 0.45, ramp(uTau, 9.30, 9.60));
  rev = mix(rev, 0.80, ramp(uTau, 9.60, 10.0));
  rev = mix(rev, 1.00, ramp(uTau, 10.0, 10.4));
  S.len = 1.95*hw*rev;
  S.az = 0.0;
  float a = ramp(uTau, 9.0, 9.6);
  a = mix(a, 0.0, ramp(uTau, 12.0, 13.2));
  S.alpha = a;
  S.bright = 0.60 + 0.55*h.x;
  return S;
}

Strand mkGlass(float id){
  Strand S;
  vec2 h = h21(id + 31.1);
  float hw = worldHW(), hh = worldHH();
  float X = hw*(0.15 + 0.62*ramp(uTau, 12.4, 14.3));
  float R = min(hh*(0.62 + 0.21*ramp(uTau, 13.4, 14.6)), hw*0.92);
  float tw = 0.60 + 2.15*ramp(uTau, 13.4, 14.6);
  float col = 1.0 - ramp(uTau, 15.7, 16.4);
  X *= mix(0.06, 1.0, col);
  R *= mix(0.06, 1.0, col);
  S.org = vec3(0.0, 0.0, 0.0);
  S.len = 1.0;
  S.az  = 0.0;
  S.p0 = X;
  S.p1 = R*(0.94 + 0.12*h.y);
  S.p2 = tw;
  S.p3 = (floor(mod(id, 72.0)) + 0.5)/72.0*TAU + (h.x - 0.5)*0.03;
  S.p4 = 0.30;
  S.p5 = 0.45*(1.0 - ramp(uTau, 13.4, 14.4));
  S.bright = 0.55 + 0.45*h.y;
  S.alpha = ramp(uTau, 12.0, 13.0)*(1.0 - ramp(uTau, 15.9, 16.5));
  return S;
}

Strand mkTube(float id){
  Strand S;
  vec2 h = h21(id + 41.9);
  float hh = worldHH();
  S.p0 = TAU*h.x;
  float rad = 0.045;
  rad = mix(rad, 0.055, ramp(uTau, 16.0, 16.8));
  rad = mix(rad, 0.16,  ramp(uTau, 17.2, 17.9));
  rad = mix(rad, 0.42,  ramp(uTau, 18.0, 18.5));
  S.p1 = rad*(0.7 + 0.6*h.y);
  float sc = 0.70;
  sc = mix(sc, 0.82, ramp(uTau, 16.0, 16.4));
  sc = mix(sc, 0.98, ramp(uTau, 16.4, 16.9));
  sc = mix(sc, 1.08, ramp(uTau, 16.9, 17.4));
  sc = mix(sc, 1.22, ramp(uTau, 17.4, 17.9));
  sc = mix(sc, 1.50, ramp(uTau, 17.9, 18.2));
  sc = mix(sc, 1.90, ramp(uTau, 18.2, 18.5));
  S.p2 = sc;
  float dz = 0.0;
  dz = mix(dz, 0.6, ramp(uTau, 16.0, 16.6));
  dz = mix(dz, 0.9, ramp(uTau, 16.6, 17.2));
  dz = mix(dz, 1.4, ramp(uTau, 17.2, 17.8));
  dz = mix(dz, 3.0, ramp(uTau, 17.8, 18.1));
  dz = mix(dz, 4.4, ramp(uTau, 18.1, 18.4));
  float k = ramp(uTau, 16.0, 18.4);
  S.org = vec3(0.35*worldHW()*k, -0.20*hh*k, dz);
  S.p4 = 0.9*k;
  S.p3 = 0.0;
  S.p5 = 0.0;
  S.len = 1.0;
  S.az = 0.0;
  S.bright = 1.0;
  S.alpha = ramp(uTau, 15.95, 16.5)*(1.0 - ramp(uTau, 18.2, 18.65));
  return S;
}

Strand mkIris(float id){
  Strand S;
  vec2 h = h21(id + 51.3);
  float hw = worldHW(), hh = worldHH();
  // outer ring ~62% of viewport height, inner opening ~23%, clamped to width
  float Rmax = min(0.62*hh, mix(0.86, 0.74, uPortrait)*hw);
  float Rmin = min(0.23*hh, 0.32*hw);
  float grow = ramp(uTau, 18.50, 19.10);
  grow = mix(grow, 1.0, ramp(uTau, 19.10, 20.20));
  float k = 0.86 + 0.22*h.y;
  S.p0 = Rmin*k*grow;
  S.p1 = Rmax*k*mix(0.12, 1.0, grow);
  S.p2 = TAU*fract(id*0.6180339887);
  S.p3 = mix(0.86, 0.58, ramp(uTau, 18.6, 20.4));
  // On portrait the dashboard covers the lower screen, so land the iris higher
  float cyEnd = mix(0.32, 0.19, uPortrait);
  float cy = mix(0.50, cyEnd, ramp(uTau, 19.0, 21.2));
  S.org = vec3(0.0, (0.5 - cy)*2.0*hh, 0.0);
  S.len = 1.0;
  S.az = 0.0;
  S.p4 = 0.0;
  S.p5 = 0.0;
  S.bright = 0.55 + 0.45*h.x;
  S.alpha = ramp(uTau, 18.55, 19.05);
  return S;
}

Strand mkStrand(float id){
  if (uMode == 0) return mkFan(id);
  if (uMode == 1) return mkBrush(id);
  if (uMode == 2) return mkBeam(id);
  if (uMode == 3) return mkGlass(id);
  if (uMode == 4) return mkTube(id);
  return mkIris(id);
}
`;

export const FIBRE_VERT = VERSION + UNIFORMS + `uniform int uSegments;\n` + LIB + `
out float vCross;
out float vAlpha;
out vec3  vCol;
out float vShade;

void main(){
  float id  = float(gl_InstanceID);
  Strand S  = mkStrand(id);
  float t   = float(gl_VertexID >> 1)/float(uSegments);
  float sgn = ((gl_VertexID & 1) == 0) ? -1.0 : 1.0;

  vec3 p0 = posAt(S, t);
  float shade = gShade;
  vec4 c0 = toClip(p0);
  vec4 ca = toClip(posAt(S, max(t - 0.015, 0.0)));
  vec4 cb = toClip(posAt(S, min(t + 0.015, 1.0)));

  vec2 sa = ca.xy/ca.w*uRes*0.5;
  vec2 sb = cb.xy/cb.w*uRes*0.5;
  vec2 tg = sb - sa;
  float tl = length(tg);
  vec2 nr = (tl > 1e-4) ? vec2(-tg.y, tg.x)/tl : vec2(0.0, 1.0);

  float depth = c0.w;
  float base = uWidth*uDpr*(6.0/max(depth, 0.35))*(0.68 + 0.52*h11(id*1.3 + 5.7));
  float focus = 6.0 - camDolly();
  if (uMode == 3) {
    float f = 6.0;
    f = mix(f, 15.0, ramp(uTau, 13.0, 13.35));
    f = mix(f, 6.0,  ramp(uTau, 13.6, 14.3));
    focus = f;
  }
  float bw = abs(depth - focus)*uDof*uDpr*uWidth;
  // Keep at least ~1 device px half-width so thin ribbons stop aliasing into
  // dashes; darken by the same ratio so total energy stays similar.
  float hw0 = 0.5*(base + bw);
  float hwPx = max(hw0, 1.0);
  float aDof = base/(base + bw + 1e-4);
  float aMin = hw0/hwPx;

  vec2 ndc = c0.xy/c0.w;
  float sx = ndc.x*0.5 + 0.5;
  vec2 ndc2 = ndc + nr*sgn*(hwPx*2.0/uRes);
  gl_Position = vec4(ndc2*c0.w, 0.0, c0.w);

  float alpha = S.alpha*uAlpha*aDof*aMin*(1.0 - smoothstep(0.90, 1.0, t));
  alpha *= smoothstep(0.10, 0.60, depth);
  if (uMode == 2 || uMode == 4) alpha *= smoothstep(0.0, 0.015, t);

  if (uMode == 0) {
    float wx = wallX(id);
    float left = 1.0 - smoothstep(wx - 0.035, wx + 0.010, sx);
    alpha *= mix(1.0, mix(1.0, 0.04, left), ramp(uTau, 4.05, 4.45));
    // keep the left third calm during the hero
    alpha *= mix(smoothstep(0.02, 0.34, sx), 1.0, ramp(uTau, 4.0, 4.5));
  } else if (uMode == 1) {
    float w2 = wall2X(id);
    float left = 1.0 - smoothstep(w2 - 0.035, w2 + 0.010, sx);
    alpha *= mix(1.0, mix(1.0, 0.10, left), ramp(uTau, 8.5, 9.05));
    float q = S.az/max(S.az + S.len, 0.001);
    alpha *= mix(0.62, 1.0, smoothstep(q - 0.04, q + 0.04, t));
  }

  vCross = sgn;
  vAlpha = alpha;
  vCol   = mix(uColDeep, uColMain, clamp(S.bright*0.75 + 0.25, 0.0, 1.0));
  vShade = shade*(0.45 + 0.60*h11(id*3.7 + 1.3));
}
`;

export const FIBRE_FRAG = VERSION + UNIFORMS + `
in float vCross;
in float vAlpha;
in vec3  vCol;
in float vShade;
out vec4 outColor;

void main(){
  float x = vCross*1.6;
  float body = exp(-x*x*2.2);
  float core = exp(-x*x*8.0);
  float edge = 1.0 - smoothstep(0.78, 1.0, abs(vCross));
  vec3 c = vCol*(body*0.92) + uColHigh*(core*0.50);
  outColor = vec4(c*(vAlpha*vShade*0.52*edge), 1.0);
}
`;

export const SPRITE_VERT = VERSION + UNIFORMS + LIB + `
out vec2  vLocal;
out float vAlpha;
out vec3  vCol;

void main(){
  float id = float(gl_InstanceID);
  vec2 cnr = vec2(((gl_VertexID & 1) == 0) ? -1.0 : 1.0,
                  ((gl_VertexID & 2) == 0) ? -1.0 : 1.0);
  vec3 p = vec3(0.0);
  vec3 col = uColMain;
  float sizePx = 4.0;
  float alpha = 0.0;

  if (uMode == 2) {
    // subtle defocused bokeh discs
    vec2 h = h21(id + 3.7);
    float hh = worldHH(), hw = worldHW();
    p = vec3((h.x*2.6 - 1.3)*hw*0.9, (h.y*2.0 - 1.0)*hh*0.72, 0.35 + 0.5*h.y);
    p.x -= ramp(uTau, 3.2, 5.0)*0.35*hw;
    p.x -= fract(uTime*0.004*(0.4 + h.x) + h.x)*0.6*hw;
    p.y += sin(uTime*0.35 + id)*0.08*hh;
    sizePx = (7.0 + h.y*h.y*70.0)*uDpr;
    alpha = 0.10*ramp(uIntro, 0.45, 0.95)*(1.0 - ramp(uTau, 3.3, 4.5));
    if (h.x < 0.28) alpha = 0.0;
    col = mix(uColMain, uColDeep, h.x);
  } else {
    // bright beads sitting on the ragged vertical wall of the fan / brush
    float sid = id*3.0 + (uMode == 0 ? 200.0 : 400.0);
    Strand S;
    if (uMode == 0) S = mkFan(sid); else S = mkBrush(sid);
    float wx = (uMode == 0) ? wallX(sid) : wall2X(sid);
    float sx0 = screenX(posAt(S, 0.0));
    float sx1 = screenX(posAt(S, 1.0));
    if (wx > sx1 && wx < sx0) {
      p = wallHit(S, wx);
      p.y += (h11(id*9.1 + 2.0) - 0.5)*0.012*worldHH();
      float depth = (6.0 - camDolly()) - p.z;
      float r2 = h11(id*7.3 + 3.1);
      float big = step(r2, 0.08);
      sizePx = mix(3.0 + r2*r2*8.0, 22.0, big)*(6.0/max(depth, 0.5))*uDpr;
      alpha = (0.75 + 1.05*h11(id*4.1 + 17.0))*(1.0 - big*0.45);
      if (uMode == 0) {
        alpha *= ramp(uTau, 4.05, 4.50)*(1.0 - ramp(uTau, 5.30, 6.05));
      } else {
        alpha *= ramp(uTau, 8.45, 9.00)*(1.0 - ramp(uTau, 9.70, 10.30));
      }
      alpha *= ramp(uIntro, 0.55, 0.95);
      col = mix(uColHigh, uColMain, 0.45);
    }
  }

  vec4 c = toClip(p);
  vec2 ndc = c.xy/c.w + cnr*(sizePx/uRes);
  gl_Position = vec4(ndc*c.w, 0.0, c.w);
  vLocal = cnr;
  vCol   = col;
  vAlpha = alpha*uAlpha;
}
`;

export const SPRITE_FRAG = VERSION + `
precision highp float;
in vec2  vLocal;
in float vAlpha;
in vec3  vCol;
out vec4 outColor;

void main(){
  float r = length(vLocal);
  float d = 1.0 - smoothstep(0.30, 1.0, r);
  d *= d;
  outColor = vec4(vCol*d*vAlpha, 1.0);
}
`;

export const FULLSCREEN_VERT = VERSION + `
precision highp float;
out vec2 vUv;

void main(){
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  vUv = p;
  gl_Position = vec4(p*2.0 - 1.0, 0.0, 1.0);
}
`;

export const BLUR_FRAG = VERSION + `
precision highp float;
in vec2 vUv;
uniform sampler2D uTex;
uniform vec2 uDir;
out vec4 outColor;

void main(){
  vec3 c = vec3(0.0);
  float wsum = 0.0;
  for (int i = -4; i <= 4; i++) {
    float fi = float(i);
    float w = exp(-fi*fi*0.125);
    c += texture(uTex, vUv + uDir*fi).rgb*w;
    wsum += w;
  }
  outColor = vec4(c/max(wsum, 1e-4), 1.0);
}
`;

export const COMPOSITE_FRAG = VERSION + `
precision highp float;
in vec2 vUv;
uniform sampler2D uScene;
uniform sampler2D uBlur1;
uniform sampler2D uBlur2;
uniform float uBloom;
uniform float uExposure;
uniform float uLight;
uniform vec3  uBg;
out vec4 outColor;

void main(){
  vec3 c = texture(uScene, vUv).rgb
         + texture(uBlur1, vUv).rgb*(0.26*uBloom)
         + texture(uBlur2, vUv).rgb*(0.34*uBloom);

  if (uLight > 0.5) {
    float m = max(c.r, max(c.g, c.b));
    float inten = m*0.85 + dot(c, vec3(0.2126, 0.7152, 0.0722))*0.15;
    float a = 1.0 - exp(-inten*1.35*uExposure);
    vec3 hue = c/max(m, 1e-4);
    vec3 ink = hue*hue*0.52;
    float hot = clamp((inten - 2.2)*0.30, 0.0, 1.0);
    vec3 col = mix(uBg, mix(ink, hue*0.62, hot), clamp(a, 0.0, 1.0));
    outColor = vec4(sqrt(clamp(col, 0.0, 1.0)), 1.0);
  } else {
    vec3 t = 1.0 - exp(-c*0.95*uExposure);
    outColor = vec4(sqrt(clamp(uBg + t, 0.0, 1.0)), 1.0);
  }
}
`;
