// ゲームのデータ（系統・特性・素材・器具・レシピ・調理手法・ステージ・伝来の記録）。
// 由来のひとことは、諸説あるものは「〜とされる」「〜と伝わる」と書き、断定しない。

export type TraitId = 'aroma' | 'umami' | 'sweet' | 'spicy' | 'sour' | 'texture' | 'look' | 'keep';
export type LineId = 'pancake' | 'ramen' | 'burger' | 'sushi' | 'bento' | 'cake' | 'sweets';
export type Course = 'starter' | 'main' | 'dessert';
export type StageId = 1 | 2 | 3 | 4 | 5 | 6;

export const TRAITS: Record<TraitId, { name: string; color: string }> = {
  aroma: { name: '香り', color: '#7fb05a' },
  umami: { name: 'うまみ', color: '#b0773a' },
  sweet: { name: '甘み', color: '#e58fb0' },
  spicy: { name: '辛み', color: '#d8432f' },
  sour: { name: '酸味', color: '#e8c23a' },
  texture: { name: '食感', color: '#c9a37a' },
  look: { name: '見た目', color: '#6aa6d8' },
  keep: { name: '保存性', color: '#8a7bb5' },
};

export const COURSES: Record<Course, string> = { starter: '前菜', main: 'メイン', dessert: 'デザート' };

export interface LineDef {
  id: LineId;
  /** 料理の名前（シリーズ） */
  name: string;
  /** 精霊の姿の元になった獣 */
  beast: string;
  course: Course;
  /** 生まれつきの特性（1 つ目は必ず持つ） */
  native: TraitId[];
  /** レベル 1・ランク 1 の基礎値 */
  taste: number;
  craft: number;
  speed: number;
  /** 得意な調理手法（操作の判定がゆるくなる） */
  fav: string;
}

export const LINES: Record<LineId, LineDef> = {
  pancake: { id: 'pancake', fav: 'yaku', name: 'パンケーキ', beast: '狐', course: 'dessert', native: ['sweet', 'texture'], taste: 28, craft: 30, speed: 26 },
  ramen: { id: 'ramen', fav: 'itameru', name: 'ラーメン', beast: '龍', course: 'main', native: ['umami', 'aroma'], taste: 33, craft: 26, speed: 20 },
  burger: { id: 'burger', fav: 'ageru', name: 'ハンバーガー', beast: '牛', course: 'main', native: ['umami', 'texture'], taste: 35, craft: 23, speed: 16 },
  sushi: { id: 'sushi', fav: 'moritsuke', name: 'お寿司', beast: '大蛇', course: 'starter', native: ['umami', 'look'], taste: 27, craft: 32, speed: 24 },
  bento: { id: 'bento', fav: 'aeru', name: 'お花見弁当', beast: '猿', course: 'starter', native: ['look', 'keep'], taste: 26, craft: 31, speed: 28 },
  cake: { id: 'cake', fav: 'musu', name: 'いちごケーキ', beast: '鶏', course: 'dessert', native: ['sweet', 'look'], taste: 29, craft: 30, speed: 22 },
  sweets: { id: 'sweets', fav: 'niru', name: 'スイーツ', beast: '亀', course: 'dessert', native: ['sweet', 'sour'], taste: 30, craft: 29, speed: 18 },
};
export const LINE_IDS = Object.keys(LINES) as LineId[];

export const RARITY_NAMES = ['コモン', 'アンコモン', 'レア', 'エピック', 'レジェンダリー'];
/** ランクごとの能力の倍率 */
export const RANK_MULT = [1, 1.35, 1.8, 2.4, 3.2];

// ---------------------------------------------------------------- 調理手法（料理モンスターの特技）
export interface TechDef {
  id: string;
  name: string;
  /** どちらの能力で審査されるか */
  stat: 'taste' | 'craft';
  power: number;
  /** この手法で引き立つ特性 */
  trait: TraitId;
  stage: StageId | 0;
  tip?: string;
}

