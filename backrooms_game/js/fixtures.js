/* 交互装置、物品和环境道具 */
'use strict';

function mergeGeoms(geos) {
  const pos = [], nor = [], uv = [];
  for (const geo of geos) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    const p = g.attributes.position.array;
    const n = g.attributes.normal.array;
    const u = g.attributes.uv.array;
    for (let i = 0; i < p.length; i++) pos.push(p[i]);
    for (let i = 0; i < n.length; i++) nor.push(n[i]);
    for (let i = 0; i < u.length; i++) uv.push(u[i]);
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return out;
}

class LevelFixtures {
  _buildDevice(group, exCfg, cell) {
    const [wx, wz] = this.cellToWorld(cell.x, cell.y);
    const g = new THREE.Group();
    g.position.set(wx, cell.floor, wz);
    let yaw = 0;
    const frameMat = new THREE.MeshLambertMaterial({ color: 0x3a3428 });
    const metalMat = new THREE.MeshLambertMaterial({ color: 0x50565a });

    const wallDir = [[1, 0], [-1, 0], [0, 1], [0, -1]].find(([dx, dy]) => this.isSolidCell(cell.x + dx, cell.y + dy));

    if (exCfg.kind === 'door' || exCfg.kind === 'elevator' || exCfg.kind === 'lightdoor') {
      // 门框靠墙放置，面向房间
      if (wallDir) {
        yaw = Math.atan2(-wallDir[0], -wallDir[1]);
        g.position.x += wallDir[0]*1.74;
        g.position.z += wallDir[1]*1.74;
      } else {
        const approach = exCfg.node.edges.find(a => a.d < exCfg.node.d) || exCfg.node.edges[0];
        yaw = Math.atan2(approach.x-cell.x,approach.z-cell.y);
        g.position.x -= Math.sin(yaw)*1.42;
        g.position.z -= Math.cos(yaw)*1.42;
      }
      g.rotation.y = yaw;
      const jgeo = new THREE.BoxGeometry(0.28, 2.5, 0.28);
      const l1 = new THREE.Mesh(jgeo, exCfg.kind === 'elevator' ? metalMat : frameMat); l1.position.set(-0.95, 1.25, 0.1);
      const l2 = new THREE.Mesh(jgeo, exCfg.kind === 'elevator' ? metalMat : frameMat); l2.position.set(0.95, 1.25, 0.1);
      const top = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.3, 0.28), exCfg.kind === 'elevator' ? metalMat : frameMat); top.position.set(0, 2.6, 0.1);
      g.add(l1, l2, top);
      let panelMat;
      if (exCfg.kind === 'lightdoor') {
        panelMat = new THREE.MeshBasicMaterial({ color: 0xfffbe8 });
        const glow = new THREE.PointLight(0xfff6e0, 1.1, 16, 1.4);
        glow.position.set(wx, cell.floor+1.7, wz);
        group.add(glow);
      } else if (exCfg.kind === 'elevator') {
        const t = Tex.toTexture(Tex.door(true)); t.encoding = THREE.sRGBEncoding;
        panelMat = new THREE.MeshLambertMaterial({ map: t });
        // 电梯状态灯
        const st = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8),
          new THREE.MeshBasicMaterial({ color: exCfg.needsPower ? 0xff3020 : 0x33ff55 }));
        st.position.set(0, 2.75, 0.12);
        g.add(st);
        this._elevLamp = st.material;
      } else {
        const t = Tex.toTexture(Tex.door(false)); t.encoding = THREE.sRGBEncoding;
        panelMat = new THREE.MeshLambertMaterial({ map: t });
      }
      panelMat.side = THREE.DoubleSide;
      const strip = new THREE.Mesh(new THREE.BoxGeometry(1.6,.055,.31), new THREE.MeshBasicMaterial({color:exCfg.lock || exCfg.needsPower || exCfg.controls ? 0xff8844 : 0x69ffbe}));
      strip.position.set(0,2.58,.11); g.add(strip);
      exCfg.strip = strip.material;
      const panel = new THREE.Mesh(new THREE.PlaneGeometry(1.65, 2.45), panelMat);
      panel.position.set(0, 1.25, 0.1);
      g.add(panel);
      if (exCfg.lock) {
        // 门禁读卡器
        const reader = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.24, 0.06),
          new THREE.MeshBasicMaterial({ color: 0xff3020 }));
        reader.position.set(1.12, 1.35, 0.14);
        g.add(reader);
        this._readerLamp = reader.material;
      }
    } else if (exCfg.kind === 'pipe') {
      if (wallDir) yaw = Math.atan2(-wallDir[0], -wallDir[1]);
      g.rotation.y = yaw;
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 1.1, 14, 1, true),
        new THREE.MeshLambertMaterial({ color: 0x23282a, side: THREE.DoubleSide }));
      pipe.rotation.x = Math.PI / 2;
      pipe.position.set(0, 0.62, 0.35);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.53, 0.05, 8, 16), metalMat);
      rim.position.set(0, 0.62, 0.88);
      const dark = new THREE.Mesh(new THREE.CircleGeometry(0.48, 14),
        new THREE.MeshBasicMaterial({ color: 0x000000 }));
      dark.position.set(0, 0.62, 0.86);
      g.add(pipe, rim, dark);
    } else if (exCfg.kind === 'glitch') {
      // 现实裂缝：悬浮的闪烁半透明裂片，可直接走入
      const gm = new THREE.MeshBasicMaterial({ color: 0x1a1420, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false });
      const shard = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 2.6), gm);
      shard.position.y = 1.35;
      shard.rotation.y = this.rng.next() * Math.PI;
      g.add(shard);
      const shard2 = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.9), gm.clone());
      shard2.position.y = 1.3;
      shard2.rotation.y = shard.rotation.y + 0.9;
      g.add(shard2);
      this.glitchMats.push(gm, shard2.material);
      const gl = new THREE.PointLight(0x8866ff, 0.5, 8, 2);
      gl.position.set(wx, cell.floor+1.6, wz);
      gm.color.setHex(0xa271ff);shard2.material.color.setHex(0x7c49ff);
      group.add(gl);
    } else if (exCfg.kind === 'hole') {
      // 地板破洞：标记 floorMap 并加碎边装饰
      const cx = cell.x, cy = cell.y;
      this.floorMap[cy * this.W + cx] = HOLE_DEPTH;
      this.holeCells.push({ cx, cy, to: exCfg.to });
      // 碎裂边缘（几块斜板）
      const debrisMat = new THREE.MeshLambertMaterial({ color: 0x4a4438 });
      for (let i = 0; i < 5; i++) {
        const a = this.rng.next() * Math.PI * 2;
        const d = new THREE.Mesh(new THREE.BoxGeometry(this.rng.range(0.3, 0.7), 0.06, this.rng.range(0.3, 0.7)), debrisMat);
        d.position.set(wx + Math.cos(a) * (CELL * 0.42), 0.02, wz + Math.sin(a) * (CELL * 0.42));
        d.rotation.set(this.rng.range(-0.3, 0.3), this.rng.next() * 3, this.rng.range(-0.3, 0.3));
        group.add(d);
      }
      group.add(g);
      return { kind: 'hole', to: exCfg.to, x: wx, z: wz, cx, cy, used: false, label: '🕳️ 破洞' };
    }
    group.add(g);
    return {
      kind: exCfg.kind, to: exCfg.to, x: g.position.x, z: g.position.z,
      needsPower: !!exCfg.needsPower, lock: exCfg.lock || null,
      ending: !!exCfg.ending, used: false,
      label: { door: '🚪 门', elevator: '🛗 电梯', pipe: '🕳️ 管道', glitch: '⚡ 现实裂缝', lightdoor: '✨ 光之门' }[exCfg.kind],
    };
  }

  /* ---------------- 道具网格 ---------------- */
  _makeItemMesh(type) {
    const g = new THREE.Group();
    if (type === 'keycard') {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.02, 0.17),
        new THREE.MeshLambertMaterial({ color: 0xe8dfbe, emissive: 0x554a1e }));
      m.position.y = 0.03; g.add(m);
    } else if (type === 'fuse') {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.2, 10),
        new THREE.MeshLambertMaterial({ color: 0xb03a2a, emissive: 0x300a05 }));
      m.rotation.z = Math.PI / 2; m.position.y = 0.07;
      g.add(m);
      const capMat = new THREE.MeshLambertMaterial({ color: 0x888888 });
      const c1 = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.03, 10), capMat);
      c1.rotation.z = Math.PI / 2; c1.position.set(-0.1, 0.07, 0);
      const c2 = c1.clone(); c2.position.x = 0.1;
      g.add(c1, c2);
    } else if (type === 'adrenaline') {
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.16, 8),
        new THREE.MeshLambertMaterial({ color: 0xd8d2c0, emissive: 0x3a1010 }));
      body.rotation.z = Math.PI / 2; body.position.y = 0.05;
      const needle = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.09, 6),
        new THREE.MeshLambertMaterial({ color: 0xbbbbbb }));
      needle.rotation.z = Math.PI / 2; needle.position.set(0.12, 0.05, 0);
      const label = new THREE.Mesh(new THREE.CylinderGeometry(0.047, 0.047, 0.06, 8),
        new THREE.MeshLambertMaterial({ color: 0xb03a2a, emissive: 0x400a05 }));
      label.rotation.z = Math.PI / 2; label.position.y = 0.05;
      g.add(body, needle, label);
    } else if (type === 'almond') {
      // 杏仁水：小玻璃瓶
      const bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.2, 10),
        new THREE.MeshLambertMaterial({ color: 0xd8e4dc, transparent: true, opacity: 0.75, emissive: 0x1a2820 }));
      bottle.position.y = 0.1;
      const water2 = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.048, 0.14, 10),
        new THREE.MeshLambertMaterial({ color: 0xcfe0d8, emissive: 0x223828 }));
      water2.position.y = 0.085;
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.03, 8),
        new THREE.MeshLambertMaterial({ color: 0x8a2a2a }));
      cap.position.y = 0.215;
      g.add(bottle, water2, cap);
    } else if (type === 'note') {
      const t = Tex.toTexture(Tex.paperNote());
      t.encoding = THREE.sRGBEncoding;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.42),
        new THREE.MeshLambertMaterial({ map: t, side: THREE.DoubleSide, emissive: 0x33301f }));
      m.rotation.x = -Math.PI / 2;
      m.rotation.z = Math.random() * Math.PI * 2;
      m.position.y = 0.015; g.add(m);
    } else if (type === 'bottle') {
      // 可投掷玻璃瓶：微微发光便于发现
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.24, 8),
        new THREE.MeshLambertMaterial({ color: 0x9fd8b0, transparent: true, opacity: 0.85, emissive: 0x1e3a26 }));
      b.rotation.z = Math.PI / 2.3; b.position.y = 0.07;
      g.add(b);
    } else if (type === 'locker') {
      // 藏身柜：高身铁柜，带门缝
      const bodyM = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.1, 0.7),
        new THREE.MeshLambertMaterial({ color: 0x5a6a72 }));
      bodyM.position.y = 1.05;
      const doorLine = new THREE.Mesh(new THREE.BoxGeometry(0.03, 1.9, 0.02),
        new THREE.MeshLambertMaterial({ color: 0x2a343a }));
      doorLine.position.set(0, 1.05, 0.36);
      const vent = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.16, 0.02),
        new THREE.MeshLambertMaterial({ color: 0x39454c }));
      vent.position.set(-0.18, 1.75, 0.36);
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.16, 0.04),
        new THREE.MeshLambertMaterial({ color: 0xc8c8c8, emissive: 0x333333 }));
      handle.position.set(0.32, 1.05, 0.37);
      g.add(bodyM, doorLine, vent, handle);
    }
    return g;
  }

  makeFixture(it) {
    if (it.type === 'powerbox') return this._makePowerBox();
    if (!['valve','relay','tape','code'].includes(it.type)) return this._makeItemMesh(it.type);
    const g = new THREE.Group();
    const shell = new THREE.MeshLambertMaterial({ color:0x42514d });
    const lit = new THREE.MeshBasicMaterial({ color:0xffba43 });
    const add = (geo, mat, x,y,z) => {
      const m = new THREE.Mesh(geo,mat); m.position.set(x,y,z); g.add(m); return m;
    };
    if (it.type === 'tape' || it.type === 'code') {
      add(new THREE.BoxGeometry(.58,.37,.12),shell,0,.5,0);
      if (it.type === 'tape') {
        for (const x of [-.13,.13]) add(new THREE.TorusGeometry(.075,.023,6,16),lit,x,.52,.07);
      } else for (let i=0;i<4;i++) add(new THREE.BoxGeometry(.055,.18,.04),lit,-.15+i*.1,.51,.07);
      it.spin = true;
    } else {
      add(new THREE.BoxGeometry(.45,1.3,.48),shell,0,.65,0);
      add(new THREE.BoxGeometry(.49,.08,.5),lit,0,1.25,0);
      it.lamp = lit;
      if (it.type === 'valve') {
        add(new THREE.TorusGeometry(.34,.055,8,20),lit,0,.94,.36);
        for(let i=0;i<3;i++) add(new THREE.BoxGeometry(.66,.045,.05),lit,0,.94,.36).rotation.z=i*Math.PI/3;
      } else add(new THREE.BoxGeometry(.18,.36,.1),lit,0,.85,.25);
    }
    return g;
  }

  _makePowerBox() {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.3, 0.5),
      new THREE.MeshLambertMaterial({ color: 0x5a6360 }));
    body.position.y = 0.65;
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.8),
      new THREE.MeshLambertMaterial({ color: 0x2c332f }));
    face.position.set(0, 0.75, 0.26);
    const lampR = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xff3020 }));
    lampR.position.set(0.18, 1.15, 0.27);
    const lampG = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0x113311 }));
    lampG.position.set(-0.18, 1.15, 0.27);
    this._pbLamps = { r: lampR.material, g: lampG.material };
    g.add(body, face, lampR, lampG);
    return g;
  }

  _placeProps(group, empties) {
    const cfg = this.cfg;
    const rng = this.rng;
    const lists = { rust: [], wood: [], metal: [], dirt: [], green: [] };
    const mats = {};
    const mkMat = (key, texCanvas) => {
      const t = Tex.toTexture(texCanvas);
      t.encoding = THREE.sRGBEncoding;
      mats[key] = new THREE.MeshLambertMaterial({ map: t });
    };
    mkMat('rust', Tex.rust()); mkMat('wood', Tex.wood()); mkMat('metal', Tex.metal()); mkMat('dirt', Tex.dirtWall());

    const addBox = (list, w, h, d, x, y, z, ry) => {
      const geo = new THREE.BoxGeometry(w, h, d);
      if (ry) geo.rotateY(ry);
      geo.translate(x, y, z);
      list.push(geo);
    };
    const addCyl = (list, r, h, x, y, z) => {
      const geo = new THREE.CylinderGeometry(r, r, h, 10);
      geo.translate(x, y, z);
      list.push(geo);
    };

    const totalCount = Object.values(cfg.props).reduce((a, b) => a + b, 0);
    const spots = this._pickSpotsAwayFromImportant(empties, totalCount, 4);
    let i = 0;
    for (const [type, count] of Object.entries(cfg.props)) {
      for (let k = 0; k < count; k++) {
        if (i >= spots.length) break;
        const cell = spots[i++];
        const [cx, cz] = this.cellToWorld(cell.x, cell.y);
        const gy = this.floorMap[cell.y * this.W + cell.x] || 0;
        const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => this.isSolidCell(cell.x + dx, cell.y + dy));
        let px = cx + 1.62, pz = cz - 1.62;
        if (dirs.length) {
          const [dx, dy] = rng.pick(dirs);
          px = cx + (dx || rng.pick([-1,1]))*1.62;
          pz = cz + (dy || rng.pick([-1,1]))*1.62;
        }
        if (type === 'barrel') {
          addCyl(lists.rust, 0.42, 0.95, px, gy + 0.475, pz);
          addCyl(lists.metal, 0.44, 0.06, px, gy + 0.72, pz);
          this.obstacles.push({ x: px, z: pz, r: 0.55 });
        } else if (type === 'crate') {
          addBox(lists.wood, 0.85, 0.85, 0.85, px, gy + 0.425, pz, rng.range(0, Math.PI));
          if (rng.next() < 0.4) addBox(lists.wood, 0.65, 0.65, 0.65, px + rng.range(-0.3, 0.3), gy + 1.17, pz + rng.range(-0.3, 0.3), rng.range(0, Math.PI));
          this.obstacles.push({ x: px, z: pz, r: 0.62 });
        } else if (type === 'desk') {
          const ry = rng.pick([0, Math.PI / 2]);
          addBox(lists.wood, ry ? 0.7 : 1.5, 0.06, ry ? 1.5 : 0.7, px, gy + 0.75, pz, 0);
          addBox(lists.metal, ry ? 0.62 : 0.05, 0.72, ry ? 0.05 : 0.62, px + (ry ? 0 : 0.7), gy + 0.36, pz + (ry ? 0.7 : 0), 0);
          addBox(lists.metal, ry ? 0.62 : 0.05, 0.72, ry ? 0.05 : 0.62, px - (ry ? 0 : 0.7), gy + 0.36, pz - (ry ? 0.7 : 0), 0);
          this.obstacles.push({ x: px, z: pz, r: 0.8 });
        } else if (type === 'cabinet') {
          addBox(lists.metal, 0.55, 1.35, 0.6, px, gy + 0.675, pz, rng.range(-0.15, 0.15));
          this.obstacles.push({ x: px, z: pz, r: 0.5 });
        } else if (type === 'chair') {
          const ry = rng.range(0, Math.PI * 2);
          addBox(lists.wood, 0.46, 0.07, 0.46, px, gy + 0.12, pz, ry);
          const bx = px - Math.cos(ry) * 0.2, bz = pz - Math.sin(ry) * 0.2;
          addBox(lists.wood, 0.46, 0.5, 0.06, bx, gy + 0.3, bz, ry);
          this.obstacles.push({ x: px, z: pz, r: 0.45 });
        } else if (type === 'shelf') {
          // 高货架：双柱+三层板
          const ry = rng.pick([0, Math.PI / 2]);
          const w = ry ? 0.7 : 2.4, d = ry ? 2.4 : 0.7;
          addBox(lists.metal, w, 0.07, d, px, gy + 0.6, pz, 0);
          addBox(lists.metal, w, 0.07, d, px, gy + 1.5, pz, 0);
          addBox(lists.metal, w, 0.07, d, px, gy + 2.4, pz, 0);
          addBox(lists.metal, 0.09, 2.6, 0.09, px + (ry ? 0 : w / 2 - 0.05), gy + 1.3, pz + (ry ? d / 2 - 0.05 : 0), 0);
          addBox(lists.metal, 0.09, 2.6, 0.09, px - (ry ? 0 : w / 2 - 0.05), gy + 1.3, pz - (ry ? 0 : d / 2 - 0.05), 0);
          addBox(lists.wood, w * 0.5, 0.4, d * 0.6, px + rng.range(-0.4, 0.4), gy + 0.85, pz, rng.range(0, 1));
          this.obstacles.push({ x: px, z: pz, r: ry ? 1.0 : 1.1 });
        } else if (type === 'locker') {
          addBox(lists.metal, 0.6, 1.9, 0.55, px, gy + 0.95, pz, rng.range(-0.2, 0.2));
          this.obstacles.push({ x: px, z: pz, r: 0.5 });
        } else if (type === 'bed') {
          const ry = rng.pick([0, Math.PI / 2]);
          addBox(lists.wood, ry ? 1.0 : 2.0, 0.3, ry ? 2.0 : 1.0, px, gy + 0.25, pz, 0);
          addBox(lists.metal, ry ? 0.95 : 1.9, 0.14, ry ? 1.9 : 0.95, px, gy + 0.47, pz, 0);
          this.obstacles.push({ x: px, z: pz, r: ry ? 0.85 : 1.15 });
        } else if (type === 'plant') {
          // 枯萎盆栽
          addCyl(lists.rust, 0.18, 0.3, px, gy + 0.15, pz);
          addCyl(lists.wood, 0.03, 0.5, px, gy + 0.5, pz);
          addBox(lists.green, 0.04, 0.3, 0.22, px + 0.08, gy + 0.68, pz, rng.range(0, 3));
          addBox(lists.green, 0.22, 0.04, 0.22, px - 0.05, gy + 0.74, pz, rng.range(0, 3));
          this.obstacles.push({ x: px, z: pz, r: 0.3 });
        } else if (type === 'pipeCol') {
          // 立管
          addCyl(lists.rust, 0.16, cfg.wallH, px, gy + cfg.wallH / 2, pz);
          addCyl(lists.metal, 0.2, 0.1, px, gy + 2.2, pz);
          this.obstacles.push({ x: px, z: pz, r: 0.3 });
        } else if (type === 'pallet') {
          addBox(lists.wood, 1.1, 0.12, 1.1, px, gy + 0.06, pz, rng.range(0, Math.PI));
          if (rng.next() < 0.5) { addBox(lists.wood, 1.0, 0.12, 1.0, px, gy + 0.18, pz, rng.range(0, Math.PI));
            this.obstacles.push({ x: px, z: pz, r: 0.7 });
          } else {
            this.obstacles.push({ x: px, z: pz, r: 0.65 });
          }
        }
      }
    }

    mats.green = new THREE.MeshLambertMaterial({color:0x4a5a38});
    for (const key of Object.keys(lists)) {
      if (!lists[key] || !lists[key].length) continue;
      const mesh = new THREE.Mesh(mergeGeoms(lists[key]), mats[key]);
      group.add(mesh);
    }
  }

  /** 避开出生点/装置/物品/实体刷新点的道具选位 */
  _pickSpotsAwayFromImportant(empties, count, minDistCells) {
    const imp = [{ x: this.playerStart[0], z: this.playerStart[1] }]
      .concat(this.exits.map(e => ({ x: e.x, z: e.z })))
      .concat(this.items.map(it => ({ x: it.x, z: it.z })));
    if (this.entitySpawn) imp.push({ x: this.entitySpawn[0], z: this.entitySpawn[1] });
    const spots = [];
    let guard = 0;
    while (spots.length < count && guard++ < 800) {
      const c = empties[this.rng.int(3, empties.length - 1)];
      if (this.floorMap[c.y * this.W + c.x] > 0.4) continue;
      const [wx, wz] = this.cellToWorld(c.x, c.y);
      if (!imp.every(p => U.dist2(wx, wz, p.x, p.z) > 2.4 * 2.4)) continue;
      if (!spots.every(s => Math.abs(s.x - c.x) + Math.abs(s.y - c.y) >= minDistCells)) continue;
      spots.push(c);
    }
    return spots;
  }

  /* ---------------- 状态推进 ---------------- */
  setPower(on) {
    this.powerOn = on;
    const cfg = this.cfg;
    if (on) {
      this.hemi.intensity = Math.max(this.hemi.intensity, 0.65);
      this.pointLights.forEach(pl => { pl.intensity = 0.6; });
      if (this.sceneRef && this.sceneRef.fog) {
        this.sceneRef.fog.density = cfg.fogDensity * 0.55;
        this.sceneRef.background.setHex(cfg.fogColor).multiplyScalar(2.2);
      }
      if (this._pbLamps) { this._pbLamps.r.color.setHex(0x331111); this._pbLamps.g.color.setHex(0x33ff55); }
      if (this._elevLamp) this._elevLamp.color.setHex(0x33ff55);
    }
  }

  unlockDoor(dev) {
    if (dev && this._readerLamp) this._readerLamp.color.setHex(0x33ff55);
  }

  update(dt) {
    this.time += dt;
    if (this.alarmLights) {
      const pulse = 0.35 + 0.65 * Math.max(0, Math.sin(this.time * Math.PI / 0.8));
      for (const al of this.alarmLights) al.intensity = pulse * 1.3;
    }
    // 灯光闪烁
    const ph = this.time * 13 + this._lampPhase;
    const heavy = this.cfg.flickerHeavy ? 0.72 : -0.86;
    for (const m of this.flickerMats) {
      const f = Math.sin(ph * 3.1) * Math.sin(ph * 7.7) * Math.sin(ph * 1.3);
      const on = f > heavy;
      const base = this.cfg.dark && !this.powerOn ? 0 : 1;
      const v = on ? base : base * 0.15;
      m.color.setRGB(v, v * 0.93, v * 0.72);
    }
    // 现实裂缝闪烁
    for (let i = 0; i < this.glitchMats.length; i++) {
      const m = this.glitchMats[i];
      m.opacity = 0.22 + 0.2 * Math.abs(Math.sin(this.time * (2.1 + i * 1.7) + i * 2));
    }
    // 阀门打开后水位实际下降，恢复正常移动速度。
    if (this.waterMesh) {
      const drained = this.controls.length > 0 && this.controls.every(c => c.active);
      this.waterMesh.position.y = U.lerp(this.waterMesh.position.y,drained ? .025 : .31,dt*1.5);
      this.waterMesh.material.opacity = (drained ? .2 : .52) + .055*Math.sin(this.time*1.7);
    }
    for (const it of this.items) if (it.spin && !it.taken) it.mesh.rotation.y += dt*1.6;
    // 尘埃漂浮
    if (this.dust) {
      const p = this.dust.geometry.attributes.position;
      const topY = this._topH || this.cfg.wallH;
      for (let i = 0; i < p.count; i++) {
        if (this.cfg.windStorm) {
          p.setX(i,(p.getX(i)+dt*12)%(this.W*CELL));
          p.setY(i,(p.getY(i)+topY-dt*2.2)%topY);
          continue;
        }
        let y = p.getY(i) + dt * 0.06;
        if (y > topY) y = 0.2;
        p.setY(i, y);
      }
      p.needsUpdate = true;
    }
  }
}

