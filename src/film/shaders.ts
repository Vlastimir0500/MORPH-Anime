/** Shaders of the film.  Sky, sea, colours and light are illustration; masks and placements are data. */

export const quadVert = /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 1.0, 1.0); }`

const noise = /* glsl */`
// whole-number hash: neighbouring cells must agree exactly on the corner they share, on every GPU
float h21(vec2 p){ uvec2 q = uvec2(ivec2(floor(p)) + 32768); uint n = q.x*1597334677u ^ q.y*3812015801u; n ^= n >> 15; n *= 2246822519u; n ^= n >> 13; n *= 3266489917u; n ^= n >> 16; return float(n >> 8) / 16777216.0; }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float a=0.5, s=0.0; for(int i=0;i<5;i++){ s+=a*vn(p); p=mat2(1.6,1.2,-1.2,1.6)*p+7.1; a*=0.5; } return s; }
float cell(vec2 p){ vec2 i=floor(p), f=fract(p); float m=1.0; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y), r=g+vec2(h21(i+g),h21(i+g+vec2(37.0,113.0)))-f; m=min(m,dot(r,r)); } return 1.0-sqrt(m); }
float puff(vec2 p){ return cell(p)*0.62+cell(p*2.3+5.0)*0.26+cell(p*5.1+2.0)*0.12; }`

/** A painted night sky over a black sea.  `dawn` carries it from midnight to first light across the film. */
export const skyFrag = /* glsl */`
varying vec2 vUv;
uniform float time, horizon, dawn, cloud, stars, alpha, sea, pan, aspect, tall; uniform vec2 sun; uniform float glow; uniform vec3 tint;
${noise}
void main(){
  vec2 p = vec2((vUv.x-0.5)*aspect, vUv.y-horizon);
  vec3 zen = mix(vec3(0.0005,0.0009,0.0024), vec3(0.012,0.016,0.052), dawn);
  vec3 mid = mix(vec3(0.0012,0.0036,0.0090), vec3(0.075,0.034,0.125), dawn);
  vec3 low = mix(vec3(0.0030,0.0150,0.0260), vec3(0.95,0.34,0.14), dawn);
  vec3 col;
  float up = p.y > 0.0 ? p.y : -p.y*2.2*(1.0-sea);
  col = mix(low, mid, 1.0-exp(-up*mix(9.0,6.0,dawn)));
  col = mix(col, zen, smoothstep(0.10,0.75,up));
  col += tint*exp(-up*5.0);
  vec2 s = vec2((sun.x-0.5)*aspect, sun.y-horizon);
  float ds = length((p-s)*vec2(0.75,1.0));
  vec3 sunc = mix(vec3(0.16,0.55,0.75), vec3(1.0,0.60,0.26), dawn);
  col += sunc*glow*(0.34*exp(-ds*5.0) + 0.9*exp(-ds*26.0));
  if (p.y > 0.0) {
    // stars
    if (stars > 0.0) for (int k=0;k<2;k++){ float sc = k==0?34.0:74.0; vec2 q = (p+vec2(pan*0.12,0.0))*sc, i=floor(q), f=fract(q)-0.5; float r=h21(i+float(k)*17.0);
      vec2 o=(vec2(h21(i+vec2(3.0,71.0)),h21(i+vec2(97.0,9.0)))-0.5)*0.7; float tw=0.6+0.4*sin(time*(0.6+2.0*r)+r*40.0);
      col += stars*step(0.86,r)*tw*smoothstep(0.075,0.0,length(f-o))*mix(vec3(0.5,0.75,1.0),vec3(1.0,0.85,0.7),h21(i+vec2(13.0,5.0)))*smoothstep(0.02,0.3,p.y)*(k==0?0.75:0.35); }
    // towering clouds in flat painted tones: round heads, lit from where the light stands
    if (cloud > 0.0) for (int k=0;k<3;k++) {
      float fk = float(k), par = pan*(0.5+fk*0.6)+time*0.0012*(1.0+fk), x = p.x+par+fk*3.7;
      float tower = pow(vn(vec2(x*1.25+fk*9.0,fk*4.0)),2.2)*(0.46-fk*0.13)*tall + 0.035 - fk*0.012;
      vec2 q = vec2(x,p.y)*(7.0+fk*3.0); q += 0.35*vec2(vn(q*1.3),vn(q*1.3+9.0));
      float pf = puff(q);
      float d = tower + (pf-0.62)*0.16*mix(0.55,1.0,tall)/(1.0+fk*0.5) - p.y;
      if (d < -0.02) continue;
      vec2 L = normalize(s-p+vec2(0.0,0.45));
      float lit = puff(q + L*0.42) , facing = clamp((pf-lit)*2.6+0.42,0.0,1.0);
      facing = mix(facing, floor(facing*3.0+0.5)/3.0, 0.65);
      float rim = exp(-max(d,0.0)*34.0), near = exp(-length((p-s)*vec2(0.8,1.0))*(2.0-dawn*0.9));
      vec3 dark = mix(vec3(0.0011,0.0030,0.0072), vec3(0.060,0.030,0.115), dawn)*(1.0+0.25*fk);
      vec3 lite = mix(vec3(0.010,0.045,0.072), vec3(0.95,0.36,0.22), dawn);
      vec3 cc = mix(dark, lite, facing*(0.16+0.95*near)) + lite*rim*(0.25+1.7*near)*mix(0.8,0.75,dawn);
      cc = mix(cc, low+tint, exp(-p.y*13.0)*0.75);                     // haze where they meet the water
      col = mix(col, cc, smoothstep(0.0,0.006,d)*cloud);
    }
  } else if (sea > 0.0) {
    float dep = -p.y, z = 0.09/(dep+0.012);
    vec2 q = vec2(p.x*z*1.1+pan*0.4, z*3.4 - time*0.16);
    float rip = vn(q*vec2(1.0,4.6)+vec2(0.0,time*0.3))*0.6 + vn(q*vec2(2.7,11.0)-vec2(time*0.25,0.0))*0.4;
    vec3 wcol = mix(low*0.20, zen*0.9, smoothstep(0.0,0.30,dep));
    float path = exp(-pow((p.x-s.x)/(0.045+dep*0.55),2.0));
    wcol += sunc*glow*path*smoothstep(0.56,0.80,rip)*(0.55*exp(-dep*3.5));
    wcol += (low*0.35+tint*0.4)*smoothstep(0.66,0.86,rip)*exp(-dep*7.0)*0.5;
    col = mix(col, wcol, sea);
  }
  gl_FragColor = vec4(col*alpha, 1.0);
}`

/** Adds the drawn layer to the picture as light, and mirrors both in the water below the horizon. */
export const inkFrag = /* glsl */`
varying vec2 vUv; uniform sampler2D tDiffuse, tInk; uniform float horizon, mirror, gain, time, dim;
${noise}
vec3 lin(vec3 c){ return c*(c*(c*0.305306011+0.682171111)+0.012522878); }
void main(){
  vec4 base = texture2D(tDiffuse, vUv), ink = texture2D(tInk, vUv);
  vec3 col = base.rgb*(1.0-dim);
  float dep = horizon - vUv.y;
  if (mirror > 0.0 && dep > 0.0) {
    float z = 0.09/(dep+0.012);
    float n = vn(vec2(vUv.x*26.0*z*0.4, z*16.0 - time*0.8))-0.5, m = vn(vec2(vUv.x*70.0*z*0.4+5.0, z*44.0 + time*1.1))-0.5;
    vec3 mi = vec3(0.0), mb = vec3(0.0);
    float j = h21(gl_FragCoord.xy+0.5);
    for (int i=0;i<7;i++) { float o=(float(i)+j)/7.0-0.5;
      vec2 r = vec2(vUv.x + (n*0.020+m*0.010)*(0.3+dep*3.4) + o*0.006, 2.0*horizon - vUv.y + (n*0.05+m*0.03)*(0.10+dep*1.4) + o*(0.012+dep*0.34));
      mi += lin(texture2D(tInk, r).rgb); mb += texture2D(tDiffuse, r).rgb; }
    float f = mirror*exp(-dep*3.4)*(0.62+0.9*smoothstep(-0.25,0.35,n+m*0.6));
    col += (mi*gain*0.62 + mb*0.22)/7.0*f;
  }
  col = col*(1.0-ink.a*0.88) + lin(ink.rgb)*gain;
  gl_FragColor = vec4(col, 1.0);
}`

/** Lens and film: streaks from the brightest light, tone curve, vignette and grain. */
export const gradeFrag = /* glsl */`
varying vec2 vUv; uniform sampler2D tDiffuse; uniform float exposure, streak, fade, grain, seed, vignette, warm, aspect, flash;
float h(vec2 p){ p = fract(p*vec2(443.897,441.423)); p += dot(p,p.yx+19.19); return fract((p.x+p.y)*p.x); }
void main(){
  vec2 q = vUv-0.5; float r2 = dot(q*vec2(aspect/1.78,1.0),q*vec2(aspect/1.78,1.0));
  vec2 ca = q*r2*0.0075;
  vec3 c = vec3(texture2D(tDiffuse,vUv+ca).r, texture2D(tDiffuse,vUv).g, texture2D(tDiffuse,vUv-ca).b);
  if (streak > 0.001) { vec3 s = vec3(0.0);
    float j=h(vUv*vec2(1920.0,1080.0)+3.0)-0.5; for (int i=-14;i<=14;i++){ float x=(float(i)+j)/14.5; vec3 t = texture2D(tDiffuse, vUv+vec2(x*abs(x)*0.34,0.0)).rgb; s += max(t-1.3,0.0)*(1.0-abs(x)); }
    c += s*streak*0.052*vec3(0.35,0.80,1.0); }
  c *= exposure;
  c = mix(c, c*vec3(1.10,1.0,0.88), warm);
  c += flash*vec3(0.75,0.92,1.0);
  c = 1.0-exp(-c*1.25);                       // highlights roll off towards white, like light on film
  c = mix(c, c*c*(3.0-2.0*c), 0.45);
  c *= 1.0 - vignette*smoothstep(0.10,0.62,r2*1.25);
  c = pow(max(c,0.0), vec3(1.0/2.2));
  c += (h(vUv*vec2(1920.0,1080.0)+seed)-0.5)*grain;
  gl_FragColor = vec4(c*fade, 1.0);
}`

export const sheetVert = /* glsl */`varying vec2 vUv; varying vec3 vPos; void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.0); vPos=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`
export const layerFrag = /* glsl */`
uniform sampler2D map; uniform int channel; uniform vec3 color; uniform float opacity, gain, sweep; varying vec2 vUv;
void main(){ vec3 t=texture2D(map,vUv).rgb; float m = channel==0?t.r:channel==1?t.g:t.b;
  float s = smoothstep(0.0,0.05,sweep-vUv.x*0.85-vUv.y*0.15); float e = exp(-abs(sweep-vUv.x*0.85-vUv.y*0.15)*34.0)*step(sweep,0.995);
  float q = pow(m,1.8); float a = smoothstep(0.05,0.7,m)*opacity*s; if (a<0.004) discard;
  gl_FragColor = vec4(color*(gain*(0.22+1.5*q)+e*5.0), a); }`
export const dieFrag = /* glsl */`
uniform sampler2D p0,p1,p2,p3; uniform float opacity, lum, scan; uniform vec3 key; uniform float keyGain; varying vec2 vUv; varying vec3 vPos;
vec3 film(float x){ return 0.5+0.5*cos(6.28318*(x+vec3(0.02,0.36,0.62))); }
void main(){
  vec3 a=texture2D(p0,vUv).rgb,b=texture2D(p1,vUv).rgb,c=texture2D(p2,vUv).rgb,d=texture2D(p3,vUv).rgb;
  vec3 V=normalize(cameraPosition-vPos), N=vec3(0,1,0);
  float metal=c.r*0.35+c.b*0.45+d.g*0.9+b.g*0.2;
  vec3 col=vec3(0.0022,0.0030,0.0050);
  col=mix(col,vec3(0.006,0.022,0.030),a.g*0.8); col=mix(col,vec3(0.030,0.013,0.078),a.b*0.6); col=mix(col,vec3(0.005,0.036,0.054),b.g*0.6);
  col=mix(col,vec3(0.008,0.082,0.118),c.r*0.5); col=mix(col,vec3(0.044,0.022,0.135),c.b*0.5); col=mix(col,vec3(0.064,0.074,0.098),d.g*0.8);
  float nv=max(dot(N,V),0.0), fres=pow(1.0-nv,3.0); vec3 tint=film(nv*1.7+vUv.x*0.35+metal*0.18), R=reflect(-V,N);
  float s1=pow(max(dot(R,normalize(key)),0.0),18.0), s2=pow(max(dot(R,normalize(vec3(0.75,0.45,-0.35))),0.0),14.0);
  col+=(0.12+metal)*(s1*vec3(0.34,0.52,0.60)*keyGain+s2*vec3(0.22,0.13,0.40))*mix(vec3(1.0),tint*1.6,0.6);
  col+=tint*fres*(0.04+0.06*metal);
  float sw=exp(-abs(scan-vUv.x)*26.0)*step(0.0,scan)*step(scan,1.2); col+=(0.15+metal)*sw*vec3(0.25,0.95,1.2);
  gl_FragColor=vec4(col*lum,opacity); }`

/** Placed cells as a low city: position and width are from the layout, the heights are invented. */
export const cellVert = /* glsl */`
attribute vec3 iPos; attribute vec3 iColor; attribute float iW, iGlow, iGroup, iH; uniform float rise, focusGroup, focus, hScale; varying vec3 vC; varying float vG, vT, vD; varying vec3 vP;
void main(){ float on=1.0-step(0.5,abs(iGroup-focusGroup)); vD=mix(1.0,mix(0.10,1.0,on),focus); vG=max(iGlow,on*focus*(0.35+0.4*iGlow)); vC=iColor; vT=position.y+0.5;
  float h=(0.010+iH*rise+0.16*iGlow*iGlow)*hScale; vec3 p=position*vec3(iW,h,0.0378); p.y+=0.5*h; vP=p+iPos; gl_Position=projectionMatrix*modelViewMatrix*vec4(vP,1.0); }`
export const cellFrag = /* glsl */`
uniform float opacity, lit; varying vec3 vC; varying float vG, vT, vD; varying vec3 vP;
void main(){ float e=vG*vG*(0.30+0.70*vT); float w=step(0.62,fract(vP.x*31.0))*step(0.5,fract(vP.y*46.0))*(1.0-smoothstep(0.96,1.0,vT))*lit;
  vec3 c=vC*(0.050+0.050*vT+1.45*e+0.16*w)*vD + vec3(0.85,0.95,1.0)*e*e*0.55*vD; gl_FragColor=vec4(c,opacity*(0.35+0.65*vD)); }`

export const treeVert = /* glsl */`attribute float depth; varying float vD; void main(){ vD=depth; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`
export const treeFrag = /* glsl */`uniform float phase, opacity; varying float vD; void main(){ float d=vD-phase; float p=(d>0.0?exp(-d*d*400.0):exp(d*6.0))*(1.0-smoothstep(1.0,1.5,phase));
  gl_FragColor=vec4(mix(vec3(0.06,0.14,0.24),vec3(0.35,1.1,1.5),p),(0.06+0.6*p)*opacity); }`

/** The lattice of candidate programs: a point goes out when a window's plane sweeps past it. */
export const latVert = /* glsl */`
attribute float iK; uniform float size, cuts[6], grow, survivors, pulse; varying vec3 vC; varying float vA;
float cutBy(float v, float lo, float hi, float u){ if(u<=0.0) return 1.0; float s=max(lo-v,v-hi); float reach=mix(34.0,0.0,u); return 1.0-smoothstep(reach-1.2,reach,s); }
void main(){ vec3 p=position; float x=p.x,y=p.y,z=p.z;
  float a=cutBy(4.0+x,13.0,27.0,cuts[0])*cutBy(8.0+x+z,33.0,47.0,cuts[1])*cutBy(10.0+y+z,35.0,50.0,cuts[2])*cutBy(12.0+y+z,35.0,50.0,cuts[3])*cutBy(6.0+y,15.0,30.0,cuts[4])*cutBy(8.0+y,15.0,30.0,cuts[5]);
  float born=smoothstep(0.0,1.0,grow*2.2-(x+y+z)/96.0*1.2);
  float ok=step(0.5,iK)*survivors;
  vC=mix(vec3(0.08,0.20,0.31),vec3(0.035,0.21,0.30)*(1.0-0.72*pulse),ok);
  float best=step(length(p-vec3(16.0,15.0,16.0)),0.3)*pulse; vC=mix(vC,vec3(1.6,0.85,0.25),best);
  vA=a*born*mix(0.55,1.0,ok);
  vec4 q=modelViewMatrix*vec4((p-vec3(16.0))*0.1,1.0); gl_Position=projectionMatrix*q; gl_PointSize=size*(0.42+(0.62-0.25*pulse)*ok+1.1*best)/-q.z*a*born; }`
export const latFrag = /* glsl */`varying vec3 vC; varying float vA; uniform float opacity; void main(){ vec2 q=gl_PointCoord*2.0-1.0; float r=dot(q,q); if(r>1.0) discard; float s=sqrt(1.0-r);
  gl_FragColor=vec4(vC*(0.35+0.85*s+0.8*smoothstep(0.75,1.0,s)),vA*opacity*smoothstep(1.0,0.7,r)); }`
