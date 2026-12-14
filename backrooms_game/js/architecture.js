/* 静态建筑。相同材质合批，每个构件带独立颜色、UV 与明暗。 */
'use strict';

class Architecture {
  constructor(level) {
    this.L = level;
    this.P = level.plan;
    this.id = level.cfg.id;
    this.tint = this.P.tint;
    this.batches = new Map();
    this.materials = new Map();
    this.chunks = [];
    this.cube = new THREE.BoxGeometry(1,1,1).toNonIndexed().attributes;
    this.steel = this.id === 12 ? 0x88aaaa : [0,4,13,17].includes(this.id) ? 0x725038 : 0x41484d;
  }

  box(type, x,y,z,w,h,d, color = 0xffffff, slopeX = 0, slopeZ = 0, faces = 63) {
    // 16 米一区，只合并邻近的几何，保留视锥与距离裁剪。
    const key = type+'_'+Math.floor(x/16)+'_'+Math.floor(z/16);
    if (!this.batches.has(key)) this.batches.set(key, { type, p:[], n:[], uv:[], c:[] });
    const b = this.batches.get(key), g = this.cube;
    const rgb = new THREE.Color(color).convertSRGBToLinear();
    const lit = type==='wall' || type==='floor' || type==='ceil';
    // BoxGeometry 六面顺序 +X -X +Y -Y +Z -Z。内部遮住的面不上传显卡。
    for (let i=0; i<36; i++) {
      if (!(faces & (1 << (i/6|0)))) { i+=5; continue; }
      const a = g.position.getX(i)*w, v = g.position.getY(i)*h, c = g.position.getZ(i)*d;
      const nx = g.normal.getX(i), ny = g.normal.getY(i), nz = g.normal.getZ(i);
      b.p.push(x+a, y+v+slopeX*a+slopeZ*c, z+c);
      b.n.push(nx-slopeX*ny,ny,nz-slopeZ*ny);
      b.uv.push(g.uv.getX(i)*(nx ? d : w)/CELL, g.uv.getY(i)*(ny ? d : h)/CELL);
      const shade = type === 'light' ? 1 : ny < 0 ? 0.85 : ny > 0 ? 1 : (nx ? 0.83 : 1)*(v < 0 ? 0.68 : 1);
      const brightness = lit ? shade*(.91+.14*Math.cos((x+a)*.4)*Math.cos((z+c)*.4)) : shade;
      b.c.push(brightness*rgb.r, brightness*rgb.g, brightness*rgb.b);
    }
  }

  flush() {
    const cfg = this.L.cfg;
    for (const b of this.batches.values()) {
      const type=b.type;
      const geo = new THREE.BufferGeometry();
      for (const [key, a, size] of [['position',b.p,3],['normal',b.n,3],['uv',b.uv,2],['color',b.c,3]])
        geo.setAttribute(key, new THREE.Float32BufferAttribute(a,size));
      if (!this.materials.has(type)) {
        const opt = { vertexColors:true };
        const tex = cfg.textures[type];
        if (tex) {
          const canvas = tex.startsWith('whiteVoid') ? Tex.whiteVoid(type) : Tex[tex === 'woodCeil' ? 'wood' : tex]();
          opt.map = Tex.toTexture(canvas);
          opt.map.encoding = THREE.sRGBEncoding;
          opt.map.anisotropy = 1;
        }
        const mat = type === 'light' ? new THREE.MeshBasicMaterial(opt) : new THREE.MeshLambertMaterial(opt);
        this.materials.set(type,mat);
      }
      const mesh = new THREE.Mesh(geo,this.materials.get(type));
      mesh.matrixAutoUpdate=false;
      geo.computeBoundingBox();
      geo.computeBoundingSphere();
      this.chunks.push(mesh);
      this.L.group.add(mesh);
    }
    this.batches.clear();
  }

  cull(position) {
    const radius = this.P.sky ? 52 : Math.min(42, 2.1/this.L.sceneRef.fog.density);
    for (const mesh of this.chunks) {
      mesh.visible = mesh.geometry.boundingBox.distanceToPoint(position) < radius;
    }
    for (const it of this.L.items) {
      if (it.mesh && it.type !== 'device' && !it.taken && !it.inUse) it.mesh.visible=U.dist2(it.x,it.z,position.x,position.z)<24*24;
    }
  }

