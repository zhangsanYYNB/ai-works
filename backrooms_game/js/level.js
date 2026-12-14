/* 关卡生命周期、分层碰撞、出口与物品。楼面图由 FloorPlan 构建，渲染见 architecture.js。 */
'use strict';

class Level extends LevelFixtures {
  constructor(cfg, seed) {
    super();
    this.cfg = cfg;
    this.seed = seed >>> 0;
    this.rng = new RNG(this.seed);
    this.W = this.H = cfg.size;
    this.items = [];
    this.obstacles = [];
    this.exits = [];
    this.holeCells = [];
    this.ladders = [];
    this.controls = [];
    this.pointLights = [];
    this.flickerMats = [];
    this.glitchMats = [];
    this.powerOn = !cfg.exits.some(e => e.needsPower);
    this.time = 0;
    this._lampPhase = this.rng.next()*10;
  }

  cellToWorld(cx, cy) { return [(cx+.5)*CELL, (cy+.5)*CELL]; }
  worldToCell(x, z) { return [Math.floor(x/CELL), Math.floor(z/CELL)]; }
  isSolidCell(cx, cy) { return this.grid[cy]?.[cx] !== 0; }
  isHoleCell(cx, cy) { return this.floorMap[cy*this.W+cx] === HOLE_DEPTH; }
  storyAt(y) { return U.clamp(Math.round(y / this.storyH), 0, this.stories-1); }
  groundAt(x, z, capY) {
    const n = this.plan.at(x, z, capY);
    return n ? this.plan.height(n, x, z) : HOLE_DEPTH;
  }
  _ceilTopAt(cx, cy) {
    if (this.plan.sky) return Infinity;
    return this.plan.high.has(cy*this.W+cx) ? this._topH : this.cfg.wallH;
  }
  overhead(x, z, feet) {
    const [cx, cy] = this.worldToCell(x, z);
    let top = this._ceilTopAt(cx, cy);
    const col = this.plan.columns.get(cy*this.W+cx);
    if (col) for (const n of col) {
      const h = this.plan.height(n, x, z);
      if (h > feet + 0.72) top = Math.min(top, h-0.28);
    }
    return top;
  }

  // 栏杆、楼梯侧面和装饰的碰撞体都按高度过滤。一个边界登记在两侧格中。
  addBarrier(n, dx, dz, low, high) {
    const edge = { x:n.wx+dx*CELL/2, z:n.wz+dz*CELL/2, dx, dz, low, high };
    for (const i of [n.i, n.i+dx+dz*this.W]) {
      if (!this.plan.barriers.has(i)) this.plan.barriers.set(i, []);
      this.plan.barriers.get(i).push(edge);
    }
  }

  circleHitsWall(x, z, r, feet = 0) {
    const [cx, cy] = this.worldToCell(x, z);
    for (let j = Math.floor((z-r)/CELL); j <= Math.floor((z+r)/CELL); j++)
      for (let i = Math.floor((x-r)/CELL); i <= Math.floor((x+r)/CELL); i++) {
        if (!this.isSolidCell(i, j) || this.plan.floating) continue;
        const wx = U.clamp(x, i*CELL, (i+1)*CELL), wz = U.clamp(z, j*CELL, (j+1)*CELL);
        if (U.dist2(x,z,wx,wz) < r*r) return true;
      }
    const edges = this.plan.barriers.get(cy*this.W+cx);
    if (edges) for (const b of edges) {
      const low = typeof b.low === 'function' ? b.low(x,z) : b.low;
      if (feet+1.6 <= low || feet >= b.high) continue;
      if (Math.abs(b.dx ? x-b.x : z-b.z) < r+0.07 && Math.abs(b.dx ? z-b.z : x-b.x) < CELL/2) return true;
    }
    for (const o of this.obstacles) {
      if (feet >= (o.top ?? 2.65) || feet+1.6 < (o.y || 0)) continue;
      const dx = Math.max(0, Math.abs(x-o.x) - (o.w || 0));
      const dz = Math.max(0, Math.abs(z-o.z) - (o.d || 0));
      if (dx*dx+dz*dz < (r+(o.r || 0))**2) return true;
    }
    return false;
  }