export const TECHS: Record<string, TechDef> = {
  yaku: { id: 'yaku', name: '焼く', stat: 'taste', power: 1.0, trait: 'aroma', stage: 0 },
  niru: { id: 'niru', name: '煮る', stat: 'craft', power: 1.0, trait: 'umami', stage: 0 },
  aeru: { id: 'aeru', name: '和える', stat: 'craft', power: 1.12, trait: 'look', stage: 1, tip: 'ゆでた野菜を調味料で和えるナムルは、朝鮮半島の家庭の味。' },
  hakko: { id: 'hakko', name: '発酵', stat: 'taste', power: 1.18, trait: 'umami', stage: 1, tip: 'キムチや醤（ジャン）など、朝鮮半島は発酵の食文化が豊か。' },
  ageru: { id: 'ageru', name: '揚げる', stat: 'taste', power: 1.25, trait: 'texture', stage: 2, tip: '衣をつけて揚げる料理は、16 世紀ごろ南蛮の人々から日本に伝わったという説がある。' },
  shiozuke: { id: 'shiozuke', name: '塩漬け', stat: 'craft', power: 1.18, trait: 'keep', stage: 2, tip: '大航海の船旅では、塩漬けの干し鱈などが長い旅を支えた。' },
  dashi: { id: 'dashi', name: '出汁', stat: 'craft', power: 1.28, trait: 'umami', stage: 3, tip: '昆布や鰹節でとる出汁は、日本料理のうまみの土台。' },
  moritsuke: { id: 'moritsuke', name: '盛り付け', stat: 'craft', power: 1.2, trait: 'look', stage: 3, tip: '器や季節に合わせた盛り付けも、日本料理の大事な技。' },
  musu: { id: 'musu', name: '蒸す', stat: 'craft', power: 1.25, trait: 'texture', stage: 4, tip: '蒸籠を重ねて蒸す料理は、中国で古くから発達したとされる。' },
  itameru: { id: 'itameru', name: '炒める', stat: 'taste', power: 1.3, trait: 'aroma', stage: 4, tip: '鉄の鍋を強い火で振る炒め物は、中国料理を代表する技。' },
  imu: { id: 'imu', name: '蒸し焼き', stat: 'craft', power: 1.34, trait: 'aroma', stage: 5, tip: 'ハワイでは、地面に掘った窯（イム）で、焼いた石と葉を使って食べ物を蒸し焼きにする。' },
  tsuku: { id: 'tsuku', name: 'つく', stat: 'taste', power: 1.3, trait: 'texture', stage: 5, tip: '蒸したタロイモをついてのばしたポイは、ハワイの主食。' },
  nikomu: { id: 'nikomu', name: '煮込む', stat: 'taste', power: 1.38, trait: 'umami', stage: 6, tip: '肉や野菜をじっくり煮込む料理は、フランスの家庭料理を支えてきた。' },
  binzume: { id: 'binzume', name: '瓶詰め', stat: 'craft', power: 1.4, trait: 'keep', stage: 6, tip: '瓶詰めの保存法は、ナポレオンの時代のフランスで、懸賞をきっかけに生まれたとされる。' },
};

// ---------------------------------------------------------------- 素材（アイテム）
export interface IngredientDef {
  id: string;
  name: string;
  trait: TraitId;
  /** 0 はどこでも手に入る基本の素材 */
  stage: StageId | 0;
  /** 絵：public/items/<id>.png、マイクリの絵がある素材は catalog.itemArt */
  mch?: boolean;
  tip?: string;
  /** 市場での値段の目安（GUM） */
  price?: number;
  /** 質ごとの見た目の様子（上物・並・いまいち）と、見分け方のコツ */
  cues?: { 3: string; 2: string; 1: string; howto: string };
  /** 質ごとの絵がある（public/items/q/<id>_<質>.png） */
  qArt?: boolean;
}

