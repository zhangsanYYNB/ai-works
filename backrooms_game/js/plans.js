/* 按建筑平面布置楼板与楼梯。坐标以中庭为原点，z 正向朝南，s=0 是底层。 */
'use strict';

// 名称、推荐出口索引、层高、楼梯边灯。编号与存档中的层级 id 一致。
const DISTRICTS = [
  ['折叠中庭', 3, 3.8, 0xffcf66], ['双坡停车楼', 0, 3.6, 0xffae38],
  ['蒸汽竖井', 1, 4, 0xff813d], ['空中连廊', 0, 3.5, 0x96ffda],
  ['宴会厅', 0, 4, 0xffc063], ['盲道', 0, 3.6, 0x6c98b2],
  ['泄洪渠', 3, 4, 0x52e8f6], ['断层栈道', 3, 4.4, 0xffb552],
  ['吊运平台', 2, 4.8, 0xffab34], ['十字病区', 2, 3.6, 0x80ffd5],
  ['紧急疏散线', 0, 3.6, 0xff5035], ['升天阶', 0, 4.2, 0xffd477],
  ['日光浴场', 1, 4.2, 0x20aec1], ['筒子楼', 1, 3.6, 0xffbe65],
  ['高架街区', 1, 4.8, 0xd2ef7d], ['旋转舞台', 0, 3.8, 0xff69c4],
  ['逃生井', 0, 3.6, 0xff6642], ['环形阅览室', 0, 4.2, 0xffca74],
  ['换乘天桥', 2, 4.2, 0x67f9a9], ['冷藏夹层', 0, 3.6, 0xa5e4f7],
  ['树冠步道', 0, 4.8, 0xbfe978], ['冷通道', 0, 4, 0x45bdff],
  ['风蚀高地', 0, 4, 0xff641c], ['双生回廊', 0, 4.2, 0xd09aff],
];

const AXES = [[1, 0], [-1, 0], [0, 1], [0, -1]];

