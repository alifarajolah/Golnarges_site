import * as T from '/Golnarges_site/three/three.module.js'
const {sin,cos,PI,abs,pow}=Math, tau=2*PI, V=T.Vector3
export const colors=['#f18fab','#cf244e','#fff8e4','#9664c7','#ffca4f','#ffac84','#91163e','#d1afea','#769bdc']
export const papers=['#eeb6c4','#ebdac1','#90aa98','#fff9ed','#c2b0da','#38353c','#9ab6cf','#b58662']
export const ribbons=['#9e1745','#e983a2','#deb990','#446c54','#fff4e6','#825297','#25212c','#d79b3f']
const matte=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.74})
const silk=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.32,metalness:.18})
// Keep each botanical part in a single indexed mesh, including its colour gradients.
class Surface {
  pos=[]; rgb=[]; indices=[]
  patch(w,h,color,point){
    const base=this.pos.length/3, pigment=new T.Color(color)
    for(let j=0;j<=h;j++)for(let i=0;i<=w;i++){
      const u=i/w,v=j/h
      const [x,y,z,shade=1,highlight=0]=point(u,v)
      this.pos.push(x,y,z)
      this.rgb.push(pigment.r*shade+highlight,pigment.g*shade+highlight,pigment.b*shade+highlight)
      const n=base+j*(w+1)+i
      if(i<w&&j<h)this.indices.push(n,n+1,n+w+1,n+1,n+w+2,n+w+1)
    }
  }
  bead(x,y,z,r,color,stretch=1){
    this.patch(7,5,color,(u,v)=>{
      const s=r*sin(PI*v)
      return [x+s*cos(tau*u),y-r*cos(PI*v)*stretch,z+s*sin(tau*u),.6+.44*v]
    })
  }
  mesh(material=matte){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.pos,3))
    g.setAttribute('color',new T.Float32BufferAttribute(this.rgb,3))
    g.setIndex(this.indices);g.computeVertexNormals()
    const m=new T.Mesh(g,material)
    m.castShadow=m.receiveShadow=true
    return m
  }
}
function polar(a,r,y,shade,light){return [sin(a)*r,y,cos(a)*r,shade,light]}
export function bloom(f,index){
  const skin=new Surface(), color=colors[f.c]
  if(f.t>=3)variety(skin,f.t,color)
  else if(f.t===0){
    // Stagger the overlapping cups and turn the outer petal lips outwards.
    for(let i=0;i<32;i++){
      const k=i/31,a=2.4*i,spread=1.65-k*.97,open=.93+.09*sin(index*3)
      skin.patch(15,10,color,(u,v)=>{
        const t=u*2-1,w=t*t, edge=pow(v,5)
        const az=a+spread*t*(.65+.35*sin(v*2.35))+.55*(1-v)
        const lip=.033*sin(6*t+i)+.012*sin(13*t+i)
        const radius=.027+.58*k*open*(.2+.8*sin(v*1.35))+.115*k*edge+.031*t-.051*w*k+.04*sin(v*PI)
        const y=(.63-.43*k*k+.045*sin(i*7)-w*(.09+.12*k))*v+.09*k*sin(v*PI)+edge*(lip-.045*k)
        return polar(az,radius,y,(.32+.59*v+.18*k)*(1-.18*w),.05*edge)
      })
    }
  }else if(f.t===1){
    for(let i=0;i<6;i++)skin.patch(16,14,color,(u,v)=>{
      const t=2*u-1,a=i*PI/3+t*(1.15-.45*v)
      const r=(.055+.42*pow(sin(v*2.26),.65)-.064*v+.045*(i%2))* (1-.18*t*t)
      const h=(.96+.06*cos(i*3)-.19*t*t)*v+.035*sin(5*t+i)*v**4
      return polar(a,r,h,.5+.51*v+.04*cos(27*t),.05*v**4)
    })
    for(let i=0;i<6;i++)skin.bead(.1*sin(i),.65,.1*cos(i),.028,0x56372e,3)
  }else{
    for(let i=0;i<6;i++)skin.patch(14,12,color,(u,v)=>{
      const t=2*u-1,a=i*PI/3,r=.035+.59*v-.055*t*t
      const x=.222*t*sin(PI*pow(v,.92))**.69
      const y=.12*sin(v*PI)+.086*v+.06*t*t+.023*sin(8*t+i)*v+.03*(i%2)
      return [x*cos(a)+r*sin(a),y,r*cos(a)-x*sin(a),.62+.45*v+.045*sin(22*t)]
    })
    skin.patch(52,10,0xffae19,(u,v)=>polar(u*tau,.084+.054*v+.076*v**5+.015*sin(12*tau*u),.31*v+.022*sin(9*tau*u)*v**4,.45+.6*v))
    skin.bead(0,.1,0,.088,0xc96a00)
    for(let i=0;i<7;i++)skin.bead(.054*cos(i),.18,.054*sin(i),.017,0xffe57a,3.8)
  }
  for(let i=0;i<5;i++)skin.patch(4,4,0x53743c,(u,v)=>polar(i*tau/5+(u-.5)*(1-v),.04+.26*v,.12*v-.09))
  const m=skin.mesh()
  m.rotation.y=index*2.4
  m.scale.setScalar(.91+.08*sin(index*2))
  return m
}
const up=new V(0,1,0)
export function positionFlower(node,f,i){
  const p=new V(f.x,f.y,f.z).multiplyScalar(.01)
  const foot=new V(p.x*.095,-1.62,p.z*.095)
  const dir=p.clone().sub(foot)
  node.stem.position.lerpVectors(foot,p,.5)
  node.stem.scale.y=dir.length()
  node.stem.quaternion.setFromUnitVectors(up,dir.normalize())
  node.head.position.copy(p)
  node.head.quaternion.setFromUnitVectors(up,new V(p.x*.68+.2*sin(i),1.45,p.z*.7+.46).normalize())
  node.leaves.position.lerpVectors(foot,p,.76)
  node.leaves.rotation.y=Math.atan2(p.x,p.z)+.68
}
const stalkMaterial=new T.MeshStandardMaterial({color:0x537240})
export function flower(f,i){
  const stem=new T.Mesh(new T.CylinderGeometry(.032,.042,1,8),stalkMaterial)
  const head=new T.Group()
  head.add(bloom(f,i))
  const leaf=new Surface()
  for(let j=0;j<3;j++){
    const a=2.2*j+i*.45
    leaf.patch(10,12,[0x416343,0x688759,0x385d47][j],(u,v)=>{
      const t=u*2-1,x=t*.19*sin(PI*v)**.8,r=v*(.79+.15*cos(i))
      const h=(1.03-.2*j)*v-.37*v*v+.085*abs(t)*sin(PI*v)-.26*j
      return [x*cos(a)+r*sin(a),h,r*cos(a)-x*sin(a),.56+.4*v+.22*(abs(t)<.06)+.05*sin(25*v-abs(t)*6)]
    })
  }
  const node={head,stem,leaves:leaf.mesh()}
  positionFlower(node,f,i)
  return node
}
export function greens(){
  const s=new Surface()
  for(let i=0;i<14;i++){
    const a=i*2.4,r=1.8+.32*sin(13*i),y=1.52+.48*cos(i*5)
    const center=v=>new V(sin(a)*r*v,.21+y*v,cos(a)*r*v)
    s.patch(6,1,0x577349,(u,v)=>[.018*cos(tau*u),-1.64+1.86*v,.018*sin(tau*u)])
    s.patch(6,2,0x677a51,(u,v)=>center(v).add(new V(.017*cos(u*tau),0,.017*sin(u*tau))).toArray())
    for(let j=0;j<7;j++){
      const start=center(.4+j*.092),ang=a+(j%2?1:-1)*1.25
      if(i%3===0){
        const off=new V(.26*sin(ang),.25,.26*cos(ang))
        s.patch(4,1,0x829153,(u,v)=>start.clone().addScaledVector(off,v).add(new V(.009*cos(u*tau),0,.009*sin(u*tau))).toArray())
        for(let b=0;b<6;b++){
          const p=start.clone().add(off)
          s.bead(p.x+.056*sin(b),p.y+.04*sin(4*b),p.z+.053*cos(b),.043,0xfff9e3)
        }
      }else s.patch(8,9,j%2?0x759681:0x587a62,(u,v)=>{
        const t=u*2-1,x=.17*t*sin(v*PI)**.63,r=.38*v
        return [start.x+x*cos(ang)+r*sin(ang),start.y+.41*v-.12*v*v+.055*t*t,start.z+r*cos(ang)-x*sin(ang),.6+.42*v+.12*(u===.5)]
      })
    }
    s.patch(7,1,0x4c683c,(u,v)=>[sin(a)*(.13+.16*v)+.038*sin(u*tau),-1.58-v*(1.4+.12*sin(i)),cos(a)*(.13+.16*v)+.038*cos(u*tau)])
  }
  return s.mesh()
}
export function wrapping({wrap,paper,bow,ribbon}){
  const tissue=new Surface(), satin=new Surface(), color=papers[wrap], dye=ribbons[ribbon]
  if(paper!==3){
    const panels=paper===0?7:paper===1?10:1
    for(let i=0;i<panels;i++){
      const sheet=(u,v)=>{
        const t=2*u-1,fold=paper===1?Math.cos(PI*2*t):Math.sin(PI*t)
        const a=t*PI*(panels===1?1:1.55)/panels+i*tau/panels+.3*v
        const flare=paper===0?.37*(1-abs(t-.18))+.2*sin(i*3):paper===1?.18*fold:.12*sin(6*a)
        const r=.31+v*(1.59+(panels===1?0:.19*t)+.06*fold)+.025*Math.cos(21*a)
        const y=-1.67+v*(2.66-.38*cos(a)+flare)
        return polar(a,r,y,.78+.33*v+.08*fold)
      }
      tissue.patch(panels===1?140:20,16,color,sheet)
      tissue.patch(panels===1?140:20,1,0xefce9f,(u,v)=>{
        const [x,y,z]=sheet(u,.982+.008*v)
        return [x*1.004,y,z*1.004]
      })
    }
    tissue.patch(96,10,color,(u,v)=>{
      const a=u*tau,r=.31+v*(.49+.085*sin(12*a))+.02*cos(21*a)
      return polar(a,r,-1.67-v*(1.12+.13*sin(5*a)),.7+.17*v+.09*sin(12*a))
    })
  }
  const group=new T.Group()
  if(paper!==3)group.add(tissue.mesh())
  if(bow!==3){
    const waist=paper===3?.34:.435
    satin.patch(64,6,dye,(u,v)=>polar(u*tau,waist+.015*sin(PI*v),-1.82+v*.31,.8+.17*sin(v*PI)))
    for(const side of [-1,1]){
      for(let j=0;j<(bow===1?2:1);j++){
        const span=(bow===2?.77:1)*(1-.29*j)
        satin.patch(12,40,dye,(u,v)=>{
          const a=tau*v,t=u*2-1,w=Math.sin(PI*v)
          return [side*(.04+span*w+.045*t*sin(a)),-1.66+w*(.23+.24*j)+.23*sin(a)+.11*t*cos(a),waist+.14+.19*w-.14*sin(a)+.1*t*sin(a)+.025*t*t,.83+.14*cos(PI*t)]
        })
      }
      satin.patch(12,30,dye,(u,v)=>{
        const t=u*2-1
        return [side*(.05+.85*v+.13*sin(v*6)+t*.153),-1.68-v*((bow===2?1.69:1.08)+side*.09)+.1*v**5*(1-abs(t)),waist+.17+.16*v+.09*sin(9*v+side)+.078*t*sin(6*v)+.031*t*t,.9+.09*cos(PI*t)]
      })
    }
    satin.bead(0,-1.64,waist+.19,.174,dye,.94)
    group.add(satin.mesh(silk))
  }
  return group
}


