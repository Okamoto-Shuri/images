// 月ごとの花。Site の花暦で月を選ぶと、Scene の花と舞う花びらの色が変わる。
export const MONTHS = [
  { m: 1, name: "水仙", kana: "すいせん", word: "自己愛・神秘", color: "#f3e7b8", inner: "#f2b53c", body: "凛とした香りで、冬の玄関を明るくします。" },
  { m: 2, name: "梅", kana: "うめ", word: "忍耐・高潔", color: "#f4b6c2", inner: "#c23a5a", body: "寒さの中でいちばんに咲く、春の知らせ。" },
  { m: 3, name: "桜", kana: "さくら", word: "精神の美", color: "#f9d3da", inner: "#e7869b", body: "枝ものとして、部屋に小さな花見を。" },
  { m: 4, name: "チューリップ", kana: "tulip", word: "思いやり", color: "#f47a8c", inner: "#fbd0a0", body: "茎が伸びて、毎日すこしずつ表情が変わります。" },
  { m: 5, name: "芍薬", kana: "しゃくやく", word: "はじらい", color: "#f5a7b8", inner: "#fce6ea", body: "固いつぼみが、3日かけてふわりとほどけます。" },
  { m: 6, name: "紫陽花", kana: "あじさい", word: "辛抱強い愛", color: "#9aa7e8", inner: "#d8c2f0", body: "雨の季節を、いちばん美しくする花。" },
  { m: 7, name: "向日葵", kana: "ひまわり", word: "憧れ", color: "#f7c73c", inner: "#7a4a1c", body: "一輪でも、部屋の空気が夏になります。" },
  { m: 8, name: "蓮", kana: "はす", word: "清らかな心", color: "#f8c9d4", inner: "#f6e6a8", body: "早朝に開き、昼には閉じる、静かな花。" },
  { m: 9, name: "竜胆", kana: "りんどう", word: "悲しんでいるあなたを愛する", color: "#6f6ad6", inner: "#b7b2f2", body: "秋のはじまりを告げる、深い青紫。" },
  { m: 10, name: "秋桜", kana: "こすもす", word: "乙女の真心", color: "#f29ab8", inner: "#f7d34a", body: "風に揺れる細い茎ごと、秋を飾ります。" },
  { m: 11, name: "菊", kana: "きく", word: "高貴", color: "#f2e3c6", inner: "#e8a13a", body: "花もちがよく、2週間以上楽しめます。" },
  { m: 12, name: "椿", kana: "つばき", word: "控えめな優しさ", color: "#d8344f", inner: "#f6d36a", body: "艶のある葉とともに、冬の食卓に。" },
] as const;

/** open: 花の開き具合 0〜1、month: 選ばれている月のインデックス */
export const hanaState = { open: 0, month: 9, gust: 0 };
// gust: 花占いで花びらを摘んだ瞬間に 1。Scene が減衰させ、そのあいだ舞う花びらに風が吹く
