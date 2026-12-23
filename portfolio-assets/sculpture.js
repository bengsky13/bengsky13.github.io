// Parametric tubes, shaded with a procedural studio environment. No network assets.
(() => {
  const canvas = document.querySelector('#knot');
  const tools = document.querySelector('.sculpture-tools');
  const motion = document.querySelector('#motion');
  const change = document.querySelector('#change-shape');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const gl = canvas.getContext('webgl2', {alpha:true, antialias:true, powerPreference:'low-power'});
  if (!gl) return;
  const vertex = `#version 300 es
  layout(location=0) in vec3 position;
  layout(location=1) in vec3 normal;
  layout(location=2) in vec3 coords;
  uniform vec3 angle;
  uniform float scale;
  out vec3 P, N, uv;
  mat2 rot(float r){return mat2(cos(r),sin(r),-sin(r),cos(r));}
  vec3 rotate(vec3 p){
    p.xy=rot(angle.z)*p.xy;
    p.yz=rot(angle.x)*p.yz;
    p.xz=rot(angle.y)*p.xz;
    return p;
  }
  void main(){
    P=rotate(position);
    N=rotate(normal);
    uv=coords;
    gl_Position=vec4(P.xy*scale,-P.z*0.15,1.-P.z*.042);
  }`;
  const fragment = `#version 300 es
  precision highp float;
  in vec3 P, N, uv;
  uniform float time;
  out vec4 color;
  float band(float x,float width,float blur) {
    return 1.-smoothstep(width,width+blur,abs(x));
  }
  void main(){
    vec3 n=normalize(N), v=normalize(vec3(0.,0.,23.81)-P);
    float f=pow(1.-abs(dot(n,v)),2.2);
    float seam=uv.x*228.;
    float phase=fract(seam)-.5;
    float aa=min(.5,fwidth(seam)*.5);
    float groove=(1.-smoothstep(.025,.052+aa,abs(phase)))*(1.-smoothstep(.12,.5,aa));
    vec3 tangent=normalize(cross(dFdx(P),n)*dFdy(uv.x)-cross(dFdy(P),n)*dFdx(uv.x));
    vec3 r=reflect(-v,normalize(n+tangent*.024*sin(seam*6.28318)));
    float y=r.y+.23*sin(r.x*4.+r.z*2.)+.12*r.x;
    float violet=smoothstep(-.6,.8,r.x+.48*r.z+.13*P.x);
    vec3 ice=mix(vec3(.12,1.,.9),vec3(.48,.29,1.),violet);
    vec3 metal=vec3(.021,.035,.063)+vec3(.057,.085,.115)*(.5+.5*r.y);
    metal+=ice*(.06+.3*pow(abs(r.x),4.));
    metal*=.36+.74*smoothstep(-.17,.07,y);
    metal+=vec3(.68,.85,1.)*(.87*band(y-.58,.115,.21)+.48*band(y+.64,.042,.16));
    metal+=vec3(.95,1.,1.)*(.84*band(y-.41,.012,.037)+.57*band(y+.54,.01,.015));
    metal+=ice*(.9*band(y+.22,.05,.13)+.32*band(y+.23,.1,.24));
    metal+=vec3(.33,.45,1.)*band(r.x-.72+.18*r.y,.014,.075);
    metal+=vec3(.59,.85,1.)*pow(max(0.,dot(r,normalize(vec3(-.5,.4,.8)))),22.);
    metal+=vec3(.19,.83,.78)*pow(max(0.,-r.x),12.);
    float lane=abs(fract(uv.y*3.+uv.x*6.)-.5);
    float w=min(.16,fwidth(lane));
    float inlay=1.-smoothstep(.078,.083+w,lane);
    metal*=1.-.83*inlay;
    metal*=1.-.48*groove;
    metal+=ice*band(lane-.093,.002,.006+w)*.45;
    metal*=uv.z*(.78+.12*P.z);
    metal+=f*(ice*.64+vec3(.25,.25,.31));
    float pulse=.5+.5*sin(uv.x*37.699-time*2.5+uv.y*6.283);
    metal+=ice*band(lane,.008,.012+w)*(.4+.95*pulse);
    metal+=ice*.23*exp(-lane*18.)*pulse;
    color=vec4(pow(max(metal,vec3(0.)),vec3(.84)),1.);
  }`;
  const program = gl.createProgram();
  for (const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
    const shader=gl.createShader(type);
    gl.shaderSource(shader,source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) return;
    gl.attachShader(program,shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program,gl.LINK_STATUS)) return;
  gl.useProgram(program);
  gl.enable(gl.DEPTH_TEST);
  // Twin orbital trails share the depth buffer so the loops eclipse them.
  const sparks=gl.createProgram();
  const trails=[`#version 300 es
    uniform float time, density;
    out float intensity;
    out vec3 tint;
    void main(){
      float lane=float(gl_VertexID/96);
      float t=float(gl_VertexID%96)/96.;
      float a=time*(.78+lane*.21)+lane*3.14-t*.95;
      vec3 p=vec3(cos(a)*.94,sin(a)*.44,sin(a)*.68);
      float b=lane*1.37-.48;
      p.xy=mat2(cos(b),sin(b),-sin(b),cos(b))*p.xy;
      gl_Position=vec4(p,1.);
      gl_PointSize=(t==0.?14.:2.3-1.1*t)*density;
      intensity=1.-t;
      tint=mix(vec3(.25,1.,.88),vec3(.72,.52,1.),lane);
    }`,`#version 300 es
    precision mediump float;
    in float intensity;
    in vec3 tint;
    out vec4 color;
    void main(){
      float d=length(gl_PointCoord-.5)*2.;
      float light=1.-smoothstep(.08,1.,d);
      if(intensity==1.) light=pow(light,4.)+.8*exp(-d*4.);
      color=vec4(tint+light*.3,min(1.,light*intensity));
    }`];
  for(let i=0;i<2;i++){
    const shader=gl.createShader(i?gl.FRAGMENT_SHADER:gl.VERTEX_SHADER);
    gl.shaderSource(shader,trails[i]);
    gl.compileShader(shader);
    gl.attachShader(sparks,shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(sparks);
  const hasTrails=gl.getProgramParameter(sparks,gl.LINK_STATUS);
  const tick=hasTrails && gl.getUniformLocation(sparks,'time');
  const density=hasTrails && gl.getUniformLocation(sparks,'density');
  gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  const uniforms = Object.fromEntries(['angle','scale','time'].map(k=>[k,gl.getUniformLocation(program,k)]));
  const {PI,cos,sin,hypot}=Math, tau=2*PI;
  const forms=[
    ['Trefoil',.76,t=>[sin(t)+2*sin(2*t), cos(t)-2*cos(2*t), -1.04*sin(3*t)]],
    ['Eclipse',.64,t=>[2.67*cos(t),2.67*sin(t),1.34*sin(4*t)]],
    ['Quatrefoil',.55,t=>[(2.12+.88*cos(4*t))*cos(3*t),(2.12+.88*cos(4*t))*sin(3*t),.97*sin(4*t)]]
  ];
  const unit=([x,y,z])=>{const d=hypot(x,y,z);return [x/d,y/d,z/d]};
  const cross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x];
  const steps=456, sides=60, indices=[];
  for(let i=0;i<steps;i++) for(let j=0;j<sides;j++){
    const k=i*(sides+1)+j, l=k+sides+1;
    indices.push(k,l,k+1,k+1,l,l+1);
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices),gl.STATIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  for(let i=0;i<3;i++){
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i,3,gl.FLOAT,false,36,i*12);
  }
  function build(which){
    const [name,radius,curve]=forms[which];
    const data=new Float32Array((steps+1)*(sides+1)*9);
    const samples=Array.from({length:48},(_,i)=>curve(tau*i/48));
    let offset=0;
    for(let i=0;i<=steps;i++){
      const t=tau*i/steps, p=curve(t), q=curve(t-.001);
      const tangent=unit(curve(t+.001).map((x,k)=>x-q[k]));
      const u=unit(cross(tangent,[0,0,1])), v=cross(tangent,u);
      for(let j=0;j<=sides;j++){
        const a=tau*j/sides;
        const n=u.map((x,k)=>x*cos(a)+v[k]*sin(a));
        const pos=p.map((x,k)=>x+radius*n[k]);
        // Occlusion from nearby loops, computed only when changing shape.
        let occ=0;
        for(const s of samples){
          const x=s[0]-pos[0],y=s[1]-pos[1],z=s[2]-pos[2];
          occ+=Math.max(0,x*n[0]+y*n[1]+z*n[2])/(.5+x*x+y*y+z*z)**2;
        }
        data.set([...pos,...n,i/steps,j/sides,Math.exp(-occ*radius*1.18)],offset);
        offset+=9;
      }
    }
    gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
    change.querySelector('span').textContent='0'+(which+1)+' / '+name;
  }
  let form=0, visible=false, playing=!reduce.matches, frame=0, last=0, time=0;
  let x=.08,y=-.12,z=-.36, pointer=null, dx=0,dy=0, transition=0;
  function draw(now){
    frame=0;
    const dt=Math.min(.05,(now-last)/1000);
    last=now;
    const animate=playing && !pointer && visible && !document.hidden;
    if(animate) time+=dt;
    if(transition>0){
      const before=transition;
      transition=Math.max(0,transition-dt*2.1);
      if(before>.5 && transition<=.5) build(form);
    }
    gl.uniform3f(uniforms.angle,x+.25*sin(time*.61),y+.46*sin(time*.45),z+time*.19+transition*PI);
    gl.uniform1f(uniforms.scale,(.228+.003*sin(time*1.2))*(1-.96*sin(transition*PI)));
    gl.uniform1f(uniforms.time,time);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_SHORT,0);
    if(hasTrails){
      gl.useProgram(sparks);
      gl.enable(gl.BLEND);
      gl.depthMask(false);
      gl.uniform1f(tick,time);
      gl.uniform1f(density,canvas.width/580);
      gl.drawArrays(gl.POINTS,0,192);
      gl.disable(gl.BLEND);
      gl.depthMask(true);
      gl.useProgram(program);
    }
    if(animate || transition>0) request();
  }
  function request(){if(!frame) frame=requestAnimationFrame(draw)}
  function resize(){
    const size=Math.min(1450,Math.round(canvas.clientWidth*Math.min(devicePixelRatio,2)));
    if(canvas.width===size && canvas.height===size) return;
    if(!size) return;
    canvas.width=canvas.height=size;
    gl.viewport(0,0,size,size);
    request();
  }
  function setMotion(value){
    playing=value;
    motion.title=playing?'Pause animation':'Play animation';
    motion.setAttribute('aria-label',motion.title);
    motion.querySelector('path').setAttribute('d',playing?'M8 6v12m8-12v12':'M6 4l13 8-13 8Z');
    canvas.parentElement.classList.toggle('active',playing);
    request();
  }
  motion.onclick=()=>setMotion(!playing);
  change.onclick=()=>{
    if(transition) return;
    form=(form+1)%forms.length;
    if(reduce.matches || !playing) build(form);
    else transition=1;
    request();
  };
  canvas.onpointerdown=e=>{
    if(pointer || e.button!==0) return;
    canvas.setPointerCapture(e.pointerId);
    pointer=e;
    dx=y;dy=x;
    canvas.parentElement.classList.add('touched');
  };
  canvas.onpointermove=e=>{
    if(pointer?.pointerId!==e.pointerId) return;
    y=dx-(e.clientX-pointer.clientX)*.012;
    x=dy-(e.clientY-pointer.clientY)*.012;
    request();
  };
  canvas.onlostpointercapture=()=>{pointer=null;request()};
  canvas.oncontextmenu=e=>e.preventDefault();
  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;
    canvas.parentElement.classList.toggle('offscreen',!visible);
    if(visible) request();
  }).observe(canvas);
  document.addEventListener('visibilitychange',request);
  reduce.addEventListener('change',()=>setMotion(!reduce.matches));
  canvas.addEventListener('webglcontextlost',()=>{
    tools.hidden=true;
    canvas.parentElement.classList.remove('live','active');
    playing=false;
  });
  build(0);
  resize();
  setMotion(playing);
  canvas.parentElement.classList.add('live');
  tools.hidden=false;
})();