class FloorPlan {
  constructor(level) {
    this.level = level;
    const { W, H, cfg, rng, grid } = level;
    const id = cfg.id;
    [this.name, this.main, this.rise, this.tint] = DISTRICTS[id];
    this.ox = W >> 1;
    this.oz = H >> 1;
    this.sky = [11, 14, 20, 22].includes(id);
    this.floating = id === 11;
    this.high = new Set();
    this.floors = [new Set()];
    this.flights = [];
    this.columns = new Map();
    this.nodes = [];
    this.barriers = new Map();
    this.partitions = [];
    this.blockedEdges = new Map();
    this.noFixtures = new Set();
    this.reserved = new Set();
    this.features = [];
    const rect = (x, z, u, v, cb) => {
      for (let j = Math.min(z, v); j <= Math.max(z, v); j++)
        for (let i = Math.min(x, u); i <= Math.max(x, u); i++) cb(i, j, this.index(i, j));
    };
    const hall = (x, z, u, v) => rect(x, z, u, v, (i, j, k) => {
      grid[j + this.oz][i + this.ox] = 0;
      this.high.add(k);
    });
    const wall = (x, z, u = x, v = z) => rect(x, z, u, v, (i, j) => {
      grid[j + this.oz][i + this.ox] = 1;
    });
    const deck = (s, x, z, u = x, v = z) => {
      hall(x, z, u, v);
      while (this.floors.length <= s) this.floors.push(new Set());
      rect(x, z, u, v, (i, j, k) => this.floors[s].add(k));
    };
    const ring = (s, a, b) => {
      for (const d of [-1, 1]) {
        deck(s, -a, d*b, a, d*b);
        deck(s, d*a, -b, d*a, b);
      }
    };
    // 起点为下平台，连续 n 格踏步，末端为上平台。踏步格永远不盖本层或下一层楼板。
    const stairs = (s, x, z, dx, dz, n = 2) => {
      const ex = x + dx*(n+1), ez = z + dz*(n+1);
      hall(x, z, ex, ez);
      deck(s, x, z);
      deck(s+1, ex, ez);
      this.flights.push({ s, x: x+this.ox, z: z+this.oz, dx, dz, n });
    };
    const spawn = (x, z, s = 0, yaw = 0, pitch = 0.09) => {
      deck(s, x, z);
      this.entry = { i: this.index(x, z), s, yaw, pitch };
    };
    const feature = (kind, x, z) => {
      this.noFixtures.add(this.index(x, z));
      this.features.push({ kind, x, z });
    };
    const side = rng.pick([-1, 1]);
    if ([10, 11, 16, 22].includes(id)) grid.forEach(row => row.fill(1));
    switch (id) {
      case 0: // 先走低顶黄墙的折角，穿过窄口再进入挑空区。
        hall(-3, -4, 3, 2);
        hall(-2, 3, 2, 5);
        spawn(0, 5, 0, .31, 0);
        stairs(0, -1, 2, 0, -1);
        stairs(0, 3, 2, 0, -1);
        deck(1, -3, -1, 3, -1);
        deck(1, -3, -1, -3, -4);
        deck(1, 2, -1, 3, -4);
        stairs(1, 1, -1, 0, -1);
        deck(2, -3, -4, 3, -4);
        deck(2, -3, -4, -3, side + 1);
        wall(-2, 6, 1, 6);
        wall(-1, 5); wall(1, 4, 1, 5);
        wall(0, 3, 1, 3); wall(-2, 2, -2, 3);
        wall(-3, 4); wall(0, 0, 0, 1);
        wall(2, 0, 2, 1); wall(-2, -3, 0, -3);
        wall(-4, 2, -4, 4); wall(4, -3, 4, 0);
        for (const x of [-1,0]) for (let z=2; z<=5; z++) this.noFixtures.add(this.index(x,z));
        for (const [x,z] of [[-2,-2],[2,-2],[-2,1],[2,2]]) feature('column',x,z);
        break;
      case 1:
        hall(-5, -5, 5, 5); spawn(-2, 4, 0, 0.14);
        for (const d of [-1, 1]) {
          stairs(0, d*3, d*-2, 0, d, 3);
          deck(1, -4, d*2, 4, d*4);
          for (let z = -3; z <= 3; z += 2) feature('pillar', d, z);
        }
        deck(1, 0, -2, 0, 2);
        break;
      case 2:
        hall(-2, -7, 2, 6); spawn(0, 5);
        stairs(0, 0, 3, 0, -1); deck(1, -2, 0, 2, 0);
        deck(1, -2, -5, -2, 0); deck(1, 2, 0, 2, 4);
        stairs(1, -2, -5, 1, 0, 3); deck(2, 2, -5, 2, -1);
        for (const d of [-1, 1]) feature('duct', d, 0);
        break;
      case 3:
        hall(-6, -3, 6, 4); spawn(-4, 3, 0, -0.32);
        for (const d of [-1, 1]) {
          deck(1, d*3, -3, d*5, 0);
          stairs(0, d*3, 3, 0, -1); wall(d*5, 1, d*5, 3);
          feature('column', d*2, -2);
        }
        deck(1, -3, side > 0 ? 0 : -1, 3, side > 0 ? 0 : -1); deck(1, -3, -2, 3, -2);
        break;
      case 4:
        hall(-4, -4, 4, 4); spawn(0, 4);
        stairs(0, 0, 2, 0, -1); deck(1, -3, -3, 3, -1);
        for (const d of [-1, 1]) {
          deck(1, d*3, -1, d*4, 3); stairs(1, d*3, 2, 0, -1);
          feature('gold', d*2, 1);
        }
        deck(2, -4, -2, 4, -1); feature('chandelier', 0, 1);
        break;
      case 5:
        hall(-1, -6, 1, 5); spawn(0, 4, 1, 0, -0.16);
        deck(1, 0, 5, 0, 2); stairs(0, 0, -1, 0, 1);
        stairs(0, 0, -2, 0, -1); deck(1, -4, -5, 3, -5);
        this.split = true;
        break;
      case 6:
        hall(-6, -3, 6, 3); spawn(-5, 0, 0, -Math.PI/2);
        stairs(0, -4, -1, 1, 0); stairs(0, 4, 1, -1, 0);
        ring(1, 1, 2); deck(1, -1, -2, 4, -2); deck(1, 1, 2, -5, 2);
        feature('duct', 0, -3); feature('duct', 0, 3);
        break;
      case 7:
        hall(-4, -5, 4, 4); spawn(-2, 3, 2, -0.22, -0.35);
        deck(2, -3, 3, 2, 3); stairs(1, -2, 0, 0, 1);
        deck(1, -3, 0, 3, 0); stairs(0, 2, -3, 0, 1);
        stairs(0, -3, -4, 0, 1, 3);
        for (const d of [-1, 1]) { wall(d*4, -2, d*4, 2); feature('timber', d, -1); }
        break;
      case 8:
      case 21: {
        const rack = id === 8;
        hall(-5, -6, 5, 6); spawn(0, 5);
        for (const x of [-4, -2, 2, 4]) for (let z = -4; z <= 3; z++) {
          if (z !== 0 && (rack || z !== -3)) feature(rack ? 'rack' : 'server', x, z);
        }
        stairs(0, 0, 3, 0, -1); deck(1, -5, 0, 5, 0);
        for (const d of [-1, 1]) {
          deck(1, d*3, rack ? -1 : -5, d*3, rack ? 0 : 4);
          if (rack) stairs(1, d*3, -1, 0, -1);
        }
        deck(rack ? 2 : 1, -4, rack ? -4 : -3, 4, rack ? -4 : -3);
        if (!rack) deck(1, -3, 4, 3, 4);
        break;
      }
      case 9:
        hall(-5, -1, 5, 1); hall(-2, -5, 2, 5); spawn(0, 4);
        stairs(0, 0, 3, 0, -1); deck(1, -5, 0, 5, 0);
        deck(1, 0, 0, 0, -5); deck(1, -1, -5, 1, -4);
        stairs(0, -4, -3, 0, 1);
        break;
      case 10: // 身后是直道，前方连续转折，底层还有两条逃生支线
        hall(-5, -6, -3, 8); hall(-4, -2, 5, 1); hall(2, -7, 5, 3);
        spawn(-4, 4); stairs(0, -4, 2, 0, -1);
        deck(1, -4, -1, 3, -1); stairs(1, 3, -1, 0, -1);
        deck(2, 4, -4, -1, -4); deck(2, -1, -4, -1, -6);
        break;
      case 11:
        spawn(0, 5); deck(0, -1, 3, 1, 6); stairs(0, 0, 3, 0, -1);
        deck(1, -1, 0, 3, 0); stairs(1, 3, 0, 0, -1);
        deck(2, 3, -3, 0, -3); stairs(2, 0, -3, -1, 0);
        deck(3, -4, -4, -3, 0); deck(3, -3, 0, -1, 0);
        break;
      case 12:
        hall(-5, -5, 5, 5); spawn(0, 4, 0, 0, 0.15);
        for (const d of [-1, 1]) {
          stairs(0, d*2, 3, 0, -1); deck(1, d*2, 0, d*4, -4);
          for (let z = -3; z <= 3; z += 2) feature('arch', d, z);
        }
        deck(1, -2, -3, 2, -3);
        break;
      case 13:
      case 17: {
        const books = id === 17;
        hall(-4, -4, 4, 4); spawn(0, 4, 0, 0.29, 0.2);
        stairs(0, -1, 3, 0, -1); deck(1, -1, 0, -3, 0);
        ring(1, 3, 3); stairs(1, 2, 3, 0, -1);
        deck(2, 2, 0, 2, -3); ring(2, 3, 3);
        if (!books) {
          stairs(2, -2, -3, 0, 1); deck(3, -2, 0, -2, 2);
          deck(3, -2, 2, 3, 2); deck(3, 3, 2, 3, -3);
        } else {
          deck(2, -3, -2, 2, -2);
          for (const x of [-4, 4, 0]) for (let z = -3; z < 2; z++) feature('books', x, z);
        }
        break;
      }
      case 14:
        hall(-3, -6, 3, 5); spawn(-1, 4, 0, -0.2, 0.25);
        stairs(0, 0, 3, 0, -1, 3); deck(1, -5, -1, 4, -1);
        deck(1, 3, -1, 4, 3); stairs(1, -3, -1, 0, -1, 3);
        deck(2, -4, -5, 3, -5); deck(2, 3, -5, 3, 1);
        break;
      case 15:
        hall(-4, -4, 4, 4); spawn(0, 4);
        deck(1, -2, -3, 2, -1); stairs(0, -1, 2, 0, -1); stairs(0, 1, 2, 0, -1);
        for (const d of [-1, 1]) { deck(1, 2*d, -1, 4*d, -1); feature('balloons', d*3, 1); }
        feature('balloons', 0, 0);
        break;
      case 16:
        hall(-3, -3, 3, 3); spawn(-2, 2, 4, -0.18, -0.37);
        for (let s = 0; s < 4; s++) {
          const d = s % 2 ? -1 : 1;
          deck(s, -2, d*2, 2, d*2);
          stairs(s, 2*d, 2*d, 0, -d, 3);
        }
        deck(4, -2, 2, 2, 2);
        break;
      case 18:
        hall(-8, -4, 8, 4); spawn(-6, 2, 0, -1.29);
        for (const d of [-1, 1]) {
          stairs(0, -4*d, d*2, d, 0, 3);
          for (let i = -6; i <= 6; i += 3) feature('pillar', i, d*3);
        }
        deck(1, 0, -3, 0, 3); deck(1, -1, -3, 1, -3);
        feature('train', 2, 0); feature('train', 4, 0);
        break;
      case 19:
        hall(-3, -4, 3, 4); spawn(1, 3, 1, 0.26, -0.2);
        deck(1, -2, 3, 2, 3); stairs(0, 0, 0, 0, 1);
        stairs(0, 0, -1, 0, -1); deck(1, -3, -4, 3, -4);
        this.split = true;
        for (const d of [-1, 1]) for (let z = -3; z < 3; z++) feature('drawers', d*2, z);
        break;
      case 20:
        hall(-5, -5, 5, 5); spawn(0, 4, 0, 0.24, 0.22);
        stairs(0, -2, 3, 0, -1, 3); deck(1, -2, -1, -2, -3);
        deck(1, -2, -3, 3, -3); stairs(1, 3, -3, 0, 1, 3);
        deck(2, 3, 1, 3, 3); deck(2, -1, 3, 3, 3);
        for (const [x, z] of [[0, 0], [-4, -3], [4, -3], [-4, 2], [2, -1]]) feature('tree', x, z);
        break;
      case 22:
        hall(-3, -6, 3, 6); spawn(0, 5, 2, 0, -0.2);
        deck(2, -1, 5, 1, 4); stairs(1, 0, 1, 0, 1);
        deck(1, 0, 1, 2, 1); stairs(0, 2, -2, 0, 1);
        stairs(0, -2, 0, 0, -1); deck(1, -2, -3, -2, -6); deck(1, -2, -6, 2, -6);
        this.split = true;
        break;
      case 23:
        hall(-5, -4, 5, 4); spawn(0, 4);
        for (const d of [-1, 1]) {
          stairs(0, d*2, 2, 0, -1); deck(1, d*2, -1, d*4, -1);
          deck(1, d*4, -1, d*4, 3); stairs(1, d*4, -1, 0, -1);
          for (let z = -3; z <= 3; z += 2) feature('mirror', d, z);
        }
        deck(2, -4, -4, 4, -4); deck(1, -2, -1, 2, -1);
        break;
    }
    // 仅实际存在跨层结构的部分挑高。外圈保留低顶房间和走廊。
    if (id === 0) for (const k of this.high) {
      const x=k%W-this.ox, z=Math.floor(k/W)-this.oz;
      if (z>=2 && !this.floors.slice(1).some(f => f.has(k))) this.high.delete(k);
    }
    if (!this.floating) {
      grid[0].fill(1);grid[H-1].fill(1);
      for (const row of grid) row[0]=row[W-1]=1;
    }
    this._connect();
  }

