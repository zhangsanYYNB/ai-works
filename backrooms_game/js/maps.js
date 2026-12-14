/* ============ 层级：地图生成 / 场景构建 / 碰撞 / 高度 / 传送装置 ============ */
'use strict';

const CELL = 4;          // 每格尺寸（米）
const EYE_H = 1.62;      // 视线高度
const HOLE_DEPTH = -60;  // 破洞格的虚拟地面（表示无底）

/* ---------- 层级配置（12 层，探索式互联） ---------- */
const LEVEL_CFGS = [
  {
    id: 0, name: 'LEVEL 0 · 黄色迷宫', short: '黄色迷宫',
    size: 23, wallH: 2.8,
    fogColor: 0x14100a, fogDensity: 0.055,
    ambient: { sky: 0x8a7d55, ground: 0x3a3018, intensity: 0.85 },
    textures: { wall: 'wallpaper', floor: 'carpet', ceil: 'ceiling' },
    lampsEvery: 2, pointLights: 5, rooms: 5,
    props: {}, shadowEvent: true, entity: null,
    hint: '寻找离开此层的通路：地板破洞、现实裂缝、或陌生的门',
    introText: '你从现实中脱落了。无尽的黄色房间……传闻墙纸最薄的地方，可以直接"掉"进别的层级。',
    exits: [
      { kind: 'hole', to: 1 },
      { kind: 'glitch', to: 2 },
      { kind: 'door', to: 4 },
      { kind: 'door', to: 16 },
    ],
  },
  {
    id: 1, name: 'LEVEL 1 · 潮湿车库', short: '潮湿车库',
    size: 25, wallH: 3.0,
    fogColor: 0x05060a, fogDensity: 0.075,
    ambient: { sky: 0x232c38, ground: 0x0a0c10, intensity: 0.22 },
    textures: { wall: 'concreteWall', floor: 'wetFloor', ceil: 'garageCeil' },
    lampsEvery: 3, pointLights: 4, dark: true, rooms: 6, pillars: true,
    platformH: 1.6, stories: 2, storyH: 3.2,
    props: { barrel: 8, crate: 6, pipeCol: 4, pallet: 4 },
    entity: { name: '潜行者', look: 'stalker', speedPatrol: 1.7, speedChase: 3.6, sightRange: 14, hearingRange: 9, catchRange: 1.15, deathText: '潮湿的黑暗里，它一直贴着柱子在等你。' },
    hint: '黑暗中找到保险丝，恢复供电后电梯才会运行',
    introText: '停电的车库。积水倒映着你看不见的东西。这里通向多个更深的层级。',
    exits: [
      { kind: 'elevator', to: 3, needsPower: true },
      { kind: 'pipe', to: 5 },
      { kind: 'door', to: 0 },
    ],
  },
  {
    id: 2, name: 'LEVEL 2 · 管道长廊', short: '管道长廊',
    size: 27, wallH: 2.7,
    fogColor: 0x0a0d0a, fogDensity: 0.08,
    ambient: { sky: 0x3e4a40, ground: 0x10140f, intensity: 0.3 },
    textures: { wall: 'pipeWall', floor: 'wetFloor', ceil: 'garageCeil' },
    lampsEvery: 4, pointLights: 4, rooms: 4, braid: 0.06,
    props: { pipeCol: 10, barrel: 4, crate: 3 },
    entity: { name: '爬行者', look: 'crawler', speedPatrol: 2.0, speedChase: 4.1, sightRange: 11, hearingRange: 13, catchRange: 1.15, deathText: '它在管道里爬行的声音，你到死都没分清和蒸汽声的区别。' },
    hint: '狭窄的管道迷宫——注意听蒸汽声之外的动静',
    introText: '铆钉钢板与纵横管道构成的狭长走廊。据说地板的破洞直通水淹隧道。',
    exits: [
      { kind: 'hole', to: 6 },
      { kind: 'door', to: 8 },
      { kind: 'glitch', to: 0 },
    ],
  },
  {
    id: 3, name: 'LEVEL 3 · 废弃办公室', short: '废弃办公室',
    size: 27, wallH: 2.9,
    fogColor: 0x0b0a08, fogDensity: 0.06,
    ambient: { sky: 0x6a6552, ground: 0x24211a, intensity: 0.4 },
    textures: { wall: 'officeWall', floor: 'officeFloor', ceil: 'garageCeil' },
    lampsEvery: 3, pointLights: 4, rooms: 6, pillars: true,
    stories: 2, storyH: 3.2,
    props: { desk: 7, cabinet: 6, chair: 8, locker: 3 },
    entity: { name: '猎手', look: 'wraith', speedPatrol: 2.1, speedChase: 4.3, sightRange: 17, hearingRange: 12, catchRange: 1.15, deathText: '它比你想的更快。奔跑的声音就是它的晚餐铃。' },
    hint: '办公区的某个隔间里藏着通往病房的钥匙卡……不，那是另一层的事',
    introText: '废弃的办公区。键盘声在无人处响起时，不要寻找声源。',
    exits: [
      { kind: 'door', to: 9 },
      { kind: 'pipe', to: 7 },
      { kind: 'elevator', to: 1 },
      { kind: 'door', to: 13 },
    ],
  },
  {
    id: 4, name: 'LEVEL 4 · 恐怖酒店', short: '恐怖酒店',
    size: 25, wallH: 3.2,
    fogColor: 0x120808, fogDensity: 0.07,
    ambient: { sky: 0x7a4a38, ground: 0x2a1410, intensity: 0.42 },
    textures: { wall: 'hotelWall', floor: 'redCarpet', ceil: 'woodCeil' },
    lampsEvery: 3, pointLights: 4, rooms: 6,
    platformH: 1.8,
    props: { bed: 6, chair: 6, cabinet: 4, plant: 4 },
    items: ['keycard'],
    entity: { name: '巡游者', look: 'stalker', speedPatrol: 2.3, speedChase: 3.9, sightRange: 13, hearingRange: 10, catchRange: 1.15, deathText: '酒店的服务员永远热情。它只是想请你永远留下。' },
    hint: '找到门禁卡才能打开通往深红警报的门',
    introText: '无穷无尽的红地毯走廊，每一扇门后都是同一间房。前台没有服务员——但有别的什么东西在巡游。',
    exits: [
      { kind: 'door', to: 10, lock: 'keycard' },
      { kind: 'glitch', to: 5 },
      { kind: 'pipe', to: 2 },
    ],
  },
  {
    id: 5, name: 'LEVEL 5 · 无光之境', short: '无光之境',
    size: 23, wallH: 3.0,
    fogColor: 0x000000, fogDensity: 0.16,
    ambient: { sky: 0x000000, ground: 0x000000, intensity: 0.02 },
    textures: { wall: 'concreteWall', floor: 'wetFloor', ceil: 'garageCeil' },
    lampsEvery: 99, pointLights: 0, dark: true, rooms: 5,
    props: { crate: 3 },
    flashlightNote: true,
    entity: { name: '听风者', look: 'crawler', speedPatrol: 1.8, speedChase: 4.4, sightRange: 3, hearingRange: 17, catchRange: 1.2, deathText: '这里没有光，也没有眼睛。只有耳朵——你的脚步就是它的路标。' },
    hint: '绝对黑暗。它看不见你，但听得见你跑动的每一步',
    introText: '这里的灯从未亮过。关掉手电筒屏住呼吸，你几乎能感到它从身边走过。',
    exits: [
      { kind: 'door', to: 4 },
      { kind: 'hole', to: 6 },
      { kind: 'glitch', to: 9 },
    ],
  },
  {
    id: 6, name: 'LEVEL 6 · 水淹隧道', short: '水淹隧道',
    size: 25, wallH: 2.8,
    fogColor: 0x04080c, fogDensity: 0.085,
    ambient: { sky: 0x1e3038, ground: 0x06090c, intensity: 0.26 },
    textures: { wall: 'concreteWall', floor: 'wetFloor', ceil: 'garageCeil' },
    lampsEvery: 4, pointLights: 4, rooms: 5, water: true, drip: true,
    props: { barrel: 6, pipeCol: 8, pallet: 3 },
    entity: null, shadowEvent: true,
    hint: '齐踝深的黑水。安静得只剩滴水声……通常是这样',
    introText: '冰冷的黑水没过脚踝。远处偶尔传来落水声——希望那只是水滴。',
    exits: [
      { kind: 'pipe', to: 2 },
      { kind: 'door', to: 7 },
      { kind: 'glitch', to: 3 },
      { kind: 'door', to: 12 },
    ],
  },
  {
    id: 7, name: 'LEVEL 7 · 荒芜矿洞', short: '荒芜矿洞',
    size: 26, wallH: 3.4,
    fogColor: 0x0c0906, fogDensity: 0.075,
    ambient: { sky: 0x4a3c28, ground: 0x140f08, intensity: 0.3 },
    textures: { wall: 'dirtWall', floor: 'rockFloor', ceil: 'dirtWall' },
    lampsEvery: 5, pointLights: 4, rooms: 6, braid: 0.2,
    props: { crate: 5, barrel: 3, pallet: 4, pipeCol: 6 }, shadowEvent: true,
    hint: '支撑木在头顶呻吟。矿工们挖穿了什么，就再也没回去',
    introText: '木质支架撑起摇摇欲坠的坑道。墙上刻着歪歪扭扭的正字计数——不知道在数什么。',
    exits: [
      { kind: 'hole', to: 6 },
      { kind: 'door', to: 8 },
      { kind: 'pipe', to: 1 },
      { kind: 'glitch', to: 14 },
    ],
  },
  {
    id: 8, name: 'LEVEL 8 · 无尽仓库', short: '无尽仓库',
    size: 27, wallH: 4.2,
    fogColor: 0x0b0b0d, fogDensity: 0.055,
    ambient: { sky: 0x555a60, ground: 0x181a1d, intensity: 0.34 },
    textures: { wall: 'concreteWall', floor: 'wetFloor', ceil: 'garageCeil' },
    lampsEvery: 4, pointLights: 5, rooms: 3, pillars: true, platformH: 2.0,
    stories: 2, storyH: 4.4,
    props: { shelf: 14, crate: 6, barrel: 4, locker: 3 },
    entity: { name: '守仓人', look: 'wraith', speedPatrol: 2.2, speedChase: 4.2, sightRange: 15, hearingRange: 11, catchRange: 1.15, deathText: '货架间的通道会重新排列。而它记得每一条你走过的路。' },
    hint: '高耸的货架构成峡谷。高处平台有货物堆成的天梯',
    introText: '十几米高的货架一眼望不到头。有人说登上顶层平台能看到仓库的边缘——也有人说看到的东西不该看。',
    exits: [
      { kind: 'glitch', to: 2 },
      { kind: 'door', to: 9 },
      { kind: 'elevator', to: 11, note: '货梯：直达最深处的白色空间' },
    ],
  },
  {
    id: 9, name: 'LEVEL 9 · 白色病房', short: '白色病房',
    size: 24, wallH: 2.9,
    fogColor: 0x101210, fogDensity: 0.065,
    ambient: { sky: 0x9aa89a, ground: 0x2c332c, intensity: 0.5 },
    textures: { wall: 'tileWall', floor: 'tileFloor', ceil: 'ceiling' },
    lampsEvery: 3, pointLights: 4, rooms: 6,
    props: { bed: 6, desk: 4, locker: 5, chair: 4, plant: 3 },
    flickerHeavy: true,
    entity: { name: '无脸护士', look: 'stalker', speedPatrol: 2.0, speedChase: 4.0, sightRange: 12, hearingRange: 12, catchRange: 1.15, deathText: '"别担心，这只是常规检查。"——它没有脸，但你知道它在笑。' },
    hint: '消毒水的气味。闪烁的灯管下，病床好像比刚才多了一张',
    introText: '白色的走廊无限延伸。探视时间早就结束了，但查房还在继续。',
    exits: [
      { kind: 'door', to: 3 },
      { kind: 'glitch', to: 5 },
      { kind: 'elevator', to: 8 },
    ],
  },
  {
    id: 10, name: 'LEVEL 10 · 深红警报', short: '深红警报',
    size: 21, wallH: 2.8,
    fogColor: 0x1c0606, fogDensity: 0.075,
    ambient: { sky: 0x661e1a, ground: 0x260908, intensity: 0.4 },
    textures: { wall: 'concreteWall', floor: 'wetFloor', ceil: 'garageCeil' },
    lampsEvery: 4, pointLights: 3, alarm: true, braid: 0.35, rooms: 3,
    props: { barrel: 6, crate: 6, chair: 3 },
    adrenaline: 5, siren: true,
    entity: { name: '暴走者', look: 'wraith', speedPatrol: 3.0, speedChase: 4.6, sightRange: 999, hearingRange: 999, catchRange: 1.15, alwaysChase: true, nearStart: true, deathText: '它不知疲倦。下一次，用上肾上腺素，别跑直线。' },
    hint: '<b>跑！</b>不要停下。白门就在某处',
    introText: '避难通道的警报响了。整层都醒了——它正在你身后。<b>别停下。</b>',
    exits: [
      { kind: 'lightdoor', to: 11, glowName: '白光之门' },
      { kind: 'pipe', to: 4 },
      { kind: 'hole', to: 1 },
    ],
  },
  {
    id: 11, name: 'LEVEL ∞ · 白色虚空', short: '白色虚空',
    size: 19, wallH: 3.6,
    fogColor: 0xe8e8e2, fogDensity: 0.03,
    ambient: { sky: 0xffffff, ground: 0xccccc4, intensity: 0.95 },
    textures: { wall: 'whiteVoidA', floor: 'whiteVoidB', ceil: 'whiteVoidC' },
    lampsEvery: 99, pointLights: 2, rooms: 4,
    props: {},
    noDust: true,
    entity: null,
    hint: '一切都很亮、很静。中央的光之门是唯一的出口',
    introText: '没有墙纸，没有嗡嗡声，没有实体。只有纯白的寂静——以及一扇发光的门。',
    exits: [
      { kind: 'lightdoor', to: -1, ending: true, glowName: '逃出后室' },
      { kind: 'glitch', to: 0 },
    ],
  },
  {
    id: 12, name: 'LEVEL 37 · 泳池房间', short: '泳池房间',
    size: 25, wallH: 3.4,
    fogColor: 0xd8e8e6, fogDensity: 0.045,
    ambient: { sky: 0xeafaf6, ground: 0x9fc8c0, intensity: 0.85 },
    textures: { wall: 'tileWall', floor: 'tileFloor', ceil: 'tileWall' },
    lampsEvery: 4, pointLights: 5, rooms: 7, braid: 0.3,
    props: { plant: 3, chair: 2 },
    water: true, poolrooms: true,
    entity: null,
    hint: '鸽笼般安静的泳池。水声不像是回声，倒像有什么在模仿水声',
    introText: '无尽的白瓷砖与浅水池。阳光不知道从哪里来，但处处都是波光。这里是少数没有“它们”的地方。',
    exits: [
      { kind: 'door', to: 6 },
      { kind: 'door', to: 14 },
      { kind: 'glitch', to: 9 },
    ],
  },
  {
    id: 13, name: 'LEVEL 13 · 垂直公寓', short: '垂直公寓',
    size: 23, wallH: 2.9, stories: 3, storyH: 3.2,
    fogColor: 0x12100c, fogDensity: 0.06,
    ambient: { sky: 0x8a7a5a, ground: 0x2a241a, intensity: 0.38 },
    textures: { wall: 'hotelWall', floor: 'redCarpet', ceil: 'woodCeil' },
    lampsEvery: 3, pointLights: 5, rooms: 5, braid: 0.14,
    props: { bed: 4, locker: 3, desk: 3, plant: 2 },
    adrenaline: 1,
    entity: { name: '房东', look: 'stalker', speedPatrol: 2.0, speedChase: 4.2, sightRange: 15, hearingRange: 14, catchRange: 1.15, deathText: '房租到期了。它收走了你的一切，包括尖叫的权限。' },
    hint: '天梯通向楼上。每一层都一模一样——除了它也在爬楼',
    introText: '永远在装修中的公寓楼。天梯摇摇晃晃地通向黑暗的楼上。<b>它在楼层间巡逻。</b>',
    exits: [
      { kind: 'door', to: 3 },
      { kind: 'elevator', to: 8 },
      { kind: 'pipe', to: 5 },
    ],
  },
  {
    id: 14, name: 'LEVEL 11 · 灰色城区', short: '灰色城区',
    size: 27, wallH: 4.4,
    fogColor: 0x8d9296, fogDensity: 0.05,
    ambient: { sky: 0xb8bfc4, ground: 0x4a4f52, intensity: 0.55 },
    textures: { wall: 'concreteWall', floor: 'concreteWall', ceil: 'garageCeil' },
    lampsEvery: 5, pointLights: 4, rooms: 4, braid: 0.28, pillars: true,
    props: { barrel: 8, crate: 7, pallet: 5, shelf: 4 },
    platformH: 2.0,
    entity: { name: '守夜人', look: 'wraith', speedPatrol: 2.2, speedChase: 4.35, sightRange: 18, hearingRange: 11, catchRange: 1.15, deathText: '守夜人从不说晚安。他只负责让你永远留在夜里。' },
    hint: '开阔得反常。雾墙之外什么都没有——别试图验证这件事',
    introText: '灰色混凝土构成的巨大街区状空间。这里太开阔了，开阔到让人想找个柜子躲起来。',
    exits: [
      { kind: 'door', to: 12 },
      { kind: 'glitch', to: 15 },
      { kind: 'hole', to: 7 },
    ],
  },
  {
    id: 15, name: 'LEVEL Fun · 派对间 =)', short: '派对间',
    size: 21, wallH: 3.0,
    fogColor: 0x2a1620, fogDensity: 0.06,
    ambient: { sky: 0xff9ad5, ground: 0x5a2440, intensity: 0.45 },
    textures: { wall: 'wallpaper', floor: 'carpet', ceil: 'ceiling' },
    lampsEvery: 3, pointLights: 4, rooms: 5, braid: 0.22,
    props: { crate: 4, barrel: 3 },
    partyLights: true, adrenaline: 2,
    entity: { name: '派对宾客', look: 'stalker', speedPatrol: 2.4, speedChase: 4.25, sightRange: 16, hearingRange: 15, catchRange: 1.15, nearStart: true, deathText: '=) =) =) =) =)\n派对永不散场。现在你也是其中之一了。' },
    hint: '彩灯、气球、蛋糕味。宾客们很想让你加入——<b>永久地</b>',
    introText: '=) 欢迎来到派对间！彩灯转啊转，音乐停不了。宾客们已经等你很久很久啦 =)',
    exits: [
      { kind: 'door', to: 14 },
      { kind: 'hole', to: 10 },
      { kind: 'glitch', to: 2 },
    ],
  },

  /* ================= v2.2 新增层级 16-23 ================= */
  {
    id: 16, name: 'LEVEL 16 · 消防楼梯间', short: '楼梯间',
    size: 19, wallH: 3.4,
    fogColor: 0x1a0d0d, fogDensity: 0.075,
    ambient: { sky: 0xff6a4a, ground: 0x331111, intensity: 0.5 },
    textures: { wall: 'concreteWall', floor: 'wetFloor', ceil: 'garageCeil' },
    lampsEvery: 6, pointLights: 3, rooms: 4, braid: 0.3,
    props: { barrel: 5, crate: 3 },
    goal: '沿楼梯间向下，找到通往图书馆的门',
    hint: '红色应急灯永远亮着。这里听不到任何脚步声——<b>这不正常</b>',
    introText: '无尽向下的消防楼梯。应急灯把一切染成铁锈色。安静得能听见自己的心跳。',
    exits: [
      { kind: 'door', to: 17 },
      { kind: 'pipe', to: 0 },
      { kind: 'hole', to: 18 },
    ],
  },
  {
    id: 17, name: 'LEVEL 17 · 无尽图书馆', short: '图书馆',
    size: 27, wallH: 3.6,
    fogColor: 0x171310, fogDensity: 0.05,
    ambient: { sky: 0xd8c9a0, ground: 0x403422, intensity: 0.42 },
    textures: { wall: 'officeWall', floor: 'officeFloor', ceil: 'ceiling' },
    lampsEvery: 5, pointLights: 4, rooms: 8, braid: 0.12,
    layout: 'rooms', stories: 2, storyH: 3.8,
    props: { shelf: 14, crate: 2 },
    landmark: 'booktower', bottle: 3,
    entity: { name: '书虫', look: 'crawler', speedPatrol: 1.7, speedChase: 3.6, sightRange: 12, hearingRange: 17, catchRange: 1.05, deathText: '书虫把你钉进了书脊之间。\n从此这座图书馆多了一本会呼吸的书。' },
    goal: '在书架迷宫中找到检修门',
    hint: '亿万本书，没有一本是重复的。<b>翻动声来自你身后</b>',
    introText: '纸页的霉味。书架高得看不见顶。据说走完所有过道的人，都成了藏书的一部分。',
    exits: [
      { kind: 'door', to: 18 },
      { kind: 'door', to: 4 },
    ],
  },
  {
    id: 18, name: 'LEVEL 18 · 废弃地铁站', short: '地铁站',
    size: 25, wallH: 3.8,
    fogColor: 0x0d1210, fogDensity: 0.085,
    ambient: { sky: 0x7ab890, ground: 0x14261c, intensity: 0.38 },
    textures: { wall: 'tileWall', floor: 'tileFloor', ceil: 'pipeWall' },
    lampsEvery: 7, pointLights: 4, rooms: 5, braid: 0.24,
    layout: 'grid', water: true, drip: true,
    landmark: 'train', bottle: 3,
    props: { barrel: 4, crate: 3, shelf: 2 },
    entity: { name: '地铁鼠群', look: 'crawler', speedPatrol: 2.6, speedChase: 4.4, sightRange: 11, hearingRange: 20, catchRange: 1.0, deathText: '潮水般的老鼠漫过你的脚踝、膝盖、胸口……\n站台的末班车永远不会来了。' },
    goal: '找到站台尽头的检修通道',
    hint: '轨道里有水滴声。<b>那不是水</b>——扔个瓶子听听它往哪跑',
    introText: '积水倒映着频闪的灯管。列车时刻表停在三十年前。隧道深处有细密的爪音。',
    exits: [
      { kind: 'hole', to: 19 },
      { kind: 'glitch', to: 7 },
      { kind: 'door', to: 2 },
    ],
  },
  {
    id: 19, name: 'LEVEL -1 · 停尸间', short: '停尸间',
    size: 19, wallH: 3.0,
    dark: true, fogColor: 0x000000, fogDensity: 0.16,
    ambient: { sky: 0x223333, ground: 0x001111, intensity: 0.16 },
    textures: { wall: 'tileWall', floor: 'tileFloor', ceil: 'tileWall' },
    lampsEvery: 9, pointLights: 2, rooms: 6, braid: 0.15,
    layout: 'rooms',
    landmark: 'morgue', bottle: 2,
    entity: { name: '抽屉里的东西', look: 'wraith', speedPatrol: 2.0, speedChase: 4.6, sightRange: 8, hearingRange: 22, catchRange: 1.0, deathText: '抽屉缓缓合上。\n标签栏写看你的名字——字迹是你自己的。' },
    goal: '别出声。找到通风管道爬出去',
    hint: '手电筒是唯一的 光源。<b>有些抽屉是虚掩的</b>——不要靠近看',
    introText: '冷气、福尔马林、金属。墙上密密麻麻全是抽屉。你数到第一百个时，有一个自己开了。',
    exits: [
      { kind: 'pipe', to: 20 },
      { kind: 'door', to: 5 },
    ],
  },
  {
    id: 20, name: 'LEVEL 20 · 温室花园', short: '温室',
    size: 23, wallH: 4.2,
    fogColor: 0x14210f, fogDensity: 0.04,
    ambient: { sky: 0xaaffcc, ground: 0x1e3a1e, intensity: 0.62 },
    textures: { wall: 'wallpaper', floor: 'carpet', ceil: 'ceiling' },
    lampsEvery: 6, pointLights: 3, rooms: 6, braid: 0.28,
    landmark: 'garden', bottle: 3,
    props: { crate: 2, barrel: 2 },
    safe: true,
    goal: '给配电箱供电，启动温室电梯',
    hint: '花香、鸟鸣（假的）、阳光（假的）。<b>这里是后室里唯一的绿洲</b>，好好休息',
    introText: '玻璃穹顶漏下斑驳的光。植物疯长，藤蔓缠住了长椅。难得的、可以呼吸的地方。',
    exits: [
      { kind: 'elevator', needsPower: true, to: 21, label: '🛗 乘温室货梯下降' },
      { kind: 'door', to: 3 },
    ],
  },
  {
    id: 21, name: 'LEVEL 21 · 数据中心', short: '数据中心',
    size: 25, wallH: 3.6,
    fogColor: 0x010814, fogDensity: 0.07,
    ambient: { sky: 0x4488ff, ground: 0x0a1430, intensity: 0.35 },
    textures: { wall: 'metal', floor: 'wetFloor', ceil: 'metal' },
    lampsEvery: 5, pointLights: 4, rooms: 4, braid: 0.2,
    pillars: true, layout: 'halls', electricHum: true,
    stories: 2, storyH: 3.8,
    landmark: 'server', bottle: 3,
    entity: { name: '信号幽灵', look: 'wraith', speedPatrol: 2.3, speedChase: 4.5, sightRange: 14, hearingRange: 16, catchRange: 1.1, deathText: '最后一行日志：\n[ERROR] 访客 #4741 已归档。' },
    goal: '拿到管理员卡，通过安全门',
    hint: '机柜蓝光闪烁如星海。<b>电流嗡鸣突然停止时，屏住呼吸</b>',
    introText: '服务器机柜延伸至视野尽头，蓝色 LED 如星海明灭。这里的温度常年十八度。',
    exits: [
      { kind: 'door', lock: 'keycard', to: 22 },
      { kind: 'hole', to: 8 },
    ],
  },
  {
    id: 22, name: 'LEVEL 22 · 白色风暴', short: '白色风暴',
    size: 23, wallH: 3.2,
    fogColor: 0xdddddd, fogDensity: 0.14,
    ambient: { sky: 0xffffff, ground: 0xbbbbbb, intensity: 0.95 },
    textures: { wall: 'whiteVoid', floor: 'whiteVoid', ceil: 'whiteVoid' },
    lampsEvery: 8, pointLights: 1, rooms: 3, braid: 0.4,
    windStorm: true, safe: true,
    goal: '在白茫茫的风暴中找到裂缝',
    hint: '能见度三米。<b>跟着风声走</b>，裂缝处风声会变调',
    introText: '白。除了白还是白。狂风卷着灰烬般的碎屑。你怀疑这个世界只剩你一个人了。',
    exits: [
      { kind: 'glitch', to: 23 },
      { kind: 'door', to: 11 },
    ],
  },
  {
    id: 23, name: 'LEVEL 23 · 镜像大厅', short: '镜像大厅',
    size: 23, wallH: 4.0,
    fogColor: 0x101418, fogDensity: 0.06,
    ambient: { sky: 0xbfd4e0, ground: 0x1a222a, intensity: 0.5 },
    textures: { wall: 'hotelWall', floor: 'redCarpet', ceil: 'ceiling' },
    lampsEvery: 4, pointLights: 4, rooms: 4, braid: 0.18,
    layout: 'halls', water: true,
    landmark: 'mirror', bottle: 2,
    props: { table: 4, chair: 3 },
    entity: { name: '镜中人', look: 'stalker', speedPatrol: 2.2, speedChase: 4.35, sightRange: 18, hearingRange: 13, catchRange: 1.1, nearStart: false, deathText: '镜子里的你笑了。\n然后它从里面走了出来。' },
    goal: '穿过大厅，找到回到派对间的门',
    hint: '浅浅的积水像镜面一样。<b>倒影比你多了一个人时，别回头验证</b>',
    introText: '对称到诡异的大厅。每一根柱子、每一盏灯都在积水中有个完美的倒影。几乎完美。',
    exits: [
      { kind: 'door', to: 15 },
      { kind: 'glitch', to: 0 },
    ],
  },
];

