// The interior extension shares Blood XR's instancing, view blocks, materials, multiview and targets.
// All distances in this file are in metres unless a miniature root is active.
export const LANDSCAPE = `
uniform mediump sampler2D u_landscape;
vec3 landscape(highp vec3 ray, float blur) {
  float daylight = e_rooms[14].x;
  highp vec2 uv = vec2(0.5 + atan(ray.x,-ray.z) * 0.405, 0.493 - asin(clamp(ray.y,-1.,1.)) * 0.946);
  vec3 film = textureLod(u_landscape, vec2(uv.x,clamp(uv.y,0.002,0.998)), blur).rgb;
  vec3 blue = vec3(0.08,0.14,0.28);
  vec3 sun = mix(blue,vec3(1.0,0.985,0.96),daylight);
  vec3 outside = mix(film * 0.17,film * (1.27 / max(vec3(1.0)-film*0.89,0.15)),daylight) * sun;
  outside += mix(vec3(0.005,0.012,0.026),vec3(0.104,0.09,0.068),daylight);
  return mix(outside,e_top.rgb*1.24,smoothstep(0.42,0.8,ray.y));
}
`

export const INTERIOR = `
#if SHADE == LIT
in highp vec3 design_world;
in highp vec3 design_local;
in highp vec3 design_unit;
in mediump vec3 design_normal;
uniform mediump sampler2D u_noise;
uniform highp sampler2DShadow u_solar;
uniform mediump sampler3D u_occlusion;
uniform mediump sampler3D u_daylight;
uniform mediump sampler2D u_timber;
uniform mediump samplerCube u_probe;
uniform mediump sampler2D u_prints;
${LANDSCAPE}

#define DAY_SKY 1.75
#define DAY_BASE 0.27
highp float randomCell(highp vec2 p) {
  highp vec3 a = fract(p.xyx * vec3(0.1031,0.1030,0.0973));
  a += dot(a,a.yzx+33.33);
  return fract((a.x+a.y)*a.z);
}

// Position in the cached orthographic shadow map. Its axis is chosen from the same sun as the BRDF.
float sunExposure(highp vec3 p, vec3 n) {
  highp vec3 l=e_sun.xyz;
  highp vec3 right=normalize(vec3(l.z,0.,-l.x));
  highp vec3 up=cross(l,right);
  highp float span=length(e_rooms[1].xyz)*2.055;
  highp vec3 local=(p-e_rooms[0].xyz)+n*(span*0.00061);
  highp vec3 q=vec3(dot(local,right),dot(local,up),-0.5*dot(local,l))/span+0.5;
  q.z-=0.00016;
  if (max(abs(q.x-0.5),abs(q.y-0.5))>0.499) return 0.0;
  highp vec2 d=vec2(0.94,0.41)/float(textureSize(u_solar,0).x);
  vec3 offset=vec3(d,0.);
  vec3 across=vec3(-d.y,d.x,0.);
  return (texture(u_solar,q+offset)+texture(u_solar,q-offset)+texture(u_solar,q+across)+texture(u_solar,q-across))*0.25;
}

vec3 surfaceColor(vec3 color, inout float roughness, inout vec3 n) {
  int k=int(m_params.x+0.5);
  vec3 an=abs(design_normal);
  highp vec2 st=an.y>max(an.z,an.x) ? design_local.xz : an.x>an.z ? design_local.zy : design_local.xy;
  highp vec2 uv=an.y>max(an.z,an.x) ? design_unit.xz : an.x>an.z ? design_unit.zy : design_unit.xy;
  if(k==50 || m_params.z>1.5)st=design_local.xy;
  highp vec2 p=st;
  // How closely the surface is being looked at: whole at arm's length, gone from across the room.
  float footprint=length(fwidth(st));
  float close=1.-smoothstep(0.0005,0.0017,footprint);
  vec4 noise=texture(u_noise,p*0.84);
  float fine=texture(u_noise,p*12.0).g-0.5;
  float far=1.0-smoothstep(0.002,0.03,footprint);
  float bump=0.0;
  if(k==4 || k==5 || k==12 || k==13 || k==18 || k==31 || k==37) {
    float join=0.;
    float plank=1.;
    if(k==12 || k==13 || k==31 || k==37) {
      if(k==13) {
        // Two alternating families of diagonal parquet fingers, with aspect ratio 6:1.
        highp vec2 a=vec2(st.x+st.y,st.y-st.x)*5.05;
        highp vec2 cell=floor(a);
        float orientation=step(6.0,mod(cell.x-cell.y,12.0));
        highp float along=mix(mod(a.x-cell.y,12.),mod(a.y-cell.x+5.,12.),orientation);
        highp float shortSide=mix(fract(a.y),fract(a.x),orientation);
        highp vec2 pair=mix(vec2(cell.y,floor((cell.x-cell.y)/12.)),vec2(cell.x+145.,floor((cell.y-cell.x+5.)/12.)),orientation);
        float index=randomCell(pair);
        highp vec2 edge=vec2(min(shortSide,1.-shortSide),min(along,6.0-along));
        join=1.-smoothstep(0.001,0.014+length(fwidth(st))*3.6,min(edge.x,edge.y));
        plank=0.84+0.28*index;
        st=vec2(along*0.121+index*1.13,shortSide*0.137+index*2.6);
      } else {
        highp vec2 a=(k==31 ? p.yx : p)/vec2(1.91,0.185);
        if(k==12) a.x+=floor(a.y)*0.43;
        else a.x*=0.05;
        highp vec2 edge=(0.5-abs(fract(a)-0.5))*vec2(1.91,0.185);
        join=1.-smoothstep(0.0004,0.0017+length(fwidth(st))*0.44,k==31?edge.y:min(edge.x,edge.y));
        float index=randomCell(floor(a));
        plank=0.858+index*0.253;
        st=vec2(a.x*1.71,a.y*0.185+index*1.33);
      }
    } else if(k==18) {
      highp float flute=fract(st.x*21.);
      plank=0.55+0.52*smoothstep(0.,0.22,sin(flute*3.14159));
      st=st.yx;
    } else if(an.y < 0.7 && abs(design_unit.y)>0.01 && abs(design_normal.z)>0.1) st=st.yx;
    vec3 grain=texture(u_timber,st*vec2(0.66,1.74)).rgb;
    color*=plank*(1.-0.38*join)*(0.52+0.97*grain.r);
    color*=mix(vec3(0.96,0.907,0.825),vec3(1.05,1.1,1.14),grain.g);
    roughness+=0.21*(grain.r-0.5)+join*0.23;
    bump=0.018;
    if(close>0.) {
      // Open pores, drawn out along the grain.
      vec4 pores=textureLod(u_noise,st*vec2(5.3,83.),max(0.,log2(footprint*21000.)-0.5));
      color*=1.-close*(0.42*smoothstep(0.54,0.72,pores.g)-0.05);
      roughness+=0.12*close*(pores.g-0.5);
    }
  } else if(k==6 || k==7) {
    highp vec2 warp=(noise.ba-0.5)*0.052;
    vec4 clouds=texture(u_noise,p*0.45+warp);
    vec4 vein=texture(u_noise,p*1.03+warp*0.51);
    float veins=(1.-smoothstep(0.008,0.041,clouds.r))+(1.-smoothstep(0.,0.024,vein.r))*0.53;
    if(k==6) {
      vec3 line=mix(vec3(0.85,0.673,0.47),vec3(0.096,0.071,0.053),step(1.15,dot(color,vec3(1.))));
      color=mix(color*(0.69+clouds.g*0.53+vein.g*0.11),line,clamp(veins*(0.26+noise.g*0.69),0.,0.88));
    } else {
      color*=0.823+0.28*texture(u_noise,st*vec2(0.3,3.2)).g+0.126*noise.g+0.105*fine;
      bump=0.023;
    }
    if(close>0.) {
      // Crystals in the stone.
      vec4 salt=textureLod(u_noise,p*31.,max(0.,log2(footprint*7900.)));
      color*=1.+close*0.34*(salt.g-0.5);
      roughness+=close*0.2*(salt.r-0.5);
    }
  } else if(k==14 || k==15 || k==29 || k==26) {
    highp vec2 a=st/(k==15 ? vec2(0.135,0.245) : k==14 ? vec2(0.433) : vec2(0.615));
    if(k==15) a.x+=mod(floor(a.y),2.)*0.5;
    if(k==14) a=vec2(a.x+a.y,a.y-a.x)*0.70711;
    highp vec2 edge=0.5-abs(fract(a)-0.5);
    float seam=1.-smoothstep(0.003,0.008+min(0.07,length(fwidth(a))*0.54),min(edge.x,edge.y));
    float index=randomCell(floor(a));
    if(k==14 && mod(floor(a.x)+floor(a.y),2.)>0.5) color=vec3(0.68,0.59,0.48);
    if(k==26) {
      highp vec2 v=fract(st*47.)-0.5;
      color=mix(color,vec3(index,0.23,0.09),0.5*(1.-smoothstep(0.13,0.16,length(v)))*far);
    }
    color=mix(color*(0.83+0.27*index+0.12*noise.g),vec3(0.145,0.122,0.106),seam*0.83);
    roughness+=seam*0.35;
    bump=k==15 ? 0.081 : 0.027;
  } else if(k==16 || k==17) {
    highp vec2 a=vec2(st.x*5.,st.y*2.6);
    float stripe=abs(fract(a.x)-0.5);
    float line=1.-smoothstep(0.021,0.039,stripe);
    if(k==16) {
      a.x+=0.14*sin(a.y*6.28318);
      highp vec2 b=fract(a)-0.5;
      b.x=abs(b.x);
      float leaf=length(vec2(b.x-0.18,b.y-(b.x-0.18)*0.9)*vec2(4.7,8.));
      line=1.-smoothstep(0.93,1.04,leaf);
    }
    color*=1.-line*0.39+0.04*fine;
  } else if(k==32 || k==33) {
    // Alternating half laps, individual clay colours, irregular edges and recessed mortar.
    bool stone=k==33;
    highp vec2 scale=stone?vec2(0.383,0.171):vec2(0.237,0.079);
    highp vec2 q=(st+(noise.ba-0.5)*(stone?0.013:0.0021))/scale;
    highp float row=floor(q.y);
    q.x+=stone ? randomCell(vec2(row,4.))*0.76 : mod(row,2.)*0.5;
    if(stone) q.x*=0.8+0.63*randomCell(vec2(row,3.));
    highp vec2 edge=(0.5-abs(fract(q)-0.5))*scale;
    float face=smoothstep(0.002,0.007+0.006*(1.-far),min(edge.x,edge.y));
    vec2 id=floor(q);
    float cut=randomCell(id);
    vec3 variation=vec3(0.657)+vec3(0.67,0.58,0.502)*cut+vec3(0.04,0.12,0.16)*randomCell(id+2.);
    vec3 joint=stone?vec3(0.097,0.076,0.057):vec3(0.44,0.371,0.282);
    color=mix(joint,color*variation*(0.72+noise.g*0.48+fine*0.279),face);
    n=normalize(n+vec3(0.,(fract(q.y)-0.5)*(1.-face)*far*0.69,0.));
    bump=stone?0.227:0.109;
  } else if(k==34 || k==39) {
    highp vec2 a=st*vec2(116.,340.);
    if(k==34) {
      float strand=randomCell(vec2(1.,floor(a.y)));
      color*=(0.81+0.33*strand+0.1*noise.g+0.048*cos(a.x*6.28)*far);
    } else {
      vec2 check=smoothstep(vec2(0.45),vec2(0.55),fract(st*18.7));
      color=mix(color,vec3(0.82,0.749,0.591),0.47*(check.x+check.y));
      color*=0.97+0.16*fine+0.08*noise.g;
    }
    bump=0.078;
  } else if(k==35) {
    highp vec2 q=st*vec2(3.8,4.49);
    q.x+=mod(floor(q.y),2.)*0.5;
    vec2 b=fract(q)-0.5;
    if(b.y>0.0 && length(b*vec2(1.,1.17))>0.5) b=vec2(b.x-sign(b.x)*0.5,b.y-1.0);
    b.y+=0.5;
    float r=length(b);
    float radial=abs(fract(atan(b.x,b.y)*2.8648)-0.5);
    float gild=max(1.-smoothstep(0.012,0.022,abs(r-0.764)),1.-smoothstep(0.014,0.035,radial));
    color=mix(color*(0.72+r*0.394),vec3(0.748,0.446,0.167),gild*0.832);
    roughness-=gild*0.46;
  } else if(k==36 || k==45) {
    highp vec2 q=st*(k==36?4.7:32.3);
    if(k==45) {q.y*=1.1547;q.x+=mod(floor(q.y),2.)*0.5;}
    vec2 b=fract(q)-0.5;
    float index=randomCell(floor(q));
    float edge;
    if(k==36) {
      float petal=length(abs(b)-vec2(0.251,0.0));
      float leaf=length(abs(b.yx)-vec2(0.251,0.0));
      float dist=min(petal,leaf);
      float white=1.-smoothstep(0.162,0.173,dist);
      color=mix(color,vec3(0.781,0.724,0.62),white);
      color=mix(color,vec3(0.647,0.291,0.121),1.-smoothstep(0.066,0.079,length(b)));
      edge=smoothstep(0.486,0.496,max(abs(b.x),abs(b.y)));
    }else edge=smoothstep(0.416,0.47,length(b*vec2(1.,0.866)));
    color=mix(color*(0.857+0.288*index+0.07*fine),vec3(0.611,0.538,0.462),edge);
    roughness+=0.29*edge;
    bump=0.045;
  } else if(k==38) {
    highp vec2 q=st*4.6;
    q.x+=mod(floor(q.y),2.)*0.5;
    vec2 b=fract(q)-0.5;
    float r=length(b);
    float edge=0.22+0.055*cos(atan(b.y,b.x)*7.0);
    float ink=1.-smoothstep(edge-0.01,edge+0.01,r+(noise.r-0.5)*0.03);
    float dots=1.-smoothstep(0.028,0.042,abs(r-0.084));
    vec3 paper=vec3(0.804,0.684,0.5);
    color=mix(paper,color,ink*(1.-dots));
    color*=0.938+0.147*noise.g+0.111*fine;
  } else if(k>=40 && k<=43) {
    highp vec2 panel=vec2(float((k-40)%2),float((k-40)/2));
    highp vec2 spot=panel*0.5+0.25+vec2(uv.x,-uv.y)*0.485;
    vec3 paint=texture(u_prints,spot).rgb;
    color=paint*(0.946+0.172*color+0.08*fine);
    bump=0.036;
  } else if(k==44) {
    float chips=texture(u_noise,p*0.53).r*0.82+noise.r*0.18+fine*0.085;
    float plaster=smoothstep(0.019,0.08,chips);
    color=mix(vec3(0.124,0.073,0.041),color*(0.59+0.621*noise.g+fine*0.27),plaster);
    bump=0.197;
  } else if(k==46 || k==47) {
    vec2 warp=texture(u_noise,p*3.37).ba-0.5;
    vec3 aim=k==46?vec3(sin(st.x*406.4),0.,sin(st.x*406.4)):vec3(warp.x,warp.y,warp.x);
    n=normalize(n+(aim-n*dot(aim,n))*(k==46?0.398:0.261)*far);
    color*=0.913+0.21*noise.g;
  } else if(k==22) {
    // Cut paper, terracotta fields and a thin drawn horizon.
    highp vec2 a=uv+0.5;
    vec3 ink=color;
    color=vec3(0.763,0.681,0.521);
    if(a.y<0.62+sin(a.x*5.4)*0.11) color=ink*1.18;
    if(length((a-vec2(0.66,0.683))*vec2(1.3,1.))<0.174) color=vec3(0.67,0.266,0.104);
    if(a.y<0.3+sin(a.x*3.88+2.7)*0.186) color=vec3(0.047,0.061,0.054);
    if(abs(length((a-0.25)*vec2(1.3,1.))-0.41)<0.005) color=vec3(0.854,0.621,0.354);
    color*=0.92+0.16*noise.g+fine*0.108;
  } else if(k==20) {
    color*=0.81+0.29*noise.g+0.14*uv.y;
    color+=vec3(0.011,0.018,0.002)*(1.0-smoothstep(0.0,0.014,abs(uv.x)));
  } else if(k==50) {
    // Three stitched points run down the back of the hand. Its uv lies one metre to the side of the palm's.
    float grain=texture(u_noise,p*9.7).g-0.5;
    color*=1.+0.11*grain*far+0.05*(noise.g-0.5);
    if(st.x>0.8) {
      highp vec2 q=vec2(st.x-1.,st.y);
      float run=smoothstep(0.034,0.038,q.y)*(1.-smoothstep(0.082,0.086,q.y));
      for(int i=0;i<3;i++) {
        float f=float(i);
        highp float x=mix(-0.0085+f*0.0095,-0.0135+f*0.0205,clamp((q.y-0.034)/0.052,0.,1.2));
        highp float d=abs(q.x-x);
        float groove=1.-smoothstep(0.0002,0.0017,d);
        float thread=(1.-smoothstep(0.0003,0.0009,d))*smoothstep(0.24,0.3,abs(fract(q.y*260.)-0.5));
        color*=1.-0.36*groove*run;
        color=mix(color,vec3(0.45,0.2,0.09),thread*run*0.8);
      }
    }
    bump=0.05;
  } else if(k==51) {
    // Pores and a little unevenness. Anything bolder reads as dirt at arm's length.
    color*=1.+0.06*(noise.g-0.5)+0.05*fine*far;
    // Cheeks and the tip of the nose have a little more blood in them.
    highp vec3 q=vec3(abs(design_local.x),design_local.yz);
    float glow=exp(-dot(q-vec3(0.05,-0.017,0.068),q-vec3(0.05,-0.017,0.068))*1700.)+0.7*exp(-dot(q-vec3(0.,-0.018,0.108),q-vec3(0.,-0.018,0.108))*5200.);
    color*=mix(vec3(1.),vec3(1.05,0.79,0.75),min(glow,1.)*0.62);
    bump=0.012;
  } else if(k==52) {
    // Strands fall from the crown.
    highp float around=atan(design_local.x,design_local.z);
    float strand=texture(u_noise,vec2(around*2.6,design_local.y*0.7)).g-0.5;
    float hairs=texture(u_noise,vec2(around*9.,design_local.y*1.3)).b-0.5;
    color*=1.+0.5*strand+0.42*hairs*far;
    n=normalize(n+cross(n,vec3(0.,1.,0.))*(strand*0.42+hairs*0.3)*far);
  } else if(k==0 || k==19) {
    color*=(1.0+(noise.g-0.5)*(k==19?0.29:0.067)+fine*0.041);
    bump=0.018;
    if(close>0. && m_params.z<=1.5) {
      // The soft stipple a paint roller leaves.
      vec3 nap=textureLod(u_noise,p*21.,max(0.,log2(footprint*5400.))).bga-0.5;
      n=normalize(n+(nap-n*dot(nap,n))*0.24*close);
      color*=1.+0.15*nap.y*close;
    }
  } else if(k==1 || k==2 || k==3 || k==11 || k==25 || k==27 || k==30) {
    highp vec2 grid=p*vec2(k==27?81.:235.,k==27?61.:309.);
    float weave=sin(grid.x*3.14159)*sin(grid.y*3.14159);
    float grain=randomCell(floor(p*589.))-0.5;
    float fluff=texture(u_noise,p*28.31).g-0.5;
    float hair=(k==11||k==30)?0.3:0.182;
    if(m_params.z>1.5) {
      // Clothes: fine ribs in a sweater, a quiet weave in a shirt.
      hair*=0.3;
      float rib=k==11?sin(st.x*930.):0.5*sin(st.x*1700.)*sin(st.y*1700.);
      color*=1.+0.1*rib*(1.-smoothstep(0.0005,0.0014,footprint));
    }
    color*=1.+hair*(grain+fluff)*far+0.04*weave*far+0.08*fine;
    if(k==25) {
      highp vec2 tile=abs(fract(st*2.23)-0.5);
      float diamond=abs(tile.x+tile.y-0.29);
      color=mix(color,vec3(0.59,0.368,0.199),1.-smoothstep(0.04,0.06,diamond));
    }
    if(k==27) color*=1.-0.39*smoothstep(0.23,0.65,abs(weave))*far;
    bump=k==3?0.036:0.058;
  }
  if(bump>0.0) {
    vec3 j=texture(u_noise,p*16.17).bga-0.5;
    n=normalize(n+(j-n*dot(j,n))*bump*far);
  }
  return max(color,vec3(0.0004));
}

bool mode_day(){return e_rooms[14].y<2. || e_rooms[14].y==6.;}

// A box-projected probe of the window bays. Its solid angle shrinks properly with distance.
vec3 reflectionProbe(highp vec3 p,vec3 dir,float r,vec3 ambient) {
  highp vec3 box=e_rooms[1].xyz;
  highp vec3 pos=p-e_rooms[0].xyz;
  highp vec3 t=(sign(dir)*box-pos)/(dir+vec3(0.000001));
  highp float closest=min(t.x,min(t.y,t.z));
  highp vec3 where=(pos+dir*closest)/box;
  if(e_rooms[13].w>0.5 && closest>0.) {
    highp vec3 ray=p+dir*closest-e_rooms[13].xyz;
    vec3 result=textureLod(u_probe,ray,clamp((r-0.1)*7.1,0.,6.)).rgb;
    result=pow(result,vec3(2.2));
    return result*(0.64+0.54/(1.135-result));
  }
  // The two windows this ray could leave by, as soft rectangles. The rougher the surface and the farther
  // the glass, the softer.
  highp vec4 a=dir.x>0.?e_panes[1]:e_panes[0];
  highp vec4 b=dir.z>0.?e_panes[3]:e_panes[2];
  float openSky=0.;
  if(mode_day()) {
    highp vec3 q=pos+dir*t.x;
    float blur=(0.012+r*r*0.75)*t.x;
    vec2 in_a=clamp((a.zw-abs(q.zy-a.xy))/blur+0.5,0.,1.)*step(0.001,a.z);
    q=pos+dir*t.z;
    blur=(0.012+r*r*0.75)*t.z;
    vec2 in_b=clamp((b.zw-abs(q.xy-b.xy))/blur+0.5,0.,1.)*step(0.001,b.z);
    openSky=max(in_a.x*in_a.y,in_b.x*in_b.y);
  }
  vec3 soft=ambient*(0.34+0.13*dir.y);
  soft+=vec3(0.74,0.59,0.43)*smoothstep(0.87-r*0.4,1.05,dir.y)*0.4;
  // What shows in a polish is the brightness outside far more than its color.
  vec3 out_there=landscape(dir,r*8.)*1.16;
  out_there=mix(vec3(dot(out_there,vec3(0.21,0.72,0.07)))*vec3(1.03,1.,0.95),out_there,0.18+0.6*(1.-smoothstep(0.1,0.3,r)));
  return mix(soft,out_there,openSky*(1.-r*0.6));
}

#ifdef BLEND
// Where rolled paint has taken: whole in the middle of a pass, streaked and speckled at its edges.
float coat() {
  vec3 an=abs(design_normal);
  highp vec2 q=an.y>0.7 ? design_local.xz : design_local.xy;
  float streak=texture(u_noise,q*vec2(3.1,0.7)).g-0.5;
  float speck=texture(u_noise,q*13.).b-0.5;
  float edge=design_unit.x+streak*0.62+speck*0.55*(1.-design_unit.x*0.6);
  return smoothstep(0.4,0.53,edge)*smoothstep(0.03,0.12,design_unit.x);
}
#endif

vec3 studioLit(vec3 inputColor,vec3 n,vec3 v) {
  float mode=e_rooms[14].y;
  float day=e_rooms[14].x;
  highp vec3 p=design_world;
  highp vec3 bounds=e_rooms[1].xyz;
  highp float scale=max(e_rooms[15].x,0.001);
  highp vec3 center=e_rooms[0].xyz;
  highp vec3 local=(p-center)/bounds;
  float rough=m_info.w;
  float metal=m_emissive.w;
  vec3 albedo=surfaceColor(pow(max(inputColor,vec3(0.003)),vec3(2.2)),rough,n);
#ifdef BLEND
  if(m_params.z==1.) {
    // Wet paint is darker and shines, with the stipple of the roller in it.
    float damp=design_unit.z;
    highp vec2 q=abs(design_normal.y)>0.7 ? design_local.xz : design_local.xy;
    vec3 nap=texture(u_noise,q*9.).rgb-0.5;
    n=normalize(n+(nap-n*dot(nap,n))*0.2*damp);
    rough=mix(rough,0.2,damp*0.86);
    albedo*=1.-0.16*damp;
  }
#endif
  rough=clamp(rough,0.123,0.98);
  int k=int(m_params.x+0.5);
  if(k==99) {
    float h=design_unit.y+0.5;
    float heat=1.-smoothstep(0.02,0.784,h+length(design_unit.xz)*0.783);
    return (albedo*mix(4.6,0.68,h)+vec3(4.6,3.22,1.09)*heat)*(1.-0.39*h);
  }
  if(k==21) {
    float rim=pow(1.0-clamp(dot(v,n),0.,1.),2.0);
    return albedo*(13.0-day*4.0)*(1.0-rim*0.53)*(0.91+0.09*n.y);
  }
  float ndv=clamp(dot(v,n),0.001,1.0);
  vec3 sun=e_sun.xyz;
  float direct=max(0.,dot(sun,n));
  float visibility=mode==5.?0.63:mode==4.?0.43:0.;
  // Nothing that faces away from the sun, and nothing at night, looks for its shadow.
  if(mode!=5. && mode!=4. && (direct>0. || k==51) && e_sun_color.r>0.) visibility=sunExposure(p,n);
  // Where two boards of a wall meet, a hairline of their sides shows through. It is lit as the wall's face.
  highp vec3 beyond=abs(local)*bounds-bounds;
  vec2 skin=(1.-smoothstep(vec2(0.012),vec2(0.016),vec2(abs(beyond.xz))/scale))*step(abs(n.y),0.5);
  n=normalize(mix(mix(n,vec3(-sign(local.x),0.,0.),skin.x),vec3(0.,0.,-sign(local.z)),skin.y*(1.-skin.x)));
  float focus=1.-smoothstep(0.044,0.058,max(beyond.x,beyond.z)/scale);
  highp vec3 edge=max((vec3(1.)-abs(local))*bounds/scale,vec3(0.));
  vec3 wall=1.-abs(n);
  vec3 corner=exp(-edge*6.5)*clamp(wall,0.,1.);
  float occlusion=1.0;
  if(mode<2. || mode==6.) {
    vec3 uvw=local*0.5+0.5+n*(0.115*scale)/bounds;
    float near=textureLod(u_occlusion,uvw,0.45).r;
    float around=textureLod(u_occlusion,uvw+n*0.036,1.6).r;
    occlusion=1.-focus*clamp(near*0.87+around*0.44,0.,0.69);
    occlusion*=1.-focus*min(0.51,dot(corner,vec3(0.26,0.33,0.26)));
  }
  float sky=e_rooms[15].z==2. || e_rooms[15].z==5. ? 1.0:0.26;
  float window=0.29+sky*0.358*(local.x+1.)+0.29*max(0.,dot(n,vec3(0.96,0.17,0.02)));
  if(e_rooms[12].x==2. || e_rooms[12].x==5.) window+=0.17*(1.-local.z);
  window=clamp(window,0.42,1.32);
  vec3 day_light=vec3(0.);
  if(mode<2. || mode==6.) {
    // Sky light from the windows, and sunshine thrown back up by the floor. See daylight.js.
    vec4 flow=texture(u_daylight,clamp(local*0.5+0.5,0.,1.)+n*(0.17*scale)/bounds*0.5);
    float lit=max(0.,flow.w*0.3+dot(flow.xyz,n)*0.7);
    float under=smoothstep(0.35,-0.8,flow.y/(flow.w+0.0001));
    day_light=lit*mix(e_above.rgb*vec3(1.04,1.,0.95)*DAY_SKY,vec3(1.5,1.2,0.9),under)*mix(0.35,1.,day);
    window=mix(window,DAY_BASE,focus);
    day_light*=focus;
  }
  if(mode==5. || mode==4.) window=0.93;
  if(mode>0. && mode<4.) window=1.01;
  vec3 indirect=mix(e_below.rgb,e_above.rgb,0.5+n.y*0.44)*window*0.808;
  indirect+=vec3(0.209,0.117,0.066)*day*max(0.,0.62-n.y*0.28)*(mode<2. || mode==6. ? 1.-0.5*focus : 1.);
  indirect+=day_light;
  // Things in the player's hands, and a model on the table, never disappear into the dark.
  if(m_params.y>0.) indirect=max(indirect,vec3(0.47,0.42,0.37)*m_params.y);
  // The glove carries the shade between its fingers in the length of its normal, and is lit from above
  // even in the dark, so its shape can always be read.
  if(k==50) {
    float open=length(design_normal);
    indirect*=(0.62+0.38*n.y)*mix(vec3(0.5,0.27,0.17),vec3(1.),open);
    occlusion=mix(0.55,1.,open);
    visibility*=open;
  }
  if(k==51 || k==52 || m_params.z>1.5) {
    // People are modelled in clay: the length of their normals is how open each spot is.
    float open=length(design_normal);
    occlusion=mix(0.42,1.,open)*(0.5+0.5*occlusion);
    visibility*=0.35+0.65*open;
  }
  if(mode==3.) indirect=max(indirect,vec3(0.21,0.21,0.25));
  vec3 brdf=mix(vec3(0.033),albedo,metal);
  vec3 h=normalize(v+sun);
  float nh=max(dot(n,h),0.0);
  float a2=rough*rough;
  a2*=a2;
  float denominator=1.+(a2-1.)*nh*nh;
  float spec=min(10.,a2/(3.14159*denominator*denominator+0.00001));
  float diffuse=1.0-metal;
  vec3 result=albedo*indirect*occlusion*diffuse;
  vec3 warm=vec3(1.);
  if(k==51) {
    // Light travels a little way under the skin, red the farthest, so shade turns warm instead of grey.
    float around=dot(sun,n);
    vec3 scatter=max(vec3(0.),(vec3(around)+vec3(0.34,0.13,0.08))/vec3(1.34,1.13,1.08));
    result+=albedo*(scatter-vec3(direct))*visibility*e_sun_color.rgb;
    warm=vec3(1.09,0.97,0.93);
    result*=mix(vec3(1.),vec3(1.05,0.93,0.88),1.-occlusion);
  }
  if(k==52) {
    // One soft band of light across the strands.
    vec3 along=normalize(vec3(0.,1.,0.)-n*n.y+0.0001);
    float across=dot(along,h);
    spec=0.4*pow(max(0.,1.-across*across),22.);
    brdf=0.02+albedo*0.55;
  }
  result+=(albedo*diffuse+brdf*spec)*direct*visibility*e_sun_color.rgb;
  // Plaster, cloth and carpet mirror nothing anyone can see, and they cover most of a room.
  float polish=max(1.-smoothstep(0.76,0.86,rough),step(0.1,metal));
  if(k==10 || k==24 || k==46) polish=1.;
  for(int i=1;i<=5;i++){
    vec3 lamp=e_rooms[i*2+1].xyz;
    if(lamp.r<=0.) continue;
    highp vec3 dist=e_rooms[i*2].xyz-p;
    highp float l2=max(dot(dist,dist),0.0001);
    vec3 l=dist*inversesqrt(l2);
    vec3 e=lamp*(1.0-0.73*day)/(l2+0.295*scale*scale);
    vec3 shine=vec3(0.);
    if(polish>0.) shine=brdf*(pow(max(0.,dot(n,normalize(l+v))),max(2.,83.*(1.-rough)))*1.56*polish);
    result+=e*(albedo*diffuse*warm*(max(0.,dot(n,l))+0.18)+shine)*occlusion;
  }
  vec3 mirror=indirect*0.36;
  if(polish>0.) mirror=mix(mirror,reflectionProbe(p,reflect(-v,n),rough,indirect),polish);
  vec3 fresnel=brdf+(1.-brdf)*pow(1.-ndv,5.);
  if(k==24) {
    fresnel=vec3(0.93)*mix(vec3(1.),inputColor,0.137);
    result*=0.14;
  }
  if(metal<0.5 && k!=10) fresnel*=mix(0.8,0.235,rough);
  // Hair catches light along its strands and hardly mirrors the sky. Skin mirrors it a little.
  if(k==52) fresnel*=(0.06+0.5*albedo);
  if(k==51) fresnel*=0.5;
  if(k==46) { result*=0.45; fresnel=vec3(0.52); }
  if(k==10) { result*=0.15; fresnel=vec3(0.78); }
  result+=mirror*fresnel*(1.-rough*0.77)*occlusion;
  if(k==1 || k==2 || k==11 || k==30) result+=albedo*indirect*pow(1.-ndv,2.)*(k==2?0.79:0.259);
  if(k==20) result+=albedo*0.44*day;
  // A shoulder for sunlit material highlights. Blood XR performs the final sRGB conversion.
  if(k==50) {
    // Light through thin leather, a soft sheen at the edge, and fingertips that glow as they close.
    result+=albedo*indirect*vec3(1.,0.82,0.62)*pow(1.-ndv,2.4)*0.5;
    highp vec2 q=vec2(design_local.x>0.8?design_local.x-1.:design_local.x,design_local.y);
    float tip=1.-smoothstep(0.004,0.021,min(length(q-vec2(-0.081,0.099)),length(q-vec2(-0.0425,0.1785))));
    result+=vec3(1.9,0.84,0.22)*tip*(1.-v_color.a);
  }
#ifndef BLEND
  // A piece about to be taken carries a rim of warm light in its tint's spare byte.
  if(k!=50) result+=vec3(1.9,1.12,0.46)*(1.-v_color.a)*(0.006+1.05*pow(1.-ndv,3.4));
#endif
  vec3 c=result*0.724;
  if(mode==5.) c*=0.947;
  c*=vec3(1.003,0.993,0.97);
  c=mix(c,vec3(dot(c,vec3(0.21,0.72,0.07))),0.095);
  vec3 mapped=clamp((c*(2.51*c+0.03))/(c*(2.43*c+0.59)+0.14),0.,0.994);
  return mapped/(1.-mapped);
}
#endif
`