  losClear(ax, az, bx, bz, ay = 1.4, by = 1.4) {
    const steps = Math.ceil(Math.hypot(bx-ax,bz-az,by-ay)/0.24);
    for (let i = 1; i < steps; i++) {
      const t = i/steps, x = U.lerp(ax,bx,t), z = U.lerp(az,bz,t), y = U.lerp(ay,by,t);
      const [cx, cy] = this.worldToCell(x,z);
      if (this.isSolidCell(cx,cy)) return false;
      const k=cy*this.W+cx;
      const walls=this.plan.blockedEdges.get(k);
      if (walls) for (const w of walls) {
        if (y>=w.y && y<=w.y+w.h && Math.abs(w.dx ? x-w.x : z-w.z)<.16) return false;
      }
      const col = this.plan.columns.get(k);
      if (col) for (const n of col) {
        const h = this.plan.height(n,x,z);
        if (y < h && (!n.s || y > h-0.3)) return false;
      }
    }
    return true;
  }

  // 只生成数据，便于无 WebGL 环境做全关卡连通性回归。
  generate() {
    const cfg = this.cfg, id = cfg.id;
    const layout = cfg.layout || LEVEL_LAYOUTS[id] || 'maze';
    const map = genMap(this.rng, this.W, this.H, { ...cfg, layout });
    this.grid = map.grid;
    this.plan = new FloorPlan(this);
    this.plan.divideRooms();
    const P = this.plan, top = this.stories-1;
    this.floorMap = new Float32Array(this.W*this.H);
    if (P.floating) {
      this.floorMap.fill(HOLE_DEPTH);
      for (const n of P.nodes) if (!n.s) this.floorMap[n.i] = 0;
    }
    const hole = cfg.exits.find(e => e.kind === 'hole');
    if (hole) {
      // 洞只能挖在非割点上，且不能吞掉楼梯平台或道具。
      const candidates = P.ground.filter(n => n.d >= 5 && !P.noFixtures.has(n.i));
      const offset = this.rng.int(0, candidates.length-1);
      for (let i = 0; i < candidates.length; i++) {
        const n = candidates[(i+offset)%candidates.length];
        if (P.flood(n) !== P.nodes.length-1) continue;
        this.holeNode = n;
        P.remove(n);
        P.nodes.splice(P.nodes.indexOf(n), 1);
        P.ground.splice(P.ground.indexOf(n), 1);
        this.floorMap[n.i] = HOLE_DEPTH;
        break;
      }
      if (!this.holeNode) throw new Error('没有可安全挖洞的地面');
      P.flood();
    }
    // 首选出口带玩家走完这座建筑，其余分支允许中途撤离。
    const down = [7, 16, 19, 22].includes(id);
    const main = cfg.exits[P.main];
    const pickExit = (e, i) => {
      let s = i === P.main ? (down ? 0 : top) : 0;
      if (i !== P.main && e.kind !== 'hole' && top > 1 && (i === 1 || id === 0 && i === 2)) s = 1;
      if (id === 0 && i === 1) s = 0;
      if (id === 11 && i !== P.main) s = 2;
      if (id === 5 && i === P.main) s = 1;
      if (id === 15 && i === 0) s = 1;
      const n = e.kind === 'hole' ? this.holeNode : this.pick(s, i === P.main ? 'far' : 'branch');
      this.exits[i] = { ...e, node:n, x:n.wx, y:n.y, z:n.wz, used:false };
    };
    pickExit(main, P.main);
    cfg.exits.forEach((e, i) => { if (i !== P.main) pickExit(e,i); });
    this.mainExit = this.exits[P.main];
    if (main.needsPower) {
      this.addItem('fuse', this.pick(1, 'branch'));
      this.addItem('powerbox', this.pick(0, 'near'));
    }
    if (main.lock === 'keycard') this.addItem('keycard', this.pick(top === 1 ? 0 : 1, 'branch'));
    if ([3, 9, 17, 23].includes(id)) {
      this.mainExit.lock = 'code';
      this.addItem('code', this.pick(top-1, 'branch'));
    }
    if ([2, 6, 8, 12, 13, 16, 18, 22].includes(id)) {
      const valve = [2, 6, 12, 18].includes(id);
      const floors = id === 16 ? [3,2,1] : id === 22 ? [1,0] : valve ? [1,0] : [1,top];
      for (const s of floors) this.controls.push(this.addItem(valve ? 'valve' : 'relay', this.pick(s, 'branch')));
      if (this.mainExit.kind !== 'hole') this.mainExit.controls = true;
    }
    this.addItem('tape', this.pick(down ? 1 : top, 'branch'));
    for (const [i, note] of NOTE_TEXTS[id].entries()) {
      Object.assign(this.addItem('note', this.pick(i ? 1 : 0, 'any')), { title:note.t, body:note.b });
    }
    if (!P.floating) {
      for (let i=0; i<(cfg.bottle || 2); i++) this.addItem('bottle', this.pick(i === 1 ? 1 : 0, i ? 'any' : 'near'));
      for (let i=0; i<(cfg.adrenaline || 0); i++) this.addItem('adrenaline', this.pick(i%2, i === 0 ? 'near' : 'any'));
      for (let i=0; i<2; i++) {
        this.addItem('almond', this.pick(i, 'any'));
        this.addItem('locker', this.pick(i, 'any'));
      }
      if (cfg.entity) this.addItem('locker', this.pick(0, 'near'));
    }
    if (cfg.entity) {
      const start = id === 10 ? P.columns.get(P.index(-4,8))[0] : this.pick(0, cfg.entity.nearStart ? 'near' : 'far');
      this.entitySpawn = [start.wx, start.wz];
    }
    this.empties = P.ground.filter(n => !P.reserved.has(n) && !P.blockedEdges.has(n.i)).map(n => ({ x:n.x, y:n.z, d:n.d }));
    return this;
  }