  build() {
    const L = this.L, P = this.P, { W, H, cfg } = L;
    const box = this.box.bind(this);
    for (let j=0; j<H; j++) for (let i=0; i<W; i++) {
      const k = j*W+i, x = (i+.5)*CELL, z = (j+.5)*CELL;
      if (L.grid[j][i]) {
        if (P.floating) continue;
        let faces = 0, adjacent = 0;
        for (let t=0;t<4;t++) {
          const [a,b]=AXES[t];
          if (L.isSolidCell(i+a,j+b)) continue;
          faces |= [1,2,16,32][t];
          adjacent=Math.max(adjacent,L._ceilTopAt(i+a,j+b));
        }
        if (!faces) continue;
        const top = this.id === 14 ? L.rng.int(4,9)*4 : this.id === 22 ? L.rng.int(1,5) : P.sky ? L._topH : adjacent;
        box('wall',x,top/2,z,CELL,top,CELL,0xffffff,0,0,faces | (P.sky?4:0));
        if (this.id === 14) {
          for (let y=3; y<top; y+=3.6) box(L.rng.next()<.2?'light':'metal', x,y,z,4.04,1.5,4.04, L.rng.pick([0x5e706c,0x53616e,0x97b7bc]));
        }
        continue;
      }
      if (!P.sky) {
        const top = L._ceilTopAt(i,j);
        box('ceil',x,top+.1,z,CELL,.2,CELL,0xffffff,0,0,8);
        if (P.high.has(k)) {
          for (const [a,b] of AXES) {
            if (L.isSolidCell(i+a,j+b) || P.high.has(k+a+b*W)) continue;
            const h = top-cfg.wallH;
            box('wall',x+2*a,top-h/2,z+2*b,a?.1:4,h,b?.1:4);
            box('metal',x+2*a,cfg.wallH,z+2*b,a?.18:4,.16,b?.18:4,this.steel);
          }
          if (j%2 === 0) box('metal',x,top-.13,z+1.85,4,.27,.25,this.id === 0 ? 0xb8a870 : this.steel);
        }
        if (cfg.lampsEvery < 90 && (P.high.has(k) ? (i+j)%2 === 0 : (i*7+j)%cfg.lampsEvery === 0)) this.lamp(x,top,z);
      }
    }
    for (const wall of P.partitions) {
      if (wall.train) continue;
      const {x,z,y,h,dx,dz} = wall;
      box('wall',x,y+h/2,z,dx?.24:4.04,h,dz?.24:4.04);
      box('metal',x,y+.09,z,dx?.3:4.07,.18,dz?.3:4.07,this.steel);
      if (h>2.7) box('metal',x,y+h-.045,z,dx?.29:4.04,.09,dz?.29:4.04,0x9f9466);
    }
    this.ladders();
    for (const n of P.nodes) {
      if (n.flight) continue;
      const { wx:x, wz:z, y } = n;
      box('floor',x,y-.14,z,4,.28,4,0xffffff,0,0,n.s || P.floating ? 63 : 4);
      if (n.s) {
        box('metal',x,y-.25,z,4.02,.17,4.02,this.steel);
        if ((n.x+n.z)%2 && !P.sky && !cfg.dark) this.lamp(x,y-.34,z);
        for (const [dx,dz] of AXES) {
          if (n.edges.some(e => e.x===n.x+dx && e.z===n.z+dz) || L.isSolidCell(n.x+dx,n.z+dz) && !P.floating) continue;
          if (L.ladders.some(l => l.exit===n && l.ex===-dx && l.ez===-dz)) continue;
          const a = x+1.94*dx, b = z+1.94*dz;
          box('metal',a,y-.06,b,dx?.18:4,.3,dz?.18:4,this.steel);
          box('light',a+dx*.1,y-.02,b,dx?.024:3.5,.048,dz?.024:3.5,this.tint);
          // 有意留出少量无护栏的落差捷径，白色虚空只留导光边线。
          if (P.floating || ((n.i+n.s)%11 === 0 && n.s===1 && this.id!==16)) continue;
          L.addBarrier(n,dx,dz,y-.22,y+.98);
          for (const v of [-1.95,0,1.95]) box('metal',a+dz*v,y+.5,b+dx*v,.07,1,.07,this.steel);
          for (const v of [.48,1]) box('metal',a,y+v,b,dx?.085:4,.085,dz?.085:4,this.steel);
        }
      } else {
        for (const [dx,dz] of AXES) if (L.isSolidCell(n.x+dx,n.z+dz) && !P.floating) {
          box('metal',x+dx*1.96,.105,z+dz*1.96,dx?.09:4,.21,dz?.09:4,this.steel,0,0,4|(dx>0?2:dx<0?1:dz>0?32:16));
          if ([1,9,16,18].includes(this.id)) box('metal',x+dx*1.98,1.26,z+dz*1.98,dx?.05:4,.2,dz?.05:4,this.tint);
        }
      }
    }
    if (L.holeNode) {
      const {wx:x,wz:z} = L.holeNode;
      box('metal',x,-5,z,4,.1,4,0x000000);
      for (const [dx,dz] of AXES) {
        box('metal',x+dx*2,-2.5,z+dz*2,dx?.06:4,5,dz?.06:4,0x121015);
        for (let t=-1.6;t<2;t+=.8) box('light',x+dx*2.1+dz*t,.012,z+dz*2.1+dx*t,dx?.14:.45,.024,dz?.14:.45,0xf4973b);
      }
    }
    for (const f of P.flights) this.stair(f);
    decorateDistrict(this);
    this.flush();
    this.atmosphere();
  }