export const INGREDIENTS: Record<string, IngredientDef> = {
  flour: { id: 'flour', name: '小麦粉', trait: 'texture', stage: 0 },
  salt: { id: 'salt', name: '塩', trait: 'keep', stage: 0 },
  // 1 朝鮮王朝の宮廷
  rice: { id: 'rice', name: '米', trait: 'texture', stage: 1, tip: '米は朝鮮半島の食卓の中心。宮廷では季節の粥も作られた。', qArt: true, cues: { 3: '粒がそろって透きとおり、割れが少ない', 2: 'ところどころ割れた粒がある', 1: '黄ばんでいて、割れや粉が多い', howto: '米は、粒がそろって透明感があり、割れや欠けが少ないものが良い。' } },
  pinenut: { id: 'pinenut', name: '松の実', trait: 'aroma', stage: 1, tip: '松の実は、朝鮮半島で粥や菓子に使われてきた。', qArt: true, cues: { 3: '粒が大きくそろい、明るい色でつやがある', 2: '大きさが少し不ぞろい', 1: 'しなびて黒ずんだ粒がまじる', howto: '松の実は、粒が大きくそろい、黒ずみのないものを選ぶ。古くなると油が傷んで色が濃くなる。' } },
  ginseng: { id: 'ginseng', name: '高麗人参', trait: 'keep', stage: 1, tip: '高麗人参は、昔から滋養の食材として珍重された。', qArt: true, cues: { 3: '根が太くて重く、葉も青々としている', 2: '根がやや細く、色が薄い', 1: '根がやせて乾き、葉が黄色くしおれている', howto: '高麗人参は、根が太くて重みがあり、形のしっかりしたものが良いとされる。' } },
  pear: { id: 'pear', name: '梨', trait: 'sweet', stage: 1, mch: true, tip: '朝鮮半島の梨は、大きくてみずみずしい実で知られる。', qArt: true, cues: { 3: 'ずっしり重く、皮に張りとつやがある', 2: 'つやが少し足りず、小さな傷がある', 1: 'やわらかく、茶色い傷みがある', howto: '梨は、ずっしり重く、皮に張りがあるものがみずみずしい。' } },
  honey: { id: 'honey', name: 'ハチミツ', trait: 'sweet', stage: 1, mch: true, tip: 'ハチミツは、甘い菓子や薬膳に使われた。', qArt: true, cues: { 3: 'とろりと濃く、瓶いっぱいに澄んでいる', 2: '色が薄く、少し濁っている', 1: '白っぽく水っぽい', howto: 'ハチミツは、とろりと濃いものが良い。水分が多いと発酵しやすい。' } },
  // 2 大航海時代のポルトガル
  chili: { id: 'chili', name: '唐辛子', trait: 'spicy', stage: 2, tip: '唐辛子は中南米が原産。大航海の船でヨーロッパやアジアへ広まった。' },
  pepper: { id: 'pepper', name: '胡椒', trait: 'spicy', stage: 2, tip: '胡椒はインドなどから運ばれ、高値で取り引きされた香辛料。' },
  bacalhau: { id: 'bacalhau', name: '干し鱈', trait: 'keep', stage: 2, tip: '塩漬けにして干した鱈（バカリャウ）は、今もポルトガルでよく食べられている。' },
  egg: { id: 'egg', name: '卵', trait: 'texture', stage: 2, tip: 'ポルトガルの菓子には、卵をたっぷり使うものが多い。' },
  tangerine: { id: 'tangerine', name: 'みかん', trait: 'sour', stage: 2, mch: true, tip: '柑橘は、船乗りの長い旅を支える食べ物でもあった。' },
  // 3 戦国〜江戸初期の日本
  kombu: { id: 'kombu', name: '昆布', trait: 'umami', stage: 3, tip: '昆布は北の海でとれ、船で各地に運ばれた。' },
  soy: { id: 'soy', name: '醤油', trait: 'umami', stage: 3, tip: '醤油は、大豆と小麦と塩から造る日本の代表的な調味料。' },
  katsuobushi: { id: 'katsuobushi', name: '鰹節', trait: 'umami', stage: 3, tip: '鰹節は、かつおを煮て燻し、干して作る。' },
  miso: { id: 'miso', name: '味噌', trait: 'keep', stage: 3, tip: '味噌は大豆を発酵させた調味料。戦の携帯食にもなったと伝わる。' },
  matcha: { id: 'matcha', name: '抹茶', trait: 'aroma', stage: 3, tip: '抹茶は、茶の葉を粉にして湯でたてて飲む。' },
  // 4 唐の長安
  grape: { id: 'grape', name: '葡萄', trait: 'sour', stage: 4, mch: true, tip: '葡萄は、西の地域からシルクロードを通って中国に伝わったとされる。' },
  lychee: { id: 'lychee', name: 'ライチ', trait: 'sweet', stage: 4, tip: '楊貴妃はライチを好み、遠くから急いで運ばせたと伝わる。' },
  ginger: { id: 'ginger', name: '生姜', trait: 'spicy', stage: 4, tip: '生姜は、香りと辛みづけに古くから使われてきた。' },
  tea: { id: 'tea', name: '茶葉', trait: 'aroma', stage: 4, tip: '唐の時代には、茶を飲む習慣が広く根づいたとされる。' },
  sesame: { id: 'sesame', name: '胡麻', trait: 'aroma', stage: 4, tip: '胡麻は西方から中国に伝わったとされ、「胡」は西の地域を指す字。' },
  // 5 ハワイ王国
  taro: { id: 'taro', name: 'タロイモ', trait: 'texture', stage: 5, tip: 'タロイモから作るポイは、ハワイの主食。' },
  coconut: { id: 'coconut', name: 'ココナッツ', trait: 'sweet', stage: 5, tip: 'ココナッツは、実も汁も料理に使われる。' },
  banana: { id: 'banana', name: 'バナナ', trait: 'sweet', stage: 5, tip: 'バナナは、海を渡って島々にやって来た人々が持ちこんだとされる。' },
  seasalt: { id: 'seasalt', name: '海の塩', trait: 'keep', stage: 5, tip: 'ハワイでは、赤い土を混ぜた塩も料理に使われる。' },
  seaweed: { id: 'seaweed', name: '海藻', trait: 'umami', stage: 5, tip: '海藻（リム）は、昔からハワイの料理に使われてきた。' },
  // 6 ナポレオン期のフランス
  butter: { id: 'butter', name: 'バター', trait: 'aroma', stage: 6, tip: 'バターは、フランス料理の香りとコクのもと。' },
  apple: { id: 'apple', name: 'りんご', trait: 'sour', stage: 6, mch: true, tip: 'りんごは、フランス北部で菓子や飲み物に使われてきた。' },
  sugar: { id: 'sugar', name: '砂糖', trait: 'sweet', stage: 6, tip: 'ナポレオンの時代のフランスでは、砂糖大根から砂糖を作る産業が広がった。' },
  cream: { id: 'cream', name: '生クリーム', trait: 'texture', stage: 6, tip: '生クリームは、フランスの菓子作りに欠かせない。' },
  sage: { id: 'sage', name: 'ハーブ', trait: 'aroma', stage: 6, mch: true, tip: 'ハーブは、肉料理や煮込みの香りづけに使われる。' },
};

