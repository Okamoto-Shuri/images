// 二重らせん → ほどける → 細胞の群れ、の変形度合い 0〜2。Site 側の ScrollTrigger が書き込み、Scene が毎フレーム読む。
// bpm は心拍の速さ（脈を測ると、その人の速さになる）。kick は脈をタップした瞬間に 1 になり、Scene が減衰させる
export const helixState = { morph: 0, bpm: 64, kick: 0 };