  lamp(x,y,z) {
    const L = this.L;
    const col = L.cfg.partyLights ? L.rng.pick([0xf82e97,0x7afbef,0xffda88]) : this.id===16 || this.id===10 ? 0xff4521 : this.id===0 ? 0xfff5cb : 0xc9f9fb;
    this.box('metal',x,y-.055,z,1.94,.1,.86,0x676450,0,0,8);
    this.box('light',x,y-.12,z,1.78,.04,.73,L.cfg.dark ? 0x344444 : col,0,0,8);
  }

  stair(f) {
    const L = this.L, { dx,dz,n,ax,az,y } = f, length = n*CELL;
    const ramp = this.id === 1 || this.id === 14;
    const count = ramp ? 1 : Math.ceil(this.P.rise/.185);
    const h = this.P.rise/count, d = length/count;
    const a = dx*this.P.rise/length, b = dz*this.P.rise/length;
    const box = (type,u,v,height,width,thickness,depth,color,sloped=false) => {
      this.box(type, ax+u*dx+v*dz, y+height, az+u*dz-v*dx, dx?depth:width, thickness, dx?width:depth, color, sloped?a:0, sloped?b:0);
    };
    for (let t=0;t<count;t++) {
      const top = (t+1)*h;
      const thickness = f.s || ramp ? .28 : top+.1;
      box('floor',(t+.5)*d,0,(ramp?h*.5:top)-thickness/2,4,thickness,d+.004,0xffffff,ramp);
      if (!ramp) box('metal',t*d+.032,0,top+.007,3.98,.014,.066,this.steel);
      for (const side of [-1,1]) box('light',t*d+.05,1.62*side,ramp?.04:top+.018,.27,.022,.092,this.tint);
    }
    for (const side of [-1,1]) {
      box('metal',length/2,1.93*side,this.P.rise/2+.06,.14,.38,length,this.steel,true);
      box('metal',length/2,1.93*side,this.P.rise/2+1,.105,.1,length,this.steel,true);
      box('light',length/2,1.93*side,this.P.rise/2+1.06,.068,.024,length,this.tint,true);
      if (ramp) box('light',length/2,side*1.5,this.P.rise/2+.02,.09,.024,length,0xffec8c,true);
      for (let j=0; j<=length; j+=2) box('metal',j,1.93*side,this.P.rise*j/length+.55,.085,1,.085,this.steel);
    }
    const mid = f.y+this.P.rise/2;
    if (!f.s && ramp) box('metal', length/2,0,mid/2-.1,3.96,mid+.04,length,this.steel,true);
    for (let t=1;t<=n;t++) {
      const k = (f.z+dz*t)*L.W+f.x+dx*t;
      const node = this.P.columns.get(k).find(p => p.flight===f);
      for (const side of [-1,1]) L.addBarrier(node,dz*side,dx*side,f.s ? (x,z) => this.P.height(node,x,z)-.25 : -1, y+this.P.rise+1);
    }
    this.sign(`${f.s+1}F  /  ${f.s+2}F`, ax+dz*1.86, y+1.47, az-dx*1.86, Math.atan2(-dx,-dz), 1.12);
  }