/* v2.2 各层级地形布局分配（打破同质迷宫） */
const LEVEL_LAYOUTS = {
  0: 'maze',      // 黄色迷宫：低顶小间 + 立体楼梯厅
  1: 'maze',      // 车库：传统迷宫+高台
  2: 'organic',   // 管道长廊：洞穴式
  3: 'rooms',     // 办公室：密集房间群
  4: 'rooms',     // 酒店：客房群
  5: 'maze',
  6: 'organic',   // 水淹隧道
  7: 'organic',   // 矿洞
  8: 'halls',     // 仓库大厅
  9: 'rooms',     // 病房
  10: 'maze',
  11: 'halls',    // 白色虚空
  12: 'grid',     // 泳池：格状泳池区
  13: 'rooms',    // 垂直公寓
  14: 'grid',     // 城区街区
  15: 'halls',    // 派对大厅
};

/* 挖洞/楼梯等高度数据 */
// floorMap 值：>=0 为该格地面高度；-999 表示破洞（坠落）

/* ---------- 迷宫生成（多布局） ---------- */

/** 房间群布局：BSP 式密集小房间+门洞（酒店/公寓/图书馆感） */
function genRoomsLayout(rng, W, H, opts) {
  const g = [];
  for (let y = 0; y < H; y++) g.push(new Array(W).fill(1));
  const rooms = [];
  const split = (x0, y0, x1, y1, depth) => {
    const w = x1 - x0, h = y1 - y0;
    if (depth >= 4 || (w < 9 && h < 9) || rng.next() < 0.12) {
      // 叶节点：开房间，留 1 格外墙
      const rw = Math.max(3, w - rng.int(1, 2)), rh = Math.max(3, h - rng.int(1, 2));
      const rx = x0 + rng.int(1, Math.max(1, w - rw - 1));
      const ry = y0 + rng.int(1, Math.max(1, h - rh - 1));
      for (let y = ry; y < ry + rh && y < H - 1; y++)
        for (let x = rx; x < rx + rw && x < W - 1; x++) g[y][x] = 0;
      rooms.push({ x: rx, y: ry, w: rw, h: rh });
      return { cx: rx + (rw >> 1), cy: ry + (rh >> 1) };
    }
    let a, b;
    if (w > h) {
      const mx = x0 + (w >> 1);
      a = split(x0, y0, mx, y1, depth + 1);
      b = split(mx, y0, x1, y1, depth + 1);
      // 门洞连接两半
      const dy = Math.min(Math.max(a.cy, y0 + 2), y1 - 2);
      for (let x = mx - 1; x <= mx + 1; x++) if (x > 0 && x < W - 1) g[dy][x] = 0;
    } else {
      const my = y0 + (h >> 1);
      a = split(x0, y0, x1, my, depth + 1);
      b = split(x0, my, x1, y1, depth + 1);
      const dx = Math.min(Math.max(a.cx, x0 + 2), x1 - 2);
      for (let y = my - 1; y <= my + 1; y++) if (y > 0 && y < H - 1) g[y][dx] = 0;
    }
    return { cx: (a.cx + b.cx) >> 1, cy: (a.cy + b.cy) >> 1 };
  };
  split(1, 1, W - 2, H - 2, 0);
  // 保证连通：相邻房间链式打通
  for (let i = 1; i < rooms.length; i++) {
    const a = rooms[i - 1], b = rooms[i];
    let x = a.x + (a.w >> 1), y = a.y + (a.h >> 1);
    const tx = b.x + (b.w >> 1), ty = b.y + (b.h >> 1);
    while (x !== tx) { x += Math.sign(tx - x); g[y][x] = 0; }
    while (y !== ty) { y += Math.sign(ty - y); g[y][x] = 0; }
  }
  g[1][1] = 0; g[1][2] = 0; g[2][1] = 0;
  return { grid: g, rooms };
}

