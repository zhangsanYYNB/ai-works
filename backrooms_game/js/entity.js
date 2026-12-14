/* 实体和玩家共用楼面图。寻路经过梯段两端，禁止隔层追击和穿楼板抓人。 */
'use strict';

class Entity {
  constructor(level,cfg) {
    this.level = level;
    this.cfg = cfg;
    this.pos = new THREE.Vector2(...level.entitySpawn);
    this.node = level.plan.at(this.pos.x,this.pos.y,.5);
    this.feetY = this.node.y;
    this.dir = 0;
    this.bob = 0;
    this.state = 'patrol';
    this.path = [];
    this.target = null;
    this._buildMesh();
  }

  _buildMesh() {
    const g = new THREE.Group();
    const crawler = this.cfg.look === 'crawler', ghost = this.cfg.look === 'wraith';
    const body = new THREE.MeshLambertMaterial({color:ghost ? 0x12121c : 0x0b0a08});
    const part = (geo,mat,x,y,z) => {
      const m = new THREE.Mesh(geo,mat); m.position.set(x,y,z); g.add(m); return m;
    };
    const torso = part(new THREE.CylinderGeometry(.22,ghost?.44:.31,1.36,9),body,0,1.06,0);
    torso.rotation.x = crawler ? 1.36 : .15;
    const y = crawler ? 1.05 : 1.96, z = crawler ? -.72 : -.15;
    part(new THREE.SphereGeometry(.235,12,10),body,0,y,z).scale.y=1.26;
    this._eyeBase=ghost ? 0xffd890 : 0xffffff;
    this.eyeMat = new THREE.MeshBasicMaterial({color:this._eyeBase});
    this.limbs=[];
    for (const d of [-1,1]) {
      part(new THREE.SphereGeometry(.035,8,6),this.eyeMat,d*.085,y+.045,z-.214);
      for (const k of (crawler ? [-1,0,1] : [-1,1])) {
        const arm=crawler || d===1;
        const limb=part(new THREE.CylinderGeometry(.09,.045,arm?1.55:.8,7),body,k*(arm?.33:.16),arm?.99:.43,crawler?.55*d:0);
        if (crawler) {limb.position.x=d*.42;limb.position.z=k*.52;}
        limb.rotation.z = crawler ? d*.43 : k*.12;
        this.limbs.push(limb);
      }
    }
    if (crawler) g.scale.y=.62;
    if (ghost) g.scale.y=1.14;
    this.mesh=g;
  }

  addTo(scene) { scene.add(this.mesh); }
  dispose(scene) { scene.remove(this.mesh); }

  distanceTo(p,feet=window.GAME?.player?.feetY ?? 0) {
    return Math.hypot(this.pos.x-p.x, this.pos.y-p.z, this.feetY-feet);
  }

  _setState(next) {
    if (next === this.state) return;
    if (next === 'chase' || this.state === 'chase') Sound.setChase(next === 'chase');
    this.state=next;
    this.target=null;
  }

  _navigate(target, dt) {
    const L=this.level, P=L.plan;
    if (!target) return;
    // 在到达下一个格中心前保持原航段，避免重算时切角卡在楼梯护栏上。
    if (this.target!==target) {
      const first=this.path[0] || this.node;
      this.path=P.path(first,target);
      this.target=target;
    }
    const speed = this.state==='chase' ? this.cfg.speedChase : this.cfg.speedPatrol*(this.state==='patrol'?1:1.35);
    const next=this.path[0];
    const exact=!next && this.lastKnown && this.state!=='patrol' && this.node===target;
    if (!next && !exact) return;
    const x=next?next.wx:this.lastKnown.x, z=next?next.wz:this.lastKnown.z;
    const dx=x-this.pos.x, dz=z-this.pos.y, dist=Math.hypot(dx,dz);
    if (dist < .07) {
      if (next) { this.node=next; this.path.shift(); }
      return;
    }
    const step=Math.min(dist,speed*dt);
    const nx=this.pos.x+dx/dist*step, nz=this.pos.y+dz/dist*step;
    const node=P.at(nx,nz,this.feetY+.4);
    if (node && !L.circleHitsWall(nx,nz,.28,this.feetY)) {
      this.pos.set(nx,nz);
      this.feetY=P.height(node,nx,nz);
    }
    this.dir=U.lerpAngle(this.dir,Math.atan2(-dx,-dz),dt*8);
    this.bob+=dt*speed*2.8;
  }

  update(dt, playerPos, running, flashlight, onCatch, crouched) {
    const L=this.level, P=L.plan, G=window.GAME;
    const feet=G.player.feetY, dist=this.distanceTo(playerPos,feet);
    const hidden=!!G.hiddenIn;
    let range=this.cfg.sightRange;
    if (L.cfg.dark && !flashlight) range*=.45;
    if (crouched) range*=.55;
    const sees=dist<range && !hidden && L.losClear(this.pos.x,this.pos.y,playerPos.x,playerPos.z,
      this.feetY+(this.cfg.look==='crawler'?.72:1.55),feet+(crouched?.8:1.4));
    const hears=running && !hidden && dist<this.cfg.hearingRange*(G.player.wading?1.5:1);
    const noise=G.lastNoise;
    if (sees || hears || this.cfg.alwaysChase && (!hidden || dist<2.5)) {
      this._setState('chase');
      this.lastKnown={x:playerPos.x,z:playerPos.z,y:feet};
      this.searchTimer=5;
    } else if (noise && noise.t>0 && !this.cfg.alwaysChase && this.distanceTo(noise,noise.y)<noise.range) {
      this._setState('investigate');
      this.lastKnown=noise;
      this.searchTimer=8;
      noise.t=0;
    } else if (this.state!=='patrol') {
      if (this.state==='chase') this._setState('search');
      this.searchTimer-=dt;
      if (this.searchTimer<=0) this._setState('patrol');
    }
    let target;
    if (this.state==='patrol') {
      target=this.target;
      if (!target || !this.path.length) {
        const nearby=P.nodes.filter(n => !n.flight && Math.abs(n.x-this.node.x)+Math.abs(n.z-this.node.z)<9 && n!==this.node);
        target=nearby[Math.floor(Math.random()*nearby.length)];
      }
    } else {
      const p=this.lastKnown;
      target=P.at(p.x,p.z,p.y+.45);
    }
    this._navigate(target,dt);
    this.mesh.position.set(this.pos.x,this.feetY+Math.abs(Math.sin(this.bob))*.055,this.pos.y);
    this.mesh.rotation.y=this.dir;
    this.limbs.forEach((limb,i) => { limb.rotation.x=Math.sin(this.bob+i*Math.PI)*.33; });
    this.eyeMat.color.setHex(this.state==='chase'?0xff2514:this.state==='search'?0xffac55:this._eyeBase);
    if (dist<this.cfg.catchRange && (!hidden || this.cfg.alwaysChase) &&
        L.losClear(this.pos.x,this.pos.y,playerPos.x,playerPos.z,this.feetY+.8,feet+.8)) onCatch();
  }
}