  pick(s, mode) {
    const P = this.plan;
    const free = P.nodes.filter(n => !n.flight && !P.reserved.has(n) && n.d > 0);
    const floor = free.filter(n => n.s === s);
    let best = null, score = -Infinity;
    for (const n of floor.length ? floor : free) {
      let v = mode === 'near' ? -Math.abs(n.d-5)*3 : mode === 'far' ? n.d : mode === 'branch' ? -Math.abs(n.d-12) : 0;
      v += this.rng.next()*5;
      if (P.noFixtures.has(n.i)) v -= 8;
      if (n.d < 3) v -= 15;
      for (const m of P.reserved) if (m.s === n.s && Math.abs(m.x-n.x)+Math.abs(m.z-n.z) < 3) v -= 4;
      if (v > score) { score = v; best = n; }
    }
    P.reserved.add(best);
    return best;
  }

  addItem(type, node) {
    const item = { type, node, x:node.wx, y:node.y, z:node.wz, taken:false };
    this.items.push(item);
    return item;
  }

  build(scene) {
    this.generate();
    this.sceneRef = scene;
    this.group = new THREE.Group();
    scene.add(this.group);
    this.arch = new Architecture(this);
    this.arch.build();
    for (const e of this.exits) {
      const cell = { x:e.node.x, y:e.node.z, floor:e.y };
      Object.assign(e, this._buildDevice(this.group, e, cell));
      if (e.kind !== 'glitch' && e.kind !== 'hole') this.items.push({ type:'device', ref:e, node:e.node, x:e.x, z:e.z, y:e.y });
    }
    for (const it of this.items) {
      if (it.type === 'device') continue;
      const key = ['keycard','fuse','powerbox','code','relay','valve','tape'].includes(it.type);
      const mesh = this.makeFixture(it);
      const lift = !['locker','powerbox','valve','relay'].includes(it.type) ? (this.cfg.water && !it.y ? 0.44 : 0.08) : 0;
      // 保持格中心的寻路通道畅通。
      if (it.type === 'locker' || it.type === 'powerbox' || this.controls.includes(it)) {
        it.x += 1.3; it.z -= 1.15;
        mesh.rotation.y = -0.75;
        this.obstacles.push({ x:it.x, z:it.z, y:it.y, top:it.y+1.9, r:0.44 });
      }
      mesh.position.set(it.x, it.y+lift, it.z);
      if (it.type !== 'locker') {
        const halo = new THREE.Mesh(new THREE.RingGeometry(key ? 0.48 : 0.24, key ? 0.54 : 0.27, 24),
          new THREE.MeshBasicMaterial({ color:key ? 0xffd67e : 0x71c0ba, side:THREE.DoubleSide }));
        halo.rotation.x = -Math.PI/2;
        halo.position.y = 0.015;
        mesh.add(halo);
      }
      it.mesh = mesh;
      this.group.add(mesh);
    }
    if (this.cfg.props && this.empties.length > 4) this._placeProps(this.group, this.empties);
    if (this.cfg.shadowEvent) {
      const mat = new THREE.MeshBasicMaterial({ color:0x010102 });
      const figure = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CylinderGeometry(.16,.24,1.45,8),mat);
      const head = new THREE.Mesh(new THREE.SphereGeometry(.15,8,8),mat);
      body.position.y = .95; head.position.y = 1.82;
      figure.add(body,head); figure.visible = false; this.group.add(figure);
      this.shadowFigure = figure; this.shadowTimer = 15 + this.rng.next()*20; this.shadowActiveT = 0;
    }
  }
}