/** 大厅布局：中央巨型开阔空间+环形走廊+放射支路（仓库/中庭感） */
function genHallsLayout(rng, W, H, opts) {
  const g = [];
  for (let y = 0; y < H; y++) g.push(new Array(W).fill(1));
  const cx0 = W >> 1, cy0 = H >> 1;
  const hw = (W * 0.28) | 0, hh = (H * 0.28) | 0;
  // 中央大厅
  for (let y = cy0 - hh; y <= cy0 + hh; y++) for (let x = cx0 - hw; x <= cx0 + hw; x++)
    if (x > 0 && y > 0 && x < W - 1 && y < H - 1) g[y][x] = 0;
  // 环形走廊
  const ringR = Math.min(W, H) * 0.38 | 0;
  const steps = 48;
  const pts = [];
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const px = (cx0 + Math.cos(a) * ringR) | 0, py = (cy0 + Math.sin(a) * ringR) | 0;
    if (px > 0 && py > 0 && px < W - 1 && py < H - 1) { g[py][px] = 0; pts.push([px, py]); }
  }
  // 放射支路 + 环与大厅连接
  for (const [px, py] of pts) {
    if (rng.next() < 0.14) {
      let x = px, y = py;
      while (x !== cx0) { x += Math.sign(cx0 - x); g[y][x] = 0; }
      while (y !== cy0) { y += Math.sign(cy0 - y); g[y][x] = 0; }
    }
  }
  let x = cx0, y = cy0 + hh;
  while (y !== cy0 + ringR && y < H - 1) { y++; g[y][x] = 0; }
  // 大厅内柱阵
  if (opts.pillars) {
    for (let y = cy0 - hh + 2; y < cy0 + hh - 1; y += 3)
      for (let x = cx0 - hw + 2; x < cx0 + hw - 1; x += 3)
        if (rng.next() < 0.55) g[y][x] = 1;
  }
  // 外围小房间
  const rooms = [{ x: cx0 - hw, y: cy0 - hh, w: hw * 2, h: hh * 2 }];
  for (let i = 0; i < (opts.rooms || 4); i++) {
    const rw = rng.int(3, 5), rh = rng.int(3, 5);
    const rx = rng.int(1, W - rw - 2), ry = rng.int(1, H - rh - 2);
    for (let yy = ry; yy < ry + rh; yy++) for (let xx = rx; xx < rx + rw; xx++) g[yy][xx] = 0;
    rooms.push({ x: rx, y: ry, w: rw, h: rh });
    // 接入环廊
    let bx = rx + (rw >> 1), by = ry + (rh >> 1);
    while (bx !== cx0) { bx += Math.sign(cx0 - bx); g[by][bx] = 0; }
    while (by !== cy0) { by += Math.sign(cy0 - by); g[by][bx] = 0; }
  }
  g[1][1] = 0; g[1][2] = 0; g[2][1] = 0;
  return { grid: g, rooms };
}