  sign(text, x,y,z,angle,width) {
    const c = document.createElement('canvas'); c.width=512; c.height=144;
    const ctx=c.getContext('2d');
    ctx.fillStyle='#1c241f';ctx.fillRect(0,0,c.width,c.height);
    ctx.fillStyle=ctx.strokeStyle='#fff0bc';ctx.lineWidth=6;ctx.strokeRect(6,6,500,132);
    ctx.font='bold 78px monospace';ctx.textAlign='center';ctx.fillText(text,256,99,466);
    const map = Tex.toTexture(c); map.encoding=THREE.sRGBEncoding;
    const plate = new THREE.Mesh(new THREE.BoxGeometry(width,width*.28,.05),new THREE.MeshBasicMaterial({map}));
    plate.position.set(x,y,z);plate.rotation.y=angle;
    this.L.group.add(plate);
  }

  // 天梯只作近路，生成目标与实体路径均不依赖它。
  ladders() {
    const L=this.L, P=this.P;
    if (![0,1,2,3,6,7,8,13,14,17,21].includes(this.id)) return;
    for (const n of P.nodes) {
      if (n.s!==1 || n.flight || P.reserved.has(n)) continue;
      for (const [dx,dz] of AXES) {
        const i=n.i-dx-dz*L.W, col=P.columns.get(i);
        if (!col || col.length!==1 || col[0].s || P.noFixtures.has(i) || P.reserved.has(col[0]) || col[0].d<4) continue;
        const x=n.wx-dx*2.45, z=n.wz-dz*2.45;
        L.ladders.push({x,z,y0:0,y1:P.rise,ex:dx,ez:dz,scx:n.x-dx,scy:n.z-dz,exit:n});
        L.empties=L.empties.filter(c => c.y*L.W+c.x!==i);
        for (const d of [-1,1]) this.box('metal',x+dz*d*.38,P.rise/2+.25,z+dx*d*.38,.085,P.rise+.5,.085,this.tint);
        for (let h=.24;h<P.rise;h+=.33) this.box('metal',x,h,z,dx?.08:.8,.07,dz?.08:.8,0xd7bc75);
        return;
      }
    }
  }

  atmosphere() {
    const L=this.L, P=this.P, cfg=L.cfg, scene=L.sceneRef;
    const fog = this.id===20 ? 0x92c8b1 : cfg.fogColor;
    scene.background=new THREE.Color(fog);
    scene.fog=new THREE.FogExp2(fog, cfg.fogDensity*(P.sky ? .85 : 1));
    scene.add(new THREE.AmbientLight(0xffffff, this.id===5 ? .018 : cfg.dark ? .2 : .46));
    L.hemi=new THREE.HemisphereLight(cfg.ambient.sky,cfg.ambient.ground,cfg.ambient.intensity*1.25);
    L.group.add(L.hemi);
    for (let i=0; i<Math.min(2,cfg.pointLights); i++) {
      const f=P.flights[i%P.flights.length];
      const pl=new THREE.PointLight(i%2 ? P.tint : this.id===0 ? 0xffecaa : 0xc2e5ff, cfg.dark ? 0 : .95, 14, 1.65);
      pl.position.set(f.ax+f.dx*(i>1?7:0),f.y+P.rise*(i>1?1.5:.82),f.az+f.dz*(i>1?7:0));
      L.group.add(pl); L.pointLights.push(pl);
    }
    if (cfg.flickerHeavy || cfg.alarm) L.alarmLights=L.pointLights;
    if (cfg.water) {
      const water = new THREE.Mesh(new THREE.PlaneGeometry(L.W*CELL,L.H*CELL), new THREE.MeshPhongMaterial({
        color:cfg.poolrooms ? 0x22b5be : 0x125065, specular:0xaadfff, shininess:65,
        transparent:true, opacity:.54, emissive:cfg.poolrooms?0x0b4247:0x020e15,
      }));
      water.rotation.x=-Math.PI/2;
      water.position.set(L.W*2,.31,L.H*2); L.group.add(water);L.waterMesh=water;
    }
    if (cfg.noDust) return;
    const geometry=new THREE.BufferGeometry(), storm=cfg.windStorm;
    const pos=new Float32Array((storm ? 1400 : 120)*3);
    for (let i=0;i<pos.length;i+=3) {
      pos[i]=L.rng.range(0,L.W*CELL);pos[i+1]=L.rng.range(0,L._topH);pos[i+2]=L.rng.range(0,L.H*CELL);
    }
    geometry.setAttribute('position',new THREE.BufferAttribute(pos,3));
    L.dust=new THREE.Points(geometry,new THREE.PointsMaterial({color:storm?0xffffff:0xffdda1,size:storm?.13:.04,transparent:true,opacity:storm?.92:.52,depthWrite:false}));
    L.group.add(L.dust);
  }
}