// Petal count, length, half-width, cup depth, rim curl, disc radius.
const forms={
  3:[13,.52,.33,.41,.035,.075],4:[32,.78,.101,.06,.025,.345],
  5:[6,.78,.22,.46,.026,.068],6:[32,.48,.245,.47,.093,0],
  7:[45,.64,.082,.14,.012,.17],8:[5,.56,.295,.12,.02,.1],
  9:[6,.52,.19,.33,.027,.063],11:[22,.52,.09,.045,.009,.15],
  12:[38,.65,.29,.45,.054,0],14:[6,.58,.21,.4,.06,.066],
  17:[41,.51,.23,.39,.015,0],19:[64,.47,.081,.38,.01,.055]
}
function variety(s,t,color){
  if(t===10||t===15){
    // Heart-shaped anthurium spathe or rolled calla with a central spadix.
    s.patch(32,18,color,(u,v)=>{
      const a=(u-.5)*6.8,r=.078+.38*v
      if(t===10)return [Math.sin(a)*r*(1-.23*cos(a)),v*(.22+.42*cos(a)),v*(.33+.36*cos(a)),.63+.36*v]
      return polar(a,r*(.5+.47*v),v*(.81+.35*cos(a))-.06*u,.6+.5*v)
    })
    s.bead(0,.35,.08,.063,0xffcf4e,5.7)
    return
  }
  if([13,16,18].includes(t)){
    const count=t===13?39:t===16?48:26
    for(let i=0;i<count;i++){
      const a=i*2.4,v=i/count,r=t===16?.085:.52*Math.sqrt(v)
      const x=r*cos(a),z=r*sin(a),y=t===16?v*1.25:.63-.39*v+.055*sin(i*7)
      s.patch(4,1,0x597d4b,(u,h)=>[x*h+.01*sin(u*tau),y*h,z*h+.01*cos(u*tau)])
      if(t===16)s.bead(x,y,z,.049,color,1.66)
      else for(let j=0;j<4;j++){
        const angle=j*PI/2+a,d=t===13?.074:.033
        s.bead(x+sin(angle)*d,y,z+cos(angle)*d,d*1.08,color,.6)
      }
    }
    return
  }
  const [count,length,width,depth,ruffle,core]=forms[t]
  for(let j=0;j<count;j++){
    const layer=j/count,a=count<10?j*tau/count:j*2.4
    const iris=t===14&&j%2
    s.patch(9,9,color,(u,v)=>{
      const edge=2*u-1,w=sin(PI*v*.99)**.62
      const x=edge*width*w,dist=length*(.4+.6*layer)
      const radius=v*(count<10?length:dist)+.028-.05*edge*edge*w
      const y=depth*v*(1.55-layer)+.09*w+edge*edge*w*.065+ruffle*sin(19*u+j)*v-(iris?.62:0)*v*v
      return [cos(a)*x+radius*sin(a),y,cos(a)*radius-sin(a)*x,.39+.47*v+.25*layer,.036*v**4]
    })
  }
  if(core){
    const dark=t===4||t===7
    s.bead(0,.135,0,core,dark?0x57321c:0xffb120,.55)
    if(dark)for(let i=0;i<50;i++){
      const r=core*Math.sqrt(i/50)
      s.bead(r*sin(i*2.4),.15+.53*core*Math.sqrt(1-i/50),r*cos(i*2.4),.023,i%2?0x8c5820:0x49271c)
    }
    if(t===5||t===9)for(let i=0;i<6;i++){
      s.patch(4,1,0xbb9235,(u,h)=>[.16*h*cos(i)+.012*sin(u*tau),.56*h,.16*h*sin(i)+.012*cos(u*tau)])
      s.bead(.16*cos(i),.56,.16*sin(i),.033,0x853929,2)
    }
  }
}

