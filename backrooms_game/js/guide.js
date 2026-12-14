/* 选择出口、拆分前置任务和分层引路。只在换格或换目标时寻路。 */
'use strict';

class RouteGuide {
  constructor(game) {
    this.game=game;
    this.L=game.level;
    this.index=this.L.plan.main;
    this.path=[];
    this.refresh();
  }

  cycle() {
    this.index=(this.index+1)%(this.L.exits.length+2);
    this.refresh();
  }

  refresh() {
    const L=this.L, G=this.game;
    const find=type => L.items.find(it => it.type===type && !it.taken);
    const e=L.exits[this.index];
    this.exit=e;
    let target=e, label='自由探索', name='关闭引路';
    if (e) {
      name=e.ending ? '现实世界' : LEVEL_CFGS[e.to].short;
      label={door:'推门',glitch:'走入裂缝',hole:'跃入破洞',elevator:'乘电梯',pipe:'钻入管道',lightdoor:'走进白光'}[e.kind];
      if (e.needsPower && !L.powerOn) {
        target=find(G.hasFuse?'powerbox':'fuse');
        label=G.hasFuse?'在配电箱安装保险丝':'找回保险丝';
      } else if (e.lock==='keycard' && !G.hasKeycard) {
        target=find('keycard'); label='寻找门禁卡';
      } else if (e.lock==='code') {
        if (!G.hasCode) {target=find('code');label='找密码记录仪';}
        else label=`输入密码 ${GAME_STATE.levelCode}`;
      } else if (e.controls && L.controls.some(c=>!c.active)) {
        const pending=L.controls.filter(c=>!c.active);
        target=pending[0];
        label=(target.type==='valve'?'关闭阀门':'接通中继器')+` ${L.controls.length-pending.length}/${L.controls.length}`;
      }
    } else if (this.index===L.exits.length) {
      name='隐藏录音';target=find('tape');label=target?'回收磁带':'本次录音已回收';
    }
    this.name=name;
    this.label=label;
    this.target=target;
    const p=G.player, P=L.plan, here=P.at(p.pos.x,p.pos.z,p.feetY+.45);
    if (here!==this.from || target!==this.lastTarget) {
      this.lastTarget=target;this.from=here;
      this.path=[];
      if (!here || !target) return;
      if (target.kind==='hole') {
        for (const m of target.node.edges) {
          const path=P.path(here,m);
          if (path.length && (!this.path.length || path.length+1<this.path.length)) this.path=path.concat(target.node);
        }
      } else this.path=P.path(here,target.node);
    }
  }

  summary() {
    const p=this.game.player, t=this.target, L=this.L;
    let hint='';
    if (t) {
      const delta=t.node.s-L.storyAt(p.feetY);
      const direction=delta>0?' ↑ ':delta<0?' ↓ ':' · ';
      const range=this.path.length>1 ? Math.hypot(p.pos.x-this.path[1].wx,p.pos.z-this.path[1].wz)+(this.path.length-2)*CELL : Math.hypot(p.pos.x-t.x,p.pos.z-t.z);
      hint=`<span class="route-range">${direction}${t.node.s+1}F · ${Math.ceil(range)} m</span>`;
    }
    return `${this.label}${hint}`;
  }
}