/** 街区网格布局：横竖街道切出街区，部分街区有内院（城区/地铁站感） */
function genGridLayout(rng, W, H, opts) {
  const g = [];
  for (let y = 0; y < H; y++) g.push(new Array(W).fill(1));
  const blockW = 6, blockH = 6;
  for (let by = 0; by < H; by += blockH)
    for (let bx = 0; bx < W; bx += blockW)
      for (let y = by; y < Math.min(by + blockH, H); y++)
        for (let x = bx; x < Math.min(bx + blockW, W); x++) {
          const edgeX = (x === bx || x === Math.min(bx + blockW, W) - 1);
          const edgeY = (y === by || y === Math.min(by + blockH, H) - 1);
          g[y][x] = (edgeX || edgeY) ? 0 : (rng.next() < 0.82 ? 1 : 0);
        }
  // 随机拆几段街墙形成路口
  for (let i = 0; i < W * H / 30; i++) {
    const x = rng.int(2, W - 3), y = rng.int(2, H - 3);
    g[y][x] = 0;
  }
  const rooms = [{ x: 1, y: 1, w: blockW, h: blockH }];
  g[1][1] = 0; g[1][2] = 0; g[2][1] = 0;
  return { grid: g, rooms };
}

/** 洞穴有机布局：多随机游走者雕出不规则腔室（矿洞/隧道感） */
function genOrganicLayout(rng, W, H, opts) {
  const g = [];
  for (let y = 0; y < H; y++) g.push(new Array(W).fill(1));
  const walkers = 5 + (opts.rooms || 4);
  for (let wi = 0; wi < walkers; wi++) {
    let x = rng.int(2, W - 3), y = rng.int(2, H - 3);
    const len = rng.int(40, 90);
    for (let s = 0; s < len; s++) {
      const r = rng.int(0, 2);
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        const nx = x + dx, ny = y + dy;
        if (nx > 0 && ny > 0 && nx < W - 1 && ny < H - 1) g[ny][nx] = 0;
      }
      if (rng.next() < 0.65) x += rng.pick([-1, 0, 1]);
      if (rng.next() < 0.65) y += rng.pick([-1, 0, 1]);
      x = U.clamp(x, 2, W - 3); y = U.clamp(y, 2, H - 3);
    }
  }
  // 连通性保障：从出生点 BFS，把孤立区打通到主区
  let field = bfsField(g, 1, 1);
  for (let pass = 0; pass < 6; pass++) {
    let fixed = true;
    outer:
    for (let y = 2; y < H - 1; y++) for (let x = 2; x < W - 1; x++) {
      if (g[y][x] === 0 && field[y][x] === -1) {
        fixed = false;
        let tx = x, ty = y;
        while (field[ty][tx] === -1 && tx > 1) { tx--; g[ty][tx] = 0; }
        while (field[ty][tx] === -1 && ty > 1) { ty--; g[ty][tx] = 0; }
        break outer;
      }
    }
    if (fixed) break;
    field = bfsField(g, 1, 1);
  }
  const rooms = [{ x: 1, y: 1, w: 5, h: 5 }];
  g[1][1] = 0; g[1][2] = 0; g[2][1] = 0;
  return { grid: g, rooms };
}