// ---------------------------------------------------------------- 調理器具
export interface ToolDef {
  id: string;
  name: string;
  stage: StageId | 0;
  /** 調理のときに引き立つ特性（できあがりの料理に付く） */
  trait: TraitId;
  tip?: string;
}

export const TOOLS: Record<string, ToolDef> = {
  t_pot: { id: 't_pot', name: '鉄の鍋', stage: 0, trait: 'umami' },
  t_stonepot: { id: 't_stonepot', name: '石鍋', stage: 1, trait: 'aroma', tip: '石の鍋は熱が冷めにくく、ビビンバの器にも使われる。' },
  t_barrel: { id: 't_barrel', name: '船の樽', stage: 2, trait: 'keep', tip: '船には、塩漬けの食べ物や水を樽に詰めて積んだ。' },
  t_knife: { id: 't_knife', name: '和包丁', stage: 3, trait: 'look', tip: '和包丁は片刃のものが多く、刺身を美しく切るのに向く。' },
  t_wok: { id: 't_wok', name: '中華鍋', stage: 4, trait: 'aroma', tip: '底の丸い鉄の鍋は、少ない油で強い火を食材に回せる。' },
  t_imu: { id: 't_imu', name: 'イムの窯', stage: 5, trait: 'texture', tip: '地面に掘った穴に焼いた石を入れ、葉で包んだ食べ物を蒸し焼きにする窯。' },
  t_copper: { id: 't_copper', name: '銅の鍋', stage: 6, trait: 'look', tip: '熱がむらなく伝わる銅の鍋は、フランス料理の厨房の定番。' },
};