  // 隔墙只切断有绕行路线的边。碰撞、可见性、地图和实体使用同一条边界。
  divideRooms() {
    const L=this.level, id=L.cfg.id;
    if (this.sky || id===16) return;
    const block = (n,m,train=false) => {
      const dx=m.x-n.x, dz=m.z-n.z;
      n.edges.splice(n.edges.indexOf(m),1);
      m.edges.splice(m.edges.indexOf(n),1);
      const x=(n.wx+m.wx)/2, z=(n.wz+m.wz)/2, y=n.y;
      const h=train ? 3 : Math.min(this.rise-.34,L._ceilTopAt(n.x,n.z)-y,L._ceilTopAt(m.x,m.z)-y);
      const wall={x,z,y,h,dx,dz,s:n.s,train};
      this.partitions.push(wall);
      for (const key of [n.i,m.i]) {
        if (!this.blockedEdges.has(key)) this.blockedEdges.set(key,[]);
        this.blockedEdges.get(key).push(wall);
      }
      if (!train) L.addBarrier(n,dx,dz,y-.1,y+h);
    };
    if (id===18) {
      for (let x=1;x<=5;x++) {
        const n=this.columns.get(this.index(x,0))[0];
        block(n,n.edges.find(m=>m.i===this.index(x,1)),true);
      }
    }
    const density=({0:.62,1:.14,2:.24,3:.57,4:.51,5:.52,6:.18,7:.27,8:.12,9:.53,10:.07,12:.12,13:.44,15:.27,17:.22,18:.08,19:.47,21:.19,23:.18})[id];
    // 相邻格围成小回路时，插入真墙。楼梯、出生点及预留的陈设位置保持畅通。
    for (const n of this.nodes) {
      if (n.flight || this.noFixtures.has(n.i) || n.d<3 || n.edges.length<3) continue;
      const axis=L.rng.int(0,1);
      for (const m of n.edges) {
        if (m.flight || this.noFixtures.has(m.i) || m.edges.length<3 || m.d<3 || L.rng.next()>density) continue;
        if (axis ? m.z!==n.z+1 : m.x!==n.x+1) continue;
        const sideRoute=n.edges.some(a => a!==m && !a.flight && a.edges.some(b => b!==n && m.edges.includes(b) && !b.flight));
        if (sideRoute) { block(n,m); break; }
      }
    }
    this.flood();
  }

