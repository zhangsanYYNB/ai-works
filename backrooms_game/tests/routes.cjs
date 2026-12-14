'use strict';
// 从仓库根目录运行 node backrooms_game/tests/routes.cjs，无需启动游戏或 WebGL。
const fs = require('node:fs');
const assert = require('node:assert/strict');
const THREE = require('../../vendor/three.min.js');
const noop = () => {};
const context = {
  THREE, console, localStorage:{getItem:()=>null,setItem:noop}, window:{ addEventListener:noop }, navigator:{maxTouchPoints:0},
  Sound:new Proxy({}, { get:()=>noop }),
  document:{addEventListener:noop,createElement:()=>({getContext:()=>({strokeRect:noop,fillText:noop,fillRect:noop})})},
  Tex:new Proxy({toTexture:()=>new THREE.Texture()}, {get:(obj,key)=>obj[key] || noop}),
};
const source=['utils','maps','plans','fixtures','districts','architecture','level','guide','player','entity','game']
  .map(name=>fs.readFileSync(`${__dirname}/../js/${name}.js`,'utf8')).join('\n');
const {LEVEL_CFGS,Level,Player,Entity,RouteGuide,Game} = new Function(...Object.keys(context),source+'\nreturn {LEVEL_CFGS,Level,Player,Entity,RouteGuide,Game}')(...Object.values(context));
const player = new Player(new THREE.PerspectiveCamera(),{addEventListener:noop});
let maps=0, flights=0;
for (const cfg of LEVEL_CFGS) {
  for (let seed=0;seed<(Number(process.argv[2]) || 50);seed++) {
    const L=new Level(cfg,seed).generate(), P=L.plan;
    const label=`L${cfg.id} seed=${seed}`;
    assert.equal(P.flood(),P.nodes.length,label);
    assert.ok(L.stories>=2 && P.flights.length,label);
    for (const t of [...L.items,...L.exits]) {
      if (t.kind==='hole') { assert.ok(t.node.edges.some(n=>n.d>=0),label); continue; }
      assert.ok(t.node.d>0 && !t.node.flight,label);
      assert.equal(P.at(t.x,t.z,t.y+.3),t.node,label);
    }
    if (!L.powerOn) for (const name of ['fuse','powerbox']) assert.ok(L.items.some(t=>t.type===name),label);
    if (L.mainExit.lock) assert.ok(L.items.some(t=>t.type===L.mainExit.lock),label);
    assert.ok(L.items.some(t=>t.type==='tape'),label);
    maps++;
  }
  const L=new Level(cfg,71);
  L.build(new THREE.Scene()); L.update(.05);
  const P=L.plan;
  if (!cfg.id) {
    const eye=new THREE.Vector3(P.start.wx,1.62,P.start.wz);
    L.arch.cull(eye);
    const distance=(type,x,y,z) => {
      const mat=L.arch.materials.get(type);
      assert.equal(mat.onBeforeCompile,THREE.Material.prototype.onBeforeCompile,'开场材质不注入自定义着色器');
      const faces=L.arch.chunks.filter(mesh=>mesh.visible && mesh.material===mat);
      const ray=new THREE.Raycaster(eye,new THREE.Vector3(x,y,z));
      return ray.intersectObjects(faces)[0]?.distance;
    };
    assert.equal(distance('wall',0,0,-1),6);
    assert.equal(distance('wall',1,0,0),2);
    assert.equal(distance('wall',-1,0,0),2);
    assert.ok(Math.abs(distance('floor',0,-1,0)-1.62)<.01);
    assert.ok(Math.abs(distance('ceil',0,1,0)-1.18)<.01);
    assert.ok(L.arch.chunks.some(mesh=>!mesh.visible));
  }
  // 在陈设和栏杆生成后检查每条实际导航边，防止列车、隔墙切断路线。
  for (const n of P.nodes) for (const m of n.edges) {
    if (n.i>=m.i) continue;
    for (let j=0;j<=12;j++) {
      const x=n.wx+(m.wx-n.wx)*j/12, z=n.wz+(m.wz-n.wz)*j/12;
      const feet=P.height(j<6?n:m,x,z);
      assert.ok(!L.circleHitsWall(x,z,player.radius,feet) && L.overhead(x,z,feet)>feet+1.9,`碰撞 L${cfg.id} (${x},${z})`);
    }
  }
  const game=context.window.GAME={level:L,player,levelIdx:cfg.id};
  player.reset(...L.playerStart,P.entry.yaw,P.start.y,P.entry.pitch);
  const guide=new RouteGuide(game);
  for(let i=0;i<L.exits.length+2;i++) {
    if (guide.target) assert.equal(guide.path.at(-1),guide.target.node,`引路 L${cfg.id}`);
    guide.cycle();
  }
  for (const t of L.items) {
    player.reset(t.node.wx,t.node.wz,0,t.node.y);
    assert.equal(Game.prototype._findInteractable.call(game),t,`互动 L${cfg.id} ${t.type}`);
  }
  // 直接用移动控制器跑完两边楼梯，包括上下跑同一平面坐标的情况。
  for (const f of P.flights) for (const dir of [1,-1]) {
    const start=dir===1 ? 0 : f.n+1;
    const x=(f.x+f.dx*start+.5)*4,z=(f.z+f.dz*start+.5)*4;
    const s=dir===1?f.s:f.s+1;
    player.reset(x,z,Math.atan2(-f.dx*dir,-f.dz*dir),s*P.rise);
    player.keys.KeyW=true;
    for(let j=0;j<200;j++) {
      player.update(.05,L,false);
      if(Math.hypot(player.pos.x-x,player.pos.z-z)>=(f.n+1)*4-.18) break;
    }
    const label=`L${cfg.id} ${f.s}F (${f.x},${f.z}) dir=${dir} h=${player.feetY}`;
    assert.ok(Math.abs(player.feetY-(s+dir)*P.rise)<.01,label);
    assert.ok(Math.hypot(player.pos.x-x,player.pos.z-z)>=(f.n+1)*4-.18,label);
    flights++;
  }
  if (cfg.entity) {
    const e=new Entity(L,cfg.entity);
    const target=P.nodes.find(n=>n.s===L.stories-1 && !n.flight);
    for(let j=0;j<2600 && e.node!==target;j++) e._navigate(target,.05);
    assert.ok(e.node===target,`实体上楼 L${cfg.id} 卡在 ${e.pos.x},${e.pos.y}`);
  }
}
console.log(`${maps} 张随机地图，${LEVEL_CFGS.length} 个场景，${flights} 次上下楼，实体寻路和交互检查通过`);