// ---------------------------------------------------------------- レシピ
export interface RecipeDef {
  id: string;
  name: string;
  line: LineId;
  stage: StageId | 0;
  tip?: string;
}

export const RECIPES: Record<string, RecipeDef> = {
  r_pancake: { id: 'r_pancake', name: 'ふわふわ生地の焼き方', line: 'pancake', stage: 0 },
  r_bento: { id: 'r_bento', name: '宮廷の詰め合わせ', line: 'bento', stage: 1, tip: '朝鮮王朝の宮廷料理は、たくさんの小皿を並べる膳で知られる。' },
  r_cake: { id: 'r_cake', name: '卵のスポンジ生地', line: 'cake', stage: 2, tip: '卵をたっぷり使う南蛮の焼き菓子が、日本のカステラのもとになったとされる。' },
  r_sushi: { id: 'r_sushi', name: '酢飯のにぎり方', line: 'sushi', stage: 3, tip: '寿司は、魚を米で発酵させて保存した「なれずし」がもとになったとされる。' },
  r_ramen: { id: 'r_ramen', name: '麺の打ち方', line: 'ramen', stage: 4, tip: '小麦粉をこねてのばす麺は、中国北部で古くから作られてきた。' },
  r_sweets: { id: 'r_sweets', name: '果物の冷たい甘味', line: 'sweets', stage: 5, tip: '南の島の果物は、甘味としてそのまま食べられることも多い。' },
  r_burger: { id: 'r_burger', name: '肉をはさむパン', line: 'burger', stage: 6, tip: '肉をパンにはさむ料理は、ヨーロッパのパン食の文化から広がった。' },
};

// ---------------------------------------------------------------- ステージ
export interface StageDef {
  id: StageId;
  name: string;
  place: string;
  era: string;
  /** 審査で好まれる特性・嫌われる特性（ボスもステージの審査員も同じ） */
  likes: TraitId[];
  dislikes: TraitId[];
  /** 野生の料理人が連れている料理の系統 */
  pool: LineId[];
  /** 野生の料理モンスターのランクとレベルの幅 */
  wildRank: [number, number];
  wildLevel: [number, number];
  shadows: string[];
  boss: { heroId: number; name: string; rank: number; level: number; story: string; quote: string };
  /** 地図の上の位置（経度は太平洋をまたぐので 180 を超えてよい）と名札の向き */
  pos: { lon: number; lat: number; label: 'top' | 'bottom' | 'left' | 'right' };
  bg: string;
}