  index(x, z) { return (z + this.oz)*this.level.W + x + this.ox; }

  _connect() {
    const L = this.level, { W, H, grid } = L;
    const flights = new Map();
    for (const f of this.flights) {
      f.y = f.s*this.rise;
      f.ax = (f.x+0.5+f.dx/2)*CELL;
      f.az = (f.z+0.5+f.dz/2)*CELL;
      for (let t = 0; t <= f.n+1; t++) {
        const i = (f.z+f.dz*t)*W + f.x+f.dx*t;
        this.noFixtures.add(i);
        if (!t || t > f.n) continue;
        flights.set(i + f.s*W*H, f);
        this.floors[f.s].delete(i);
        this.floors[f.s+1].delete(i);
      }
    }
    for (let z = 1; z < H-1; z++) for (let x = 1; x < W-1; x++) {
      const i = z*W+x;
      if (grid[z][x] || this.floating || flights.get(i)?.s === 0) continue;
      this.floors[0].add(i);
    }
    // 同一平面坐标可有多个可走面。相邻面只在公共边同高时相连。
    const add = (i, s, flight) => {
      const x = i%W, z = Math.floor(i/W);
      const n = { i, x, z, s, flight, edges: [], d: -1, wx: (x+.5)*CELL, wz: (z+.5)*CELL };
      n.y = this.height(n, n.wx, n.wz);
      this.nodes.push(n);
      if (!this.columns.has(i)) this.columns.set(i, []);
      this.columns.get(i).push(n);
    };
    this.floors.forEach((floor, s) => floor.forEach(i => add(i, s, null)));
    for (const [key, f] of flights) add(key % (W*H), f.s, f);
    for (const n of this.nodes) {
      for (const [dx, dz] of AXES) {
        const col = this.columns.get(n.i + dx + dz*W);
        if (!col) continue;
        const x = n.wx + dx*CELL/2, z = n.wz + dz*CELL/2;
        for (const m of col) {
          if ([n, m].some(a => a.flight && !(a.flight.dx*dx + a.flight.dz*dz))) continue;
          if (Math.abs(this.height(n, x, z) - this.height(m, x, z)) < 0.01) n.edges.push(m);
        }
      }
    }
    this.start = this.columns.get(this.entry.i).find(n => n.s === this.entry.s);
    this.flood();
    // 外围随机房间可能被楼梯侧壁截断，封掉断开的地面，任务只从可达图选取。
    for (const n of this.nodes) if (n.d < 0) {
      if (n.s || n.flight) throw new Error(`楼梯未接通 L${L.cfg.id} / ${n.x},${n.z}`);
      this.remove(n);
      if (!this.columns.get(n.i).length) grid[n.z][n.x] = 1;
    }
    this.nodes = this.nodes.filter(n => n.d >= 0);
    L.stories = this.floors.length;
    L.storyH = this.rise;
    L.layers = this.floors.slice(1).map((cells, k) => ({ cells, y: (k+1)*this.rise, holes: new Set() }));
    L._topH = (L.stories-1)*this.rise + Math.max(3.4, L.cfg.wallH);
    L.playerStart = [this.start.wx, this.start.wz];
    this.noFixtures.add(this.start.i);
    this.reserved.add(this.start);
    this.ground = this.nodes.filter(n => !n.flight && !n.s && !this.noFixtures.has(n.i) && n.d > 2);
    this.ground.sort((a,b) => b.d-a.d);
  }