/** 连通性保障：从出生点 BFS，把所有孤立开放区打通到主区 */
function ensureConnected(g, W, H) {
  let field = bfsField(g, 1, 1);
  let guard = 0;
  while (guard++ < 50) {
    let tx = -1, ty = -1;
    outer:
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      if (g[y][x] === 0 && field[y][x] === -1) { tx = x; ty = y; break outer; }
    }
    if (tx < 0) break;
    let x = tx, y = ty;
    while (x > 1) { x--; g[y][x] = 0; }
    while (y > 1) { y--; g[y][x] = 0; }
    field = bfsField(g, 1, 1);
  }
}

function genMap(rng, W, H, opts) {
  let res;
  switch (opts.layout) {
    case 'rooms': res = genRoomsLayout(rng, W, H, opts); break;
    case 'halls': res = genHallsLayout(rng, W, H, opts); break;
    case 'grid': res = genGridLayout(rng, W, H, opts); break;
    case 'organic': res = genOrganicLayout(rng, W, H, opts); break;
    default:
      res = null;
  }
  if (res) {
    ensureConnected(res.grid, W, H);
    return res;
  }
  const g = [];
  for (let y = 0; y < H; y++) { g.push(new Array(W).fill(1)); }
  const at = (x, y) => g[y][x];
  const set = (x, y, v) => { g[y][x] = v; };

  // 1. DFS 挖迷宫（步长2）
  const stack = [[1, 1]];
  set(1, 1, 0);
  const DIRS = [[2, 0], [-2, 0], [0, 2], [0, -2]];
  while (stack.length) {
    const [cx, cy] = stack[stack.length - 1];
    const cand = [];
    for (const [dx, dy] of DIRS) {
      const nx = cx + dx, ny = cy + dy;
      if (nx > 0 && ny > 0 && nx < W - 1 && ny < H - 1 && at(nx, ny) === 1) cand.push([dx, dy]);
    }
    if (cand.length) {
      const [dx, dy] = rng.pick(cand);
      set(cx + dx / 2, cy + dy / 2, 0);
      set(cx + dx, cy + dy, 0);
      stack.push([cx + dx, cy + dy]);
    } else stack.pop();
  }

  // 2. 打通部分死路（环路）
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    if (at(x, y) === 1 && rng.next() < (opts.braid || 0.12)) {
      if ((at(x - 1, y) === 0 && at(x + 1, y) === 0) || (at(x, y - 1) === 0 && at(x, y + 1) === 0)) set(x, y, 0);
    }
  }

  // 3. 开辟房间
  const rooms = [];
  for (let i = 0; i < (opts.rooms || 5); i++) {
    const rw = rng.int(3, 5), rh = rng.int(3, 5);
    const rx = rng.int(1, W - rw - 2), ry = rng.int(1, H - rh - 2);
    for (let y = ry; y < ry + rh; y++) for (let x = rx; x < rx + rw; x++) set(x, y, 0);
    rooms.push({ x: rx, y: ry, w: rw, h: rh });
  }

  // 4. 大房间里加柱子
  if (opts.pillars) {
    for (const r of rooms) {
      if (r.w >= 4 && r.h >= 4 && rng.next() < 0.75) {
        for (let y = r.y + 1; y < r.y + r.h - 1; y += 2)
          for (let x = r.x + 1; x < r.x + r.w - 1; x += 2)
            if (rng.next() < 0.8) set(x, y, 1);
      }
    }
  }

  // 保证出生点周围畅通
  set(1, 1, 0); set(1, 2, 0); set(2, 1, 0);
  return { grid: g, rooms };
}