export const STAGES: StageDef[] = [
  {
    id: 1, name: '朝鮮王朝の宮廷', place: '朝鮮半島', era: '16 世紀',
    likes: ['aroma', 'keep'], dislikes: ['spicy'],
    pool: ['bento', 'pancake', 'sweets'], wildRank: [1, 1], wildLevel: [1, 2],
    shadows: ['MCHウォーリアー', 'MCHアーティスト', '金太郎', 'イソップ', '一休'],
    boss: {
      heroId: 1007, name: '大長今', rank: 1, level: 3,
      story: '朝鮮王朝の記録に名が残る医女。宮廷の料理と薬膳の知恵で王を支えたと伝わる。',
      quote: '食べる人の体を思って作るのが、宮廷の料理です。',
    },
    pos: { lon: 127, lat: 37.6, label: 'top' }, bg: 's1',
  },
  {
    id: 2, name: '大航海時代のポルトガル', place: 'リスボン', era: '15〜16 世紀',
    likes: ['spicy', 'keep'], dislikes: ['sweet'],
    pool: ['burger', 'cake', 'sushi'], wildRank: [1, 1], wildLevel: [3, 6],
    shadows: ['コロンブス', 'マルコ・ポーロ', 'レオナルド・ダ・ビンチ', '黒髭', 'アン・ボニー'],
    boss: {
      heroId: 2042, name: 'ヴァスコ・ダ・ガマ', rank: 1, level: 6,
      story: 'アフリカの南を回ってインドへ向かう航路を開いた航海者。香辛料を求めて海を渡った。',
      quote: '長い航海に耐える料理でなければ、船には積めん。',
    },
    pos: { lon: -9.1, lat: 38.7, label: 'left' }, bg: 's2',
  },
  {
    id: 3, name: '戦国〜江戸初期の日本', place: '駿府', era: '16〜17 世紀',
    likes: ['umami', 'texture'], dislikes: ['spicy'],
    pool: ['sushi', 'bento', 'ramen'], wildRank: [1, 2], wildLevel: [4, 7],
    shadows: ['織田信長', '豊臣秀吉', '伊達政宗', '明智光秀', '服部半蔵'],
    boss: {
      heroId: 3044, name: '徳川家康', rank: 2, level: 8,
      story: '戦国の世を終わらせ、江戸幕府を開いた武将。天ぷらを好んだという話が伝わる。',
      quote: '質素でよい。だが、うまいものは別じゃ。',
    },
    pos: { lon: 138.4, lat: 35, label: 'bottom' }, bg: 's3',
  },
  {
    id: 4, name: '唐の長安', place: '長安', era: '8 世紀',
    likes: ['sweet', 'look'], dislikes: ['keep'],
    pool: ['ramen', 'sweets', 'cake'], wildRank: [2, 2], wildLevel: [5, 9],
    shadows: ['貂蝉', '虞美人', '孫尚香', '花木蘭', '太公望'],
    boss: {
      heroId: 4015, name: '楊貴妃', rank: 2, level: 11,
      story: '唐の皇帝に愛された妃。ライチを好み、遠い南から急いで運ばせたと伝わる。',
      quote: '採れたてのみずみずしさこそ、何よりのごちそうよ。',
    },
    pos: { lon: 108.9, lat: 34.3, label: 'left' }, bg: 's4',
  },
  {
    id: 5, name: 'ハワイ王国', place: 'ハワイ島', era: '18〜19 世紀',
    likes: ['umami', 'texture'], dislikes: ['sour'],
    pool: ['sushi', 'burger', 'sweets'], wildRank: [2, 3], wildLevel: [6, 10],
    shadows: ['マゼラン', 'ダーウィン', 'メアリ・リード', 'ポカホンタス', 'ベンジャミン・フランクリン'],
    boss: {
      heroId: 4019, name: 'カメハメハ大王', rank: 3, level: 12,
      story: 'ハワイの島々を一つにまとめ、王国を築いた王。',
      quote: '海と土の恵みを、みんなで分けあうのが島の食卓だ。',
    },
    pos: { lon: 204.5, lat: 19.6, label: 'top' }, bg: 's5',
  },
  {
    id: 6, name: 'ナポレオン期のフランス', place: 'パリ', era: '19 世紀初め',
    likes: ['keep', 'aroma'], dislikes: ['look'],
    pool: ['cake', 'pancake', 'burger'], wildRank: [3, 3], wildLevel: [7, 12],
    shadows: ['マリー・アントワネット', 'ジャンヌ・ダルク', 'ダルタニャン', 'モンテスキュー', 'パスカル'],
    boss: {
      heroId: 5002, name: 'ナポレオン・ボナパルト', rank: 3, level: 18,
      story: 'フランスの皇帝。遠征の食料の問題から懸賞を出し、瓶詰めの保存法が生まれたとされる。',
      quote: '軍隊は胃袋で動く。遠くまで運べる料理を出してみよ。',
    },
    pos: { lon: 2.35, lat: 48.9, label: 'top' }, bg: 's6',
  },
];