  // BFS 检查切断通道的洞，也用于生成后按实际步行距离布置目标。
  flood(skip = null) {
    for (const n of this.nodes) n.d = -1;
    const q = [this.start];
    this.start.d = 0;
    for (let h = 0; h < q.length; h++) for (const m of q[h].edges) {
      if (m === skip || m.d !== -1) continue;
      m.d = q[h].d + 1;
      q.push(m);
    }
    return q.length;
  }

  remove(n) {
    this.floors[n.s].delete(n.i);
    this.columns.set(n.i, this.columns.get(n.i).filter(m => m !== n));
    for (const m of n.edges) m.edges = m.edges.filter(p => p !== n);
  }

  height(n, x, z) {
    const f = n.flight;
    if (!f) return n.s*this.rise;
    const along = (x-f.ax)*f.dx + (z-f.az)*f.dz;
    return f.y + this.rise * U.clamp(along/(CELL*f.n), 0, 1);
  }

  at(x, z, cap = Infinity) {
    const col = this.columns.get(Math.floor(z/CELL)*this.level.W + Math.floor(x/CELL));
    let best = null, y = HOLE_DEPTH;
    if (col) for (const n of col) {
      const h = this.height(n, x, z);
      // 第一跑是实心台阶。即使高于 cap 也要作为高墙参与碰撞。
      if ((h <= cap || (!n.s && !this.floating)) && h > y) { best = n; y = h; }
    }
    return best;
  }

  path(from, to) {
    if (!from || !to) return [];
    const prev = new Map([[from, null]]), q = [from];
    for (let h = 0; h < q.length; h++) {
      const n = q[h];
      if (n === to) {
        const path = [];
        for (let cur = n; cur; cur = prev.get(cur)) path.push(cur);
        return path.reverse();
      }
      for (const m of n.edges) if (!prev.has(m)) { prev.set(m, n); q.push(m); }
    }
    return [];
  }
}
