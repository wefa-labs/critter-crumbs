// Pigments are authored in display RGB. Keep the brushwork in bind space while light moves over the mesh.
export const vertexShader = /* glsl */ `
attribute vec3 part, strand;
uniform mat4 bones[6];
uniform int species, coatIndex, blaze;
uniform vec3 faceOffset;
uniform float clock, blink, holding, press, spring;
varying vec3 pos, local, normalView;
flat varying int kind;
void main(){
  kind=int(part.x);
  mat4 bone=bones[int(part.y)];
  vec3 p=position;
  local=strand;
  pos=p;
  if(kind>=1 && kind<=6) pos-=faceOffset;
  if(kind!=3)pos.x*=part.z;
  if(kind==3){
    float shape=float(blaze)-1.;
    p.y=faceOffset.y+471.+(pos.y-471.)*(1.+.085*shape);
    float edge=(abs(p.x)-90.)/47.;
    p.y=faceOffset.y+471.+(p.y-faceOffset.y-471.)*max(.043,1.-blink)+blink*9.*(1.-edge*edge);
    p.z-=4.*blink;
  }
  if(kind==7){
    // Let the paws rest at the sides of the belly when empty, curl them in to catch.
    float paw=1.-smoothstep(240.,352.,p.y);
    p.x+=part.z*paw*((1.-holding)*18.-12.*press-10.*spring);
    p.y+=paw*((1.-holding)*(-29.)+9.*press+16.*spring);
    p.z-=paw*(1.-holding)*12.;
  }
  if(kind==0 || (kind==27 && part.y==0.))p.x*=1.+.072*(float(blaze)-1.);
  if(kind==9) p=vec3(0.,252.,188.)+(p-vec3(0.,252.,188.))*holding;
  if(kind==37 || (species==6 && kind==27 && (part.y==2. || part.y==3.))) {
    // Keep the trailing edge attached to the ankle while the wrist leads the glide.
    float tension=smoothstep(92.,325.,abs(p.x));
    bone=bones[0]*(1.-tension)+bone*tension;
    if(kind==37)p.z+=sin(3.14159*strand.y)*8.*sin(clock*1.9-.009*abs(p.x));
  }
  if(kind==26 || kind==40){
    float reach=smoothstep(0.,330.,p.x);
    p.y+=reach*(9.*sin(clock*2.2-.015*p.x)+12.*spring);
    p.z+=reach*14.*sin(clock*1.56-.011*p.x);
  }
  if(kind==15 && position.y>525.){
    p.x+=part.z*6.*sin(clock*1.7+position.x*.013)*strand.y;
  }
  if(kind==21 || kind==25 || kind==22){
    p.z+=strand.y*strand.y*16.*sin(clock*3.5-strand.y*3.2+position.y*.012);
  }
  if(kind==10||kind==12){
    float wave=smoothstep(135.,515.,p.y);
    p.x+=wave*(10.*sin(clock*2.8-p.y*.012)+9.*spring);
    p.z+=wave*8.*sin(clock*2.1+p.y*.011);
  }
  normalView=normalMatrix*mat3(bone)*normal;
  gl_Position=projectionMatrix*modelViewMatrix*bone*vec4(p,1.);
}`;

