/* 按地点建造地标。立柱放在格角，保留纵横贯通的行走路线。 */
'use strict';

function decorateDistrict(A) {
  const { L, P, id, tint } = A, top = L._topH;
  const box = A.box.bind(A), cx=(P.ox+.5)*CELL, cz=(P.oz+.5)*CELL;
  const metal = (x,y,z,w,h,d,c) => box('metal',x,y,z,w,h,d,c);
  const light = (x,y,z,w,h,d,c=tint) => box('light',x,y,z,w,h,d,c);
  const round = (x,y,z,r,h,color,lit=false) => {
    const m = lit ? new THREE.MeshBasicMaterial({color}) : new THREE.MeshLambertMaterial({color});
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r,r,h,16),m);
    mesh.position.set(x,y,z); L.group.add(mesh);
  };
  for (const f of P.features) {
    const x=cx+f.x*CELL+Math.sign(f.x || 1)*1.62, z=cz+f.z*CELL+1.62;
    const obstacle = (w,d,h=top) => L.obstacles.push({x,z,w:w/2,d:d/2,top:h});
    switch (f.kind) {
      case 'column': case 'gold': case 'mirror': case 'pillar': {
        const gold=f.kind==='gold', mirror=f.kind==='mirror';
        if (gold) round(x,top/2,z,.58,top,0xb08753);
        else if (mirror) {
          const mesh = new THREE.Mesh(new THREE.BoxGeometry(1,top,1),new THREE.MeshPhongMaterial({color:0xb6d1e5,specular:0xffffff,shininess:40}));
          mesh.rotation.y=Math.PI/4;mesh.position.set(x,top/2,z);L.group.add(mesh);
        } else box('wall',x,top/2,z,1.36,top,1.36);
        for (let y=0;y<top-1;y+=P.rise) {
          metal(x,y+.13,z,1.49,.26,1.49,A.steel);
          metal(x,y+P.rise-.23,z,1.55,.19,1.55,A.steel);
          if (id!==0) light(x,y+1.28,z,1.43,.1,1.43);
        }
        obstacle(1.45,1.45);
        break;
      }
      case 'arch':
        round(x,top/2,z,.64,top,0xcce9df);
        for(let j=0;j<10;j++) {
          const h=(1-Math.sin((j+.5)*Math.PI/20))*3+.4;
          box('wall',x-Math.sign(f.x)*(j+.5)*.57,top-h/2,z,.58,h,.95);
        }
        light(x,top-.55,z+2,.35,.1,4,0xf1ffff); obstacle(1.25,1.25);
        break;
      case 'duct':
        round(x,top/2,z,.72,top,0x8f5832);
        for(let j=1;j<top;j+=1.8) round(x,j,z,.79,.14,0x384047);
        obstacle(1.46,1.46);break;
      case 'timber':
        metal(x,top/2,z,.5,top,.5,0x705339); metal(x,top-.55,z,.6,.58,23,0x5a412a);
        obstacle(.5,.5);break;
      case 'rack': case 'server': case 'books': case 'drawers': {
        const server=f.kind==='server', books=f.kind==='books', cold=f.kind==='drawers';
        const h=cold?3.1:top-.8, c=books?0x714326:server?0x11202f:cold?0x61767a:0x8f5d35;
        metal(x,h/2,z,1.48,h,2.12,c);obstacle(1.48,2.12,h);
        for (let v=.35;v<h-.1;v+=server?.48:books?.65:cold?.66:1.75) {
          metal(x,v,z,1.63,.08,2.23,books?0x4f3722:0x30333b);
          if (server) light(x,v+.18,z+L.rng.range(-.6,.6),1.53,.04,.72,L.rng.next()>.27?0x479eff:0x45ffb1);
          else if (cold) {metal(x,v+.33,z,1.55,.57,1.94,0x93b0b9);light(x,v+.39,z,1.6,.025,.24);}
          else if (books) for (let j=-4;j<=4;j++) metal(x,v+.32,z+j*.22,1.51,L.rng.range(.28,.54),.18,L.rng.pick([0xa55c47,0xc0986a,0x415854,0x65534c]));
          else metal(x,v+.65,z,1.56,1.18,1.82,L.rng.pick([0xaa865a,0x665335,0x836e53]));
        }
        break;
      }
      case 'tree': {
        round(x,3.5,z,.5,7,0x67452b);obstacle(1,1,7);
        for(let j=0;j<8;j++) {
          const leaf=new THREE.Mesh(new THREE.IcosahedronGeometry(L.rng.range(1.3,2.3),1),new THREE.MeshLambertMaterial({color:L.rng.pick([0x569768,0x95b34d,0x487d39])}));
          leaf.position.set(x+Math.cos(j)*1.5,7+L.rng.next()*3,z+Math.sin(j)*1.5);
          L.group.add(leaf);
        }
        break;
      }
      case 'train': {
        const tx=x-1.62;
        metal(tx,1.63,z,7.94,2.69,1.8,0x386558);
        metal(tx,.46,z,7.94,.56,2,0x283739);
        for (const side of [-1,1]) for(let j=-2;j<=2;j++) light(tx+j*1.5,2.1,z+side*.92,1.15,.77,.05,0xffdf98);
        light(tx,1.3,z,7.9,.12,1.92);
        // 列车占用两格间的一段横向边界，不能直接穿过车身。
        L.obstacles.push({x:tx,z,w:3.97,d:.90,top:3});
        break;
      }
      case 'chandelier':
        round(x,top-1.4,z,.065,2.8,0x6c5335);
        for(let i=0;i<12;i++) round(x+Math.cos(i*Math.PI/6)*1.7,top-3,z+Math.sin(i*Math.PI/6)*1.7,.15,.72,0xffcd80,true);
        break;
      case 'balloons':
        for (let j=0;j<6;j++) {
          const mesh=new THREE.Mesh(new THREE.SphereGeometry(.4,12,8),new THREE.MeshPhongMaterial({color:L.rng.pick([0x8a33bf,0xff5098,0xfbc748,0x26e6bb])}));
          mesh.scale.y=1.4; mesh.position.set(x+Math.sin(j),top-1-L.rng.next()*1.5,z+Math.cos(j)); L.group.add(mesh);
        }
        break;
    }
  }
  if (id===20 || id===12) {
    for (let i=-5;i<=5;i++) {
      metal(cx+i*4,top-.24,cz,.16,.25,44,0x5b887e);
      if (id===12) light(cx+i*4,top-.07,cz,3.6,.1,40,0xdffff9);
      if (id===20) metal(cx,top-.24,cz+i*4,44,.25,.16,0x5b887e);
    }
  }
  if (id===18 || id===7) {
    for (const side of [-1,1]) metal(cx,.36,cz+side*.65,60,.1,.1,0x786d62);
    for (let j=-29;j<=29;j++) metal(cx+j,.31,cz,.24,.08,2,0x604330);
  }
  if (id===2 || id===6) for (const d of [-1,1]) for(let j=0;j<3;j++) {
    const x=cx+(j-1)*.85;
    const pipe=new THREE.Mesh(new THREE.CylinderGeometry(.32,.32,44,12),new THREE.MeshLambertMaterial({color:j===1?0x635446:0x965139}));
    pipe.rotation.x=Math.PI/2;
    pipe.position.set(x+d*4,top-1,cz);L.group.add(pipe);
    for(let z=-19;z<20;z+=4) metal(x+d*4,top-.72,cz+z,.74,1.37,.14,0x30393c);
  }
  if (id===1) for (let z=-4;z<=4;z++) for (const d of [-1,1]) {
    light(cx+6*d,.01,cz+z*4,4,.014,.11,0xcdad77);
  }
  if ([0,9,13,16].includes(id)) {
    for(let s=0;s<L.stories;s++) {
      const distance=id===16 ? 3 : id===13 ? 4 : 5;
      const z=cz-distance*CELL+2;
      metal(cx,s*P.rise+2.9,z,.06,1.35,.07,A.steel);
      A.sign(`0${s+1}  /  ${id===16?'EXIT':'SECTOR'}`,cx,s*P.rise+2.82,z,0,2.7);
    }
  }
  if (id===11) {
    for(let j=0;j<36;j++) {
      const t=j*Math.PI/18;
      metal(cx+Math.cos(t)*35,L.rng.range(-8,12),cz+Math.sin(t)*35,4,30,4,0xedeae3);
    }
  }
}