/** BFS 距离场 */
function bfsField(grid, sx, sy) {
  const H = grid.length, W = grid[0].length;
  const dist = Array.from({ length: H }, () => new Array(W).fill(-1));
  const q = [[sx, sy]];
  dist[sy][sx] = 0;
  let head = 0;
  while (head < q.length) {
    const [x, y] = q[head++];
    const d = dist[y][x];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx >= 0 && ny >= 0 && nx < W && ny < H && grid[ny][nx] === 0 && dist[ny][nx] === -1) {
        dist[ny][nx] = d + 1;
        q.push([nx, ny]);
      }
    }
  }
  return dist;
}

/* ============ 纸条内容（每层世界观） ============ */
const NOTE_TEXTS = {
  0: [
    { t: '撕下的日记', b: '第3天。\n荧光灯永远不会熄灭。数过了，从这个房间到下一个房间，是四十七步。\n\n如果有人读到这张纸：有些墙只是"看起来"是墙。走进去的时候不要闭眼。' },
    { t: '流浪者留言', b: '我亲眼看见老王从地板的破洞掉了下去。\n三天后我在一个全是水的地方又见到了他——或者说，见到了他的手电筒。\n\n破洞不会摔死人。破洞只是……换地方。' },
  ],
  1: [
    { t: '值班表背面', b: 'B2 区又停电了。老张说配电箱的保险丝被人拆走了。\n\n电梯没电就是一口铁棺材。但通向黑暗的管道一直是开的——如果你非要走那条路的话。' },
    { t: '写给上面的人', b: '如果你坐上了电梯，替我看看真正的天空是什么颜色。\n我在这里太久了，快忘了。\n\n高台上的风景也没什么好看的，别爬上去看了，会哭。' },
  ],
  2: [
    { t: '管道检修记录', b: '7 号竖井再次堵塞。堵塞物：不明有机组织。\n申请：请不要再往管道里扔东西。\n\n另：爬行声是正常的。大概率是正常的。' },
    { t: '潦草的字条', b: '它在管道里比在地上快。\n它眼睛不好，但耳朵好使得吓人。\n\n想活命就轻手轻脚，想死就继续跑。' },
  ],
  3: [
    { t: '员工守则 · 修订版', b: '欢迎来到本公司！\n1. 下班后请勿留在工位。\n2. 听到键盘声而办公室无人时，请勿寻找声源。\n3. 电梯只停它想停的楼层。' },
    { t: 'IT 部的便签', b: '服务器机房搬走了，但走廊尽头的高个子还在。\n我们叫它"猎手"。别在工位之间跑，它把奔跑声当打卡铃。' },
  ],
  4: [
    { t: '入住须知', b: '欢迎光临！\n本酒店共有 ∞ 间客房，每间都已入住。\n\n请勿打扰其他客人。请勿在走廊奔跑。请勿试图退房。' },
    { t: '门童的领结', b: '门禁卡就在酒店的某处地上——前台没有前台。\n通往地下避难所的门需要它。\n\n那扇门后面的警报声从来没停过。我不推荐去。' },
  ],
  5: [
    { t: '盲人的忠告', b: '这层没有光。好在我也不需要光。\n\n规则：走路，别跑。它分不清脚步和鼓点，但它知道哪个更香。\n手电筒？手电筒是它的开饭铃。' },
    { t: '摸黑写的字', b: '字可能歪了。手在抖。\n\n地板有个洞，洞里有水声。跳下去比留在这里强。\n——第 9 批探索队最后的留言' },
  ],
  6: [
    { t: '水位记录', b: '水位没变。永远是脚踝。\n\n但脚印会变。每天早上，水里都会多出一串不是我们的脚印，从隧道深处来，回到隧道深处去。' },
    { t: '漂流瓶里的纸', b: '居然有人在水淹层钓鱼。\n他说钓上来过一部还会响的手机。\n\n铃声是从水底传来的。' },
  ],
  7: [
    { t: '矿工的账本', b: '正字第 214 划。我们数的是支撑木断裂的声音。\n\n今天多了一根。它断的时候，坑道深处的黑暗好像……吸了一口气。' },
    { t: '警告牌残片', b: '前方塌方区\n禁止……\n（后半句被烧掉了）\n\n用炭笔补写的一行小字：禁止回头。' },
  ],
  8: [
    { t: '库存清单 #4471', b: '货架 88 排：空\n货架 89 排：空\n货架 90 排：空\n……\n货架 ∞ 排：一位顾客\n备注：顾客不是我们放进去的。' },
    { t: '货运单', b: '货梯可直达"白色空间"。\n没人知道白色空间是什么，因为去过的人描述不出来——\n他们回来后只会重复一句话：好亮，好静，好想回去。' },
  ],
  9: [
    { t: '查房记录', b: '307 床：无异常\n308 床：无异常\n309 床：（新增）\n\n我们只有 308 张床。' },
    { t: '护士站便签', b: '夜班护士说走廊尽头的灯闪的时候，能照见"她"。\n灯不闪的时候，也能照见。\n\n只是灯闪的时候，她离得比较近。' },
  ],
  10: [
    { t: '紧急广播残页', b: '……警报已激活。M.E.G. 提醒所有流浪者：\n不要进入响着警报的楼层。那里的实体处于猎杀状态，且永不疲倦。\n\n如果你已经在里面了——跑。别回头，别停下，别相信安静。' },
    { t: '针剂使用说明', b: '肾上腺素注射剂（实验批号 09）\n效果：瞬间恢复体能，短时间爆发速度。\n副作用：心悸、手抖、以及一种"背后有东西"的错觉。\n\n注：那不是错觉。' },
  ],
  11: [
    { t: '白色的第一页', b: '这里什么都没有。\n没有墙纸，没有水滴，没有脚步声。\n\n我居然开始想念那些嗡嗡声了。人真的是种很贱的东西。' },
    { t: '门边的刻字', b: '光门的另一边是天空。我发誓这次是真的。\n\n——第 7 批探索队 全员\n（下面还有一行小字：除了老王，他说他想留下看看还有没有别人。）' },
  ],
  12: [
    { t: '池边的防水袋', b: '泳池房间是安全的。我们在这里补给、睡觉、甚至敢脱下鞋走两步。\n\n但昨晚水面的波纹停了一秒。整层楼的水。同时。一秒。' },
    { t: '瓷砖上的涂鸦', b: '“别喝池水”\n下面有人补了一句：' },
  ],
  13: [
    { t: '房门背后的便签', b: '这栋楼的楼层比从外面看到的多得多。天梯是唯一的路——它不喜欢电梯井。\n\n爬楼时数着层数。如果你数到十三，假装什么都没发生。' },
    { t: '物业通知', b: '《关于禁止在楼层间奔跑的温馨提示》\n各位住户：近期有住户反映夜间听到快速脚步声逐层上楼。物业提醒：本公寓没有楼梯间。\n\n——物业管理处（电话永远占线）' },
  ],
  14: [
    { t: '路口的路牌', b: '灰色城区的路牌全是空白的。雾把街道切成了方块，每个方块都一样。\n\n守夜人只有在你跑的时候才会追。走路。像本地人一样走路。' },
    { t: '值班室日志', b: '第 ?? 夜。灯又亮了一排。数了下是四千零九十六盏，和昨天一样。\n\n如果哪天数出别的数字，我就去巷子口看看那个和我长得一样的家伙到底是谁。' },
  ],
  15: [
    { t: '气球上的字条', b: '=) 你来啦！派对刚开始！蛋糕在楼上！游戏在楼下！\n\n出口？聚会进行到天亮哦。这里的“天亮”还没被发明出来呢 =)' },
    { t: '一张被踩过的邀请函', b: '诚挚邀请您参加永不散场派对\n着装要求：随意（反正之后也会一样）\n伴手礼：永久的微笑 =)\n\n注：不接受拒绝，不接受提前离场' },
  ],
  16: [
    { t: '消防演练记录', b: '第 9,341 次演练。全员到楼梯间集合。\n没有人记得清点人数是从哪一次开始变成奇数的。\n\n继续往下走。别回头数台阶。' },
    { t: '写在墙上的粉笔字', b: '向下 17 层 → 出口\n向下 41 层 → 出口\n向下 ??? 层 → 真正的出口\n\n下面有人用红笔补了一句：都是骗人的，但楼梯是真的' },
  ],
  17: [
    { t: '借书卡（背面）', b: '《后室建筑学（残卷）》\n最后借阅人：（名字被水渍泡开了）\n应还日期：昨天\n\n逾期罚则：成为馆藏。' },
    { t: '夹在书里的信', b: '我在 J 区书架第七排发现一条规律：所有关于“出口”的书都是空白的。\n除了最后一页有一行小字：出口不是找到的，是走到累的那一步时它自己出现。\n\n我不信。我还在走。' },
  ],
  18: [
    { t: '末班车站牌', b: '首班 05:30 / 末班 ——:——\n本站停运通知：因“结构原因”无限期停运。\n\n站务员留言：如果你必须在隧道里过夜，睡在高台上。水涨的时候它们游得快。' },
    { t: '湿透的工作证', b: '检修工 第7号\n负责区间：K线全段\n备注：听到轨道传来广播声时，不要答应任何问题。它们会问你的名字。' },
  ],
  19: [
    { t: '值班护士的手记', b: '夜班守则第一条：不要数抽屉。\n第二条：如果一定要数，从右边开始。左边那几个有主了。\n\n今晚 3 排 14 号又开着。我用听诊器贴上去听了。\n我再也不带听诊器上夜班了。' },
    { t: '一张标签纸', b: '编号 0-0-0\n姓名：（空白）\n死因：看见了自己\n\n处理意见：待观察。它在等下一个看见自己的人。' },
  ],
  20: [
    { t: '温室养护日志', b: '第 412 天：番茄结果了。真的结果了！\n这里和其他地方不一样。土是真的，光是暖的。\n\n如果你找到了这里，先深呼吸十次。然后帮我把左二花坛浇了。' },
    { t: '挂在藤架上的木牌', b: '欢迎来到花园。\n规矩只有一条：可以摘果子，不可以挖土。\n\n土下面埋着的不是种子。是我们想忘掉的东西。' },
  ],
  21: [
    { t: '机房巡检单', b: '机柜 A-01 至 A-4096：正常。\n温湿度：正常。\n噪音：正常。\n异常：B 区走廊尽头多了一台没有接入任何线路的服务器。\n它的指示灯在闪。像摩尔斯电码。翻译过来是：“我也想出去。”' },
    { t: '打印出来的邮件', b: '发件人：系统管理员\n收件人：全体员工\n主题：关于深夜蓝光\n\n最近有同事反映凌晨的机房里有人影走动。\n监控回放显示那只是 LED 呼吸灯。\n\n请勿在回放时倒带三遍以上。' },
  ],
  22: [
    { t: '风暴中捡到的笔记', b: '白色风暴的第 ? 天。我的影子被吹丢了。\n\n在这里迷路不可怕，可怕的是你身后突然出现一串脚印——和你鞋底花纹一样，但方向相反。' },
    { t: '灰烬里的卡片', b: '白噪疗法 · 患者须知\n请在纯白环境中放松身心，想象自己回到出生之前的宁静。\n\n副作用：部分患者表示“回不来了”。' },
  ],
  23: [
    { t: '大厅迎宾词（对折的）', b: '欢迎光临镜像大厅。\n本厅采用完美对称设计：左侧有什么，右侧就有什么。\n\n如果发现不对称的地方——那是你带来的。离开前请务必带走。' },
    { t: '湿掉的导览图', b: '① 入口喷泉（干涸）\n② 镜柱广场\n③ 宴会厅遗址\n④ ——这行字后面全是水彩晕开的痕迹，隐约画着一个小人，站在你现在的位置。' },
  ],
};