export const fragmentShader = /* glsl */ `
uniform float dusk, clock, holding, blink, spring, press, chew;
uniform vec3 low, mid, high, glow;
uniform int species, coatIndex, blaze;
varying vec3 pos, local, normalView;
flat varying int kind;

float sat(float x){return clamp(x,0.,1.);}
float hash(vec2 p){
  vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float grain(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
    mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float fleck(vec2 p, float width){
  float a=grain(p*vec2(.2,1.)*width)-.5;
  return a*.55 + (grain(p*vec2(.5,2.8)*width)-.5)*.45;
}
float halo(vec2 p){return exp(-dot(p,p));}
float spot(vec2 p){return 1.-smoothstep(.86,1.04,length(p));}
vec3 honey(float x){
  if(species!=0)return mix(mix(low,mid,smoothstep(-.63,.50,x)),high,smoothstep(.38,1.2,x));
  return mix(mix(vec3(.225,.090,.049),vec3(.765,.36,.153),smoothstep(-.68,.56,x)),
             vec3(1.,.755,.31),smoothstep(.38,1.30,x));
}
const vec3 gold=vec3(1.,.722,.268);
const vec3 cream=vec3(1.,.893,.594);
void main(){
  if(kind==9 && holding<.01)discard;
  vec3 n=normalize(normalView);
  float x=abs(pos.x), y=pos.y, z=pos.z, t=local.y;
  vec3 L=normalize(vec3(-.4,.78,.48));
  float key=dot(n,L), facing=max(n.z,0.);
  float rim=pow(1.-facing,2.);
  float front=smoothstep(25.,95.,z);
  float warp=grain(pos.xy*.036)*3.;
  vec2 stroke=vec2(pos.x+.34*z, y+.00097*x*x+.08*z+warp);
  if(kind==2)stroke=vec2(y,pos.x+.22*z-.002*(y-340.)*(y-340.)+warp);
  float flow=0.;
  if(kind==10 || kind==12){
    float height=(y-140.)/390.;
    float lean=14.*sin(7.*height)+20.*height;
    float arc=atan(z+185.,pos.x-214.-lean);
    flow=125.*arc+14.*sin(arc*3.+height*6.)+23.*height;
    stroke=vec2(y*.66,flow+.6*warp);
  }
  if(kind==1 || kind==6 || kind==4){
    stroke=vec2(x,y-.0031*(x-102.)*(x-102.)+.084*z+warp);
  }
  float brush=fleck(stroke,.55)+.36*fleck(stroke,.16);
  float tooth=grain(pos.xy*1.7)-.5;
  float light=.10+.69*key+.245*facing+brush*.108;
  float fringe=rim*.28;
  vec3 c=honey(light);
  float coverage=1.;
  vec3 emit=vec3(0.);
  vec3 pearl=vec3(1.,.956,.837);
  float pulse=.84+.14*sin(clock*2.1)+.22*spring;
  if(kind==0){
    // Warmth spills over the belly. The ruff shades the shoulders.
    float bib=halo(vec2(x/116.,(y-217.)/122.))*front;
    float occlusion=smoothstep(255.,355.,y);
    c=honey(light-.45*occlusion);
    c=mix(c,cream,sat(1.22*bib+.05*brush));
    c*=1.-.45*occlusion;
    c*=1.-.56*halo(vec2((x-109.)/53.,(y-150.)/58.))*front;
    c*=1.-.17*halo(vec2(x/125.,(y-82.)/42.));
    c*=1.-.45*smoothstep(138.,190.,x)*(1.-smoothstep(-65.,0.,z));
    // Keep the contact shadow under the paws as they move between the belly and muzzle.
    float wrist=91.+18.*(1.-holding)-12.*press-10.*spring;
    float underPaw=239.-29.*(1.-holding)+45.*chew+9.*press+16.*spring;
    if(species==0)c*=1.-.48*halo(vec2((x-wrist)/67.,(y-underPaw-.006*(x-wrist)*(x-wrist))/37.))*front;
    emit=vec3(.182,.136,.063)*(.65+.35*holding+.42*spring)*bib*(1.-occlusion);
    if(species!=0){
      c=mix(honey(light-.39*occlusion),pearl*(.67+.22*light),sat(bib*1.26));
      c*=1.-.36*smoothstep(286.,363.,y);
      c*=1.-.19*halo(vec2((x-84.)/63.,(y-148.)/29.))*front;
      emit=glow*.28*bib*pulse;
    }
  }else if(kind==1 || kind==6){
    c=honey(light-.38*smoothstep(0.,1.,(470.-y)/140.));
    float curve=401.+.0014*(x-63.)*(x-63.)+4.*sin(x*.055)+11.*brush;
    curve+=36.*halo(vec2(x/46.,0.));
    float cheeks=smoothstep(301.,351.,y)*(1.-smoothstep(curve-12.,curve+21.,y))*smoothstep(0.,92.,z);
    float lock=.5+.5*sin(.36*stroke.y+2.*brush+.07*x);
    float plush=sat(.31+(y-352.)/135.+light*.14+.20*brush+.08*lock);
    vec3 cheek=mix(vec3(.50,.225,.079),cream,plush);
    c=mix(c,cheek,kind==6?.83:cheeks);
    if(kind==6)coverage=smoothstep(.025,.51,facing+.43*brush+.15*lock);
    c*=1.-.20*front*halo(vec2(x/52.,(y-382.)/34.));
    c*=1.-.36*halo(vec2((x-124.)/65.,(y-564.)/38.));
    if(species!=0){
      c=honey(light-.085);
      float mask=smoothstep(.0,.82,cheeks)*.86;
      if(species==7) mask*=.21;
      if(species==6) {
        float blaze=(1.-smoothstep(13.,52.,x-.24*(y-516.)))*front;
        mask=max(mask,.9*blaze);
      }
      if(species==1) mask=max(mask,front*smoothstep(129.,168.,x)*.51);
      c=mix(c,pearl*(.61+.28*light+brush*.11),mask);
      if(species==6){
        float hood=length(vec2((x-94.)/77.,(y-470.-.24*(x-94.))/82.));
        float edge=1.-smoothstep(.73,1.21,hood+.123*brush);
        c=mix(c,low*(.82+.26*light),edge*front);
        c=mix(c,vec3(.93,.88,.96),.34*halo(vec2((x-108.)/48.,(y-390.)/20.))*front);
        if(kind==6)c=mix(c,pearl,(y>560.?.63:.36)*sat(.35+light));
      }
      if(species==4){
        c=mix(vec3(.55,.75,.80),pearl,.34+.52*light);
        float blotch=sin(pos.x*.037+sin(y*.032))+cos(y*.047+.022*z)+.68*sin(z*.051+.017*pos.x);
        c=mix(c,mix(vec3(.75,.149,.08),vec3(1.,.56,.21),sat(light)),smoothstep(.54,.73,blotch)*smoothstep(404.,467.,y));
      }
      if(species==1){
        float stripe=1.-smoothstep(6.,15.,abs(x-39.-.19*(y-562.))+brush*8.);
        c=mix(c,low,stripe*.66*smoothstep(513.,584.,y));
      }
      if(species==3){
        float jaw=1.-smoothstep(378.,446.+brush*7.,y+.0016*x*x);
        c=mix(c,vec3(.87,.914,.746)*(.81+light*.19),jaw*front*.57);
        float marks=spot(vec2((x-123.)/10.,(y-423.)/7.))
          +spot(vec2((x-138.)/6.,(y-440.)/5.));
        c+=.31*marks*glow*front;
      }
      if(species==3 || species==2){
        vec2 uv=vec2(x,y);
        float dots=spot((uv-vec2(58.,540.))/9.)+spot((uv-vec2(81.,553.))/6.)+spot((uv-vec2(46.,559.))/5.);
        c+=dots*glow*.57*front;
      }
      if(species==2 || species==4) {
        float smile=1.-smoothstep(1.,3.3,abs(y-409.-x*x*.010));
        c=mix(c,low,smile*front*(1.-smoothstep(21.,28.,x)));
      }
    }
    vec2 socket=vec2((x-90.)/61.,(y-473.)/75.);
    float crescent=spot(vec2((x-102.)/65.,(y-463.)/74.))*front;
    float brow=spot(vec2(pos.x/21.,(y-534.)/34.))*front;
    if(blaze==1) {
      brow=front*max(spot(vec2((x-43.)/17.,(y-542.-.13*x)/14.)),
        spot(vec2(x/12.,(y-515.)/15.)));
    } else if(blaze==2){
      float blazeWidth=max(0.,(y-483.)*.44);
      brow=front*(1.-smoothstep(blazeWidth-2.,blazeWidth+2.,x+brush*6.))*smoothstep(484.,507.,y);
    }
    c=mix(c,cream,crescent*.43+brow*.57);
    emit=gold*(halo(socket*.81)*.37+halo(vec2(x/36.,(y-528.)/51.))*.27)*front;
    float line=1.-smoothstep(.76,.91,length(socket));
    c*=1.-.47*front*line*(1.-blink);
    c+=.08*gold*halo(vec2((x-128.)/73.,(y-398.)/27.))*front;
    emit+=vec3(1.,.44,.13)*halo(vec2(x/47.,(y-615.)/33.))*.52;
    if(species!=0){
      emit=glow*front*(halo(socket*.84)*.28+halo(vec2(x/36.,(y-528.)/51.))*.48);
      c=mix(c,glow,brow*.32);
    }
  }else if(kind==2){
    float inside=smoothstep(.52,.853,local.z)*smoothstep(.14,.32,t)*(1.-smoothstep(.73,.99,t));
    float edge=pow(1.-sat(local.z),2.);
    c=mix(honey(light-.22),vec3(.184,.079,.044)+.34*gold*(.94-t+brush*.68),inside);
    c+=edge*vec3(.17,.075,.025)+.22*gold*(1.-inside)*smoothstep(.18,.55,t);
    emit=vec3(1.,.52,.19)*smoothstep(.63,1.,t);
  }else if(kind==3){
    vec2 q=vec2(n.x*.60-.12,(y-475.)/59.);
    q.x+=sin(3.14159*t)*local.x*.45*sign(pos.x);
    float radius=length(vec2((x-91.)/43.,(y-473.)/60.));
    float ring=pow(1.-facing,1.55);
    float gleam=halo((q-vec2(-.27,.42))*vec2(4.,5.));
    c=mix(vec3(.037,.048,.027),vec3(.28,.214,.055),sat(.15-n.y));
    c+=ring*vec3(.25,.162,.055)+vec3(.38,.25,.15)*gleam;
    c+=vec3(.11,.085,.043)*smoothstep(.69,1.,radius);
    c+=vec3(.049,.05,.019)*pow(1.-max(.0,q.y),2.)*(.55+brush);
    emit=vec3(1.,.92,.647)*(1.18*spot((q-vec2(-.27,.42))*vec2(9.,10.))
        +.88*spot((q-vec2(.13,.34))*vec2(29.,30.))+.33*gleam);
    c=mix(c,vec3(.16,.071,.025),blink); emit*=1.-blink;
  }else if(kind==4){
    float warmth=sat(.34+(y-355.)/126.+.12*light+.14*brush);
    c=mix(vec3(.50,.225,.079),cream,warmth);
    c+=.10*gold*halo(vec2(x/57.,(y-415.)/28.));
    coverage=smoothstep(.03,.48,facing+.26*brush);
    float smile=396.+.008*x*x+3.9*exp(-x*.19);
    float mouth=(1.-smoothstep(.6,2.05,abs(y-smile)))*(1.-smoothstep(28.,36.,x));
    float philtrum=(1.-smoothstep(.65,1.6,x))*smoothstep(396.,400.,y)*(1.-smoothstep(415.,419.,y));
    c=mix(c,vec3(.217,.092,.039),max(mouth,philtrum)*smoothstep(171.,201.,z));
  }else if(kind==5){
    c=vec3(.115,.051,.023)+vec3(.21,.144,.078)*max(0.,key);
    c+=vec3(.58,.45,.28)*halo((n.xy-vec2(-.12,.51))*vec2(2.7,9.));
  }else if(kind==7){
    float inner=halo(vec2((x-50.)/76.,(y-228.)/64.));
    c=mix(honey(light-.04),cream,inner*.49);
    c*=.52+.48*smoothstep(225.,276.,y);
    c*=1.-.59*smoothstep(298.,355.,y);
    c*=.72+.28*smoothstep(20.,58.,x);
    float mark=spot(vec2((x-111.)/21.,(y-286.)/20.))*smoothstep(141.,165.,z);
    c=mix(c,cream,.58*mark);
    emit=gold*(.104*inner+.19*mark);
  }else if(kind==8){
    c=honey(light*.67-.26);
    float pad=smoothstep(130.,160.,z);
    c=mix(c,vec3(.448,.218,.087)+.27*key,pad*.57);
    c+=.3*gold*pow(t,4.);
    c*=1.-.42*halo(vec2((x-101.)/34.,(y-125.)/57.))*pad;
    float toes=pow(abs(sin((x-113.-(y-166.)*.44)*.154)),10.);
    c*=1.-.41*toes*halo(vec2((x-121.)/25.,(y-176.)/16.))*pad;
    c*=1.-.42*smoothstep(.2,1.,1.-facing);
  }else if(kind==9){
    float pits=grain(pos.xy*.133);
    c=mix(vec3(.186,.083,.018),vec3(.824,.53,.245),sat(key*.69+.35+.35*tooth));
    c*=.58+.45*smoothstep(.15,.38,pits)+.22*grain(pos.xy*.59);
    c+=rim*gold*.47;
  }else if(kind==10 || kind==12){
    // Long interleaving locks sweep along the brush, with lighter tips and shadowed roots.
    float layer=grain(vec2(y*.008,flow*.031+brush*.22));
    float feather=grain(vec2(y*.025,flow*.13+layer));
    float locks=(layer-.5)*.31+(feather-.5)*.195+brush*.205;
    float tips=y+58.*(feather-.5)+95.*(layer-.5)+brush*35.;
    float tip=smoothstep(340.,448.,tips);
    float roll=sin(flow*.037+1.7*sin(y*.015)+grain(vec2(y*.009,flow*.023)))*.074;
    float pileLight=.48+.22*cos((pos.x-196.)*.017)+.24*sin(.009*(y-204.));
    float clump=mix(light,pileLight,kind==12?.63:.15);
    vec3 base=honey(clump-.29+(y-260.)*.0012+locks+roll);
    vec3 end=mix(vec3(.88,.405,.13),cream,sat(.69+key*.22+locks*1.9));
    c=mix(base,end,tip);
    c*=.61+.39*smoothstep(113.,253.,x);
    c*=.60+.40*smoothstep(104.,255.,y);
    if(kind==12){
      c*=.96+.125*t;
      coverage=smoothstep(.0,.50,.43*facing+.29*t+locks);
    }else{
      coverage=smoothstep(-.09,.2,facing+locks*.64);
    }
    emit=vec3(1.,.54,.18)*tip*(.05+.25*smoothstep(368.,515.,y));
  }else if(kind==11){
    c=honey(light*.53-.32);
    emit=gold*smoothstep(606.,657.,y);
  }else{
    float shade=sat(.38+.47*light+brush*.09);
    float u=local.x;
    float rib=1.-smoothstep(.02,.077,abs(u));
    float vein=pow(.5+.5*cos(32.*t-6.*abs(u)),7.);
    float glint=halo((n.xy-vec2(-.26,.45))*vec2(6.,9.));
    vec3 pine=vec3(.12,.28,.15), lime=vec3(.75,.90,.31);
    if(kind==13) c=mix(vec3(.46,.31,.26),pearl,sat(shade+.17));
    if(kind==14)c=low*(.68+shade*.57);
    if(kind==15){
      c=mix(pine,lime,shade*.64+.20*t)+(.21*rib+.09*vein)*cream;
      if(species==1 && abs(u)>.898+.102*cos(t*26.)) discard;
      c+=.10*glow*rim;
    }
    if(kind==16){
      c=mix(vec3(.51,.183,.044),gold,shade)+.17*glint;
      c*=.91+.09*sin(45.*local.x);
    }
    if(kind==17){
      c=mix(vec3(.185,.07,.02),vec3(.52,.26,.11),shade);
      c*=.91+.09*cos(17.*u+29.*t)*cos(17.*u-29.*t);
      emit=gold*.25*smoothstep(.55,.97,t);
    }
    if(kind==18){
      // Moss and lichen flecks surround paired eye spots on each wing.
      float bark=grain(vec2(t*6.,u*4.+.31*sin(t*9.)));
      c=mix(vec3(.21,.163,.099),vec3(.49,.66,.244),sat(shade*.8+bark*.5-.18));
      c=mix(c,lime*.78,smoothstep(.58,.72,bark)*.7);
      c*=.84+.09*vein+.08*cos(13.*u-4.*t);
      float r=length(vec2((t-.655)*4.8,(u+.015)*1.28));
      c=mix(c,low,1.-smoothstep(.855,.95,r));
      c+=glow*(1.-smoothstep(.031,.074,abs(r-.71)))*.75;
      emit=glow*(1.-smoothstep(.33,.48,r))*pulse;
      c=mix(c,vec3(.14,.182,.116),smoothstep(.78,.97,abs(u)));
      c+=.53*cream*spot(vec2((t-.788)/.024,(abs(u)-.475)/.085));
    }
    if(kind==19){
      float contours=length(vec2(u*.95,(t-.56)*1.95));
      float band=sin(13.*contours+brush*1.3);
      c=mix(vec3(.064,.20,.205),vec3(.38,.66,.56),sat(shade+.16*band));
      c+=glow*(.08*vein+.17*glint+.065*pow(.5+.5*band,4.));
      c*=.67+.33*sat(facing*1.2);
      c*=.61+.39*smoothstep(.04,.44,t);
    }
    if(kind==20 || kind==31){
      c=mix(vec3(.0,.36,.55),vec3(.45,.98,1.),shade);
      c+=.69*glint+.19*rim+.16*pow(.5+.5*cos(31.*t+clock),6.);
    }
    if(kind==21){
      c=mix(vec3(.04,.32,.46),vec3(.46,1.,.971),sat(.49*shade+.61*t));
      float strands=.5+.5*cos(u*20.+t*4.);
      c+=vec3(.23,.28,.29)*(.49*rib+.43*pow(strands,4.)+rim);
      c*=.86+.14*strands;
      c+=glow*.26*smoothstep(.72,.96,abs(u));
    }
    if(kind==22){
      float barbs=sin(t*115.-12.*abs(u));
      c=mix(vec3(.46,.037,.086),vec3(.994,.323,.064),shade+.105*barbs);
      c+=.24*rib*gold;
      c=mix(c,vec3(1.,.78,.24),smoothstep(.59,.97,t+brush*.09)*pulse);
      emit=gold*pow(t,5.)*.64;
    }
    if(kind==23) {
      c=mix(vec3(.48,.196,.064),gold,sat(shade+.13))+.23*glint;
      if(species==7) c*=.85+.15*sin(t*58.);
      if(species==5) c*=1.-.44*halo(vec2(x/51.,(y-398.)/3.));
    }
    if(kind==24){
      c=mix(vec3(.58,.53,.74),vec3(1.,.971,.936),sat(shade+.16+brush*.11));
      c+=rim*vec3(.076,.065,.15);
      c*=.68+.32*sqrt(facing);
      c+=.05*grain(pos.xy*.077);
      c=mix(c,vec3(.5,.675,.91),.38*smoothstep(0.,1.,(321.-y)/170.));
      if(species==2)c=mix(c,vec3(.96,.82,.51),.27);
    }
    if(kind==25){
      c=mix(vec3(.33,.40,.68),vec3(.74,.91,1.),shade+.09*vein);
      c+=glow*.17*pow(.5+.5*cos(u*16.+t*8.),6.);
      emit=glow*.58*spot(vec2((t-.73)/.056,u/.20));
    }
    if(kind==26) c=mix(low,pearl,smoothstep(-.08,.08,sin(10.*3.14159*t)))*(.56+.44*shade);
    if(kind==27) {
      c=honey(light-.08);
      if(species==6)c=mix(c,low,.88*smoothstep(230.,385.,x));
      if(species==1 && z< -26.){
        float band=sin(.049*y+.003*x+1.3*sin(.039*x)+.19*brush);
        c=mix(c,vec3(.97,.72,.38),.285*smoothstep(.43,.92,band));
        c*=.65+.35*smoothstep(112.,340.,y);
        c+=cream*.21*smoothstep(390.,558.,y);
      }
      if(species==4){
        float ripple=sin(y*.046+sin(.028*pos.x))+.84*cos(.043*pos.x+.021*z)+cos(.026*z);
        c=mix(mix(vec3(.17,.58,.72),pearl,shade),mix(vec3(.81,.22,.11),gold,shade),smoothstep(.88,1.,ripple));
      }
    }
    if(kind==28) c=mix(vec3(.50,.195,.126),vec3(1.,.749,.442),shade);
    if(kind==29) c=mix(vec3(.66,.131,.307),vec3(1.,.825,.764),shade);
    if(kind==32){
      // Interlocking scutes follow the dome. The lower lip is part of the shell.
      float around=atan(local.x,local.z)*1.27323954;
      vec2 uv=vec2(around,(t-.46)*4.75);
      uv+=.069*vec2(sin(uv.y*6.+2.*uv.x),cos(uv.x*3.14159+2.*uv.y));
      vec2 a=fract(uv)-.5, b=fract(uv+.5)-.5;
      a.y*=1.72; b.y*=1.72;
      vec2 hex=dot(a,a)<dot(b,b)?a:b;
      vec2 d=abs(hex);
      float ridge=1.94*max(d.x,.5*d.x+.866*d.y)+.10*length(d)+brush*.045;
      float cell=1.-smoothstep(.92,1.,ridge);
      float rings=.5+.5*cos(17.*ridge+1.2*brush);
      vec3 shell=mix(vec3(.032,.17,.186),vec3(.30,.674,.513),sat(shade-.21*ridge+.10*rings));
      shell+=vec3(.12,.11,.045)*smoothstep(.36,.83,t);
      shell*=.74+.26*cell;
      shell+=vec3(.06,.045,.012)*cos(10.*(uv.x-hex.x)+17.*(uv.y-hex.y/1.72));
      shell+=vec3(.19,.34,.195)*smoothstep(.925,1.,ridge);
      shell*=.64+.36*smoothstep(.32,.53,t);
      vec3 lip=mix(vec3(.177,.30,.186),vec3(.91,.797,.429),shade);
      c=mix(lip,shell,smoothstep(.32,.36,t));
      c*=.78+.22*smoothstep(.03,.27,t);
      c+=.12*cream*halo(vec2((t-.291)/.033,0.));
      c*=.85+.15*smoothstep(46.,133.,x+.4*(134.-z));
    }
    if(kind==33 || kind==34){
      c=honey(light+.04);
      if(kind==33) {
        float folds=cos(y*.23+x*.004);
        c=mix(c,mix(vec3(.28,.51,.395),pearl,shade+.058*folds),smoothstep(.16,.86,local.z));
        c=mix(c,mix(vec3(.177,.30,.186),vec3(.91,.797,.429),shade),1.-smoothstep(118.,175.,y));
        c*=.67+.33*smoothstep(110.,156.,y);
      } else {
        c*=1.-.52*smoothstep(74.,158.,y);
        float flecks=spot(vec2((u+.21)/.152,(t-.45)/.089))
                    +spot(vec2((u-.17)/.12,(t-.53)/.059))
                    +spot(vec2((u-.47)/.088,(t-.41)/.058));
        c+=glow*.39*flecks*smoothstep(-.12,.39,local.z);
        c=mix(c,high,.29*(1.-smoothstep(.05,.36,t)));
      }
    }
    if(kind==35)c=mix(vec3(.27,.37,.25),cream,shade*.92)+glint*.15;
    if(kind==36){
      c=mix(vec3(.46,.64,.469),pearl,sat(.41+.36*light+.08*brush));
      float mouth=1.-smoothstep(.7,2.9,abs(y-247.-.0068*x*x));
      float nostril=spot(vec2((x-16.)/3.4,(y-269.)/2.5));
      c=mix(c,low,max(nostril,mouth*(1.-smoothstep(34.,43.,x)))*smoothstep(316.,339.,z));
      coverage=smoothstep(.08,.58,facing+.13*brush);
    }
    if(kind==37){
      float ribbing=.5+.5*cos(16.*u+4.*sin(3.*t)+.75*brush);
      float folds=.5+.5*cos(u*7.+2.6*t);
      c=mix(vec3(.26,.20,.46),vec3(.655,.82,.92),sat(.55*shade+.22*t+.20*folds+.18*pow(ribbing,6.)));
      c+=glow*(.12+.12*t)*smoothstep(.74,.97,abs(u));
      emit=glow*pulse*(.58*spot(vec2((t-.76)/.041,(u-.08)/.157))+
        .42*spot(vec2((t-.67)/.026,(u-.41)/.097)));
    }
    if(kind==38){
      float hollow=smoothstep(.65,.94,local.z)*smoothstep(.18,.42,t)*(1.-smoothstep(.63,.85,t));
      c=mix(honey(light),mix(vec3(.25,.118,.35),vec3(.92,.64,.72),.16+shade*.61+brush*.13),hollow);
      c+=glow*.19*pow(t,3.);
      c+=.091*glow*halo(vec2((u-.1)/.21,(t-.69)/.35))*hollow;
    }
    if(kind==39)c=mix(low,mid,shade*.67+.34*(1.-smoothstep(117.,191.,x))*smoothstep(129.,208.,y))+.086*glow*rim;
    if(kind==40)c=mix(mid,pearl,sat(.49+.56*light+brush*.22))+.09*glow;
    if(kind==30){ c=glow*.43; emit=glow*.78*pulse+glint*.71; }
  }
  if(kind!=3 && kind!=5 && kind!=9){
    c*=1.+brush*.107+tooth*.029;
    c+=vec3(.21,.113,.05)*rim*sat(key+.4);
    c*=1.-fringe*.73;
  }
  // Keep the eye highlights, nose and elemental light independent of the coat.
  if(kind!=3 && kind!=5 && kind!=9 && kind!=11 && kind!=15 && kind!=30){
    float fur=1.-smoothstep(.69,.99,max(c.r,max(c.g,c.b)));
    if(coatIndex==1){
      c=mix(c, c*vec3(1.02,1.25,.92)+vec3(.052,.06,.012),.78);
    }else if(coatIndex==2){
      // Twilight coats deepen the species hue instead of losing it in a grey wash.
      vec3 tint = vec3(1.14,.71,.88);
      if(species==1) tint=vec3(1.04,.8,.58);
      if(species==2) tint=vec3(.54,1.13,1.1);
      if(species==3 || species==4) tint=vec3(.63,.78,1.18);
      if(species==6 || species==7) tint=vec3(.91,.67,1.15);
      c*=mix(vec3(1.),tint,.48+.52*fur);
    }else if(coatIndex==3){
      c*=mix(vec3(.95,.83,.91),vec3(.68,.44,.66),fur);
    }
    // Keep a light coat legible in a small portrait, especially the pale lamb.
    float value=dot(c,vec3(.29,.59,.12));
    c=mix(vec3(value),c,species==7 ? 1.38 : 1.12);
    if(kind==1 || kind==6){
      float freckles=spot(vec2((x-124.)/10.,(y-404.)/8.))+spot(vec2((x-145.)/6.,(y-413.)/6.));
      if(blaze==1) c+=.41*glow*freckles*front;
      if(blaze==2) c+=.30*pearl*spot(vec2((x-125.)/32.,(y-405.-.32*(x-105.))/8.))*front;
    }
    if(kind==10||kind==12||kind==18||kind==21||kind==22||kind==37){
      float stripe=1.-smoothstep(.024,.055,abs(t-.59-.07*sin(3.*local.x)));
      if(blaze==1)c=mix(c,cream,stripe*.55);
      if(blaze==2)c*=1.-.37*stripe;
    }
  }
  c=mix(c,c*vec3(.89,.81,.87)+vec3(.069,.163,.198)*rim,dusk);
  gl_FragColor=vec4((c+emit)*coverage,coverage);
}`;