export const stageOf = (id: number) => STAGES.find((s) => s.id === id)!;

// ---------------------------------------------------------------- 伝来の記録
/** 別の土地の素材や手法を持ちこんで調理すると開く。史実に沿ったものだけ。 */
export interface RecordDef {
  id: string;
  /** 素材 ID または手法 ID */
  from: string;
  /** 持ちこんだ先のステージ */
  at: StageId;
  title: string;
  text: string;
}

export const RECORDS: RecordDef[] = [
  { id: 'chili_korea', from: 'chili', at: 1, title: '唐辛子が朝鮮半島へ', text: '唐辛子は、大航海の時代のあとにアジアへ広まった。キムチが今のように赤くなったのは、唐辛子が伝わってからのこととされる。' },
  { id: 'chili_japan', from: 'chili', at: 3, title: '唐辛子が日本へ', text: '唐辛子は 16 世紀ごろ日本に伝わったとされる。南蛮から来た、朝鮮半島から来た、など諸説ある。' },
  { id: 'fry_japan', from: 'ageru', at: 3, title: '揚げる技が日本へ', text: '南蛮の人々の揚げ物が、天ぷらのもとになったという説がある。' },
  { id: 'egg_japan', from: 'egg', at: 3, title: '南蛮菓子が日本へ', text: 'カステラや金平糖などの南蛮菓子が、ポルトガルの人々によって日本に伝わった。' },
  { id: 'tea_japan', from: 'tea', at: 3, title: '茶が日本へ', text: '茶は中国から日本に伝わり、のちに茶の湯の文化が生まれた。' },
  { id: 'pepper_france', from: 'pepper', at: 6, title: '香辛料がヨーロッパへ', text: '大航海によって、アジアの胡椒などの香辛料が大量にヨーロッパへ運ばれるようになった。' },
  { id: 'soy_hawaii', from: 'soy', at: 5, title: '醤油がハワイへ', text: 'のちの時代、日本から渡った人々が、醤油や味噌の味をハワイに広めた。' },
];

// ---------------------------------------------------------------- はじめの持ちもの
export const START = {
  line: 'pancake' as LineId,
  /** はじめの仲間は少し育てておく（最初の勝負に勝てるように） */
  level: 3,
  traits: ['aroma'] as TraitId[],
  techs: ['yaku', 'niru'],
  recipes: ['r_pancake'],
  tools: ['t_pot'],
  /** はじめの素材（質は並） */
  items: { flour: 2, salt: 1 } as Record<string, number>,
  money: 60,
};

// ---------------------------------------------------------------- 素材の質と調理の出来ばえ
export type Quality = 1 | 2 | 3;
export const QUALITY: Record<Quality, { name: string; mult: number }> = {
  3: { name: '上物', mult: 1.15 },
  2: { name: '並', mult: 1.0 },
  1: { name: 'いまいち', mult: 0.85 },
};

export type Grade = 'perfect' | 'good' | 'normal' | 'miss';
export const GRADES: Record<Grade, { name: string; mult: number }> = {
  perfect: { name: '完璧', mult: 1.2 },
  good: { name: '上手', mult: 1.1 },
  normal: { name: 'ふつう', mult: 1.0 },
  miss: { name: '失敗', mult: 0.85 },
};

// ---------------------------------------------------------------- 市場とかご
export const ECONOMY = {
  /** かごに入る数（大きくするたびに次へ） */
  basket: [6, 9, 12, 15],
  /** かごを次の大きさにする値段（GUM） */
  basketPrice: [150, 400, 900],
  /** 市場に並ぶ品の数 */
  lots: 10,
  /** 地元の素材の値段の目安 */
  localPrice: 8,
  /** 基本の素材（小麦粉・塩）はいつでも並の品をこの値段で買える */
  basicPrice: 3,
};