// A plume follows each joint in 3D. Faster fine eddies travel through the slow curl
// of the outer flame. The soft edge and sparks share the same local updraft.
export const fireShader = /* glsl */ `
uniform float clock, spring, press, dusk;
varying vec2 st;
varying float seed;

float hash(vec2 p) {
  vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float noise(vec2 p) {
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
             mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
}
void main(){
  float a=seed*17.17;
  float t=clock*(1.3+.09*seed)+a;
  float tail=step(3.5,seed);
  float x=st.x, y=st.y+.41+tail*.13;
  float heat=1.+spring*.5-press*.23;
  float h=y/(1.015+.05*sin(t*2.5)+.07*sin(t*1.37)+tail*.16);
  float wind=.12+.12*sin(t*.94)+.045*sin(t*1.77);
  float bend=h*(wind+.12*sin(8.*h-2.8*t)+.065*sin(13.*h-t));
  vec2 q=vec2((x-bend)/(1.+tail*.49),h);
  float swirl=noise(vec2(q.x*4.+a,3.*h-t))-.5;
  float wave=noise(vec2(q.x*11.+swirl*3.,4.*h-2.*t))-.5;
  float fiber=noise(vec2(q.x*41.+swirl*9.+wave*5.,7.*h-2.8*t));
  float u=q.x+.163*swirl+.072*wave+.037*(fiber-.5);
  float filaments=noise(vec2(u*65.+4.*wave+2.*swirl,9.*h-3.*t));
  float radius=.36*pow(max(0.,1.-h),.78)*smoothstep(-.1,.18,h);
  float body=radius-abs(u);
  float split=abs(q.x+.05*sin(t+h*13.))-.22;
  float curl=.06-abs(split+wave*.12+swirl*.17)-.23*abs(h-.33);
  float edge=max(body,curl)+.08*wave+.056*swirl+.025*fiber+.019*(filaments-.5);
  float fade=1.-smoothstep(.89,1.2,h+.18*swirl);
  float ash=smoothstep(-.055,.026,edge)*smoothstep(-.08,.045,h)*fade;
  float core=smoothstep(.04,.255,edge+.075*fiber);
  vec3 color=mix(vec3(1.,.37,.068),vec3(1.,.74,.21),smoothstep(-.04,.055,edge));
  color=mix(color,vec3(1.,.984,.737),core);
  color.gb+=vec2(.155,.17)*(filaments-.5);
  float glow=.44*exp(-dot(st,st)*4.55)*heat;
  float specks=0.;
  for(int i=0;i<8;++i) {
    float k=float(i)+a;
    float age=fract(k*.327+clock*(.44+.11*sin(k)));
    vec2 point=vec2(.36*sin(k*46.)+.081*sin(8.*age+k)+wind*age,age*1.1-.25);
    specks+=smoothstep(.0,.18,age)*(1.-age)*(1.-smoothstep(.004,.024,length(st-point)));
  }
  float alpha=clamp(ash*.97+glow+specks,0.,1.);
  vec3 outColor=mix(vec3(1.,.51,.095),color,ash);
  outColor+=vec3(.02,.17,.13)*specks+vec3(.0,.084,.061)*(spring+dusk*.45);
  gl_FragColor=vec4(outColor,alpha);
}`;
