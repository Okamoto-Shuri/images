// Pose から各関節の位置を解く。膝と肘は2リンクの IK。

import * as THREE from "three";
import { FORE, HIP_W, NECK, SHIN, SHOULDER_W, THIGH, TORSO, UPPER, type Angles, type Pose } from "./state";

export const J = ["ankleL", "ankleR", "kneeL", "kneeR", "hipL", "hipR", "shoulderL", "shoulderR", "elbowL", "elbowR", "wristL", "wristR", "pelvis", "chest", "head"] as const;
export type JointName = (typeof J)[number];
export type Rig = Record<JointName, THREE.Vector3>;

export const makeRig = () => Object.fromEntries(J.map((n) => [n, new THREE.Vector3()])) as Rig;

const dir = new THREE.Vector3();
const bend = new THREE.Vector3();
const target = new THREE.Vector3();
const pole = new THREE.Vector3();
const tmpA = new THREE.Vector3();
const tmpB = new THREE.Vector3();

/** root から target へ l1, l2 の2本で届かせる。中間の関節は pole の側へ曲げる */
function ik(root: THREE.Vector3, goal: THREE.Vector3, l1: number, l2: number, towards: THREE.Vector3, mid: THREE.Vector3, end: THREE.Vector3) {
  dir.subVectors(goal, root);
  const d = THREE.MathUtils.clamp(dir.length(), 0.01, l1 + l2 - 1e-4);
  dir.normalize();
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  bend.copy(towards).addScaledVector(dir, -towards.dot(dir));
  if (bend.lengthSq() < 1e-8) bend.set(0, 0, 1).addScaledVector(dir, -dir.z);
  bend.normalize();
  mid.copy(root).addScaledVector(dir, a).addScaledVector(bend, h);
  end.copy(root).addScaledVector(dir, d);
}

export function solve(pose: Pose, r: Rig) {
  const [py, pz] = pose.pelvis;
  r.pelvis.set(0, py, pz);
  r.chest.set(0, py + Math.cos(pose.lean) * TORSO, pz + Math.sin(pose.lean) * TORSO);
  const hl = pose.lean + (pose.neck ?? 0);
  r.head.set(0, r.chest.y + Math.cos(hl) * NECK, r.chest.z + Math.sin(hl) * NECK);

  for (const i of [0, 1] as const) {
    const s = i ? 1 : -1;
    const L = i ? "R" : "L";
    const hip = r[`hip${L}`].set(s * HIP_W, py, pz);
    pole.fromArray(pose.kneePole);
    pole.x *= s;
    ik(hip, target.fromArray(pose.feet[i]), THIGH, SHIN, pole, r[`knee${L}`], r[`ankle${L}`]);

    const sh = r[`shoulder${L}`].set(s * SHOULDER_W, r.chest.y - 0.02, r.chest.z);
    const el = r[`elbow${L}`];
    const wr = r[`wrist${L}`];
    const arms = pose.arms;
    if ("hands" in arms) {
      pole.fromArray(arms.pole);
      pole.x *= s;
      ik(sh, target.fromArray(arms.hands[i]), UPPER, FORE, pole, el, wr);
    } else {
      // 肩からの角度で振る（plane 0 で前後、1 で左右）
      const swing = (ang: number) => dir.set(s * Math.sin(ang) * arms.plane, -Math.cos(ang), Math.sin(ang) * (1 - arms.plane)).normalize();
      el.copy(sh).addScaledVector(swing(arms.sh), UPPER);
      wr.copy(el).addScaledVector(swing(arms.sh + arms.el), FORE);
    }
  }
}

/** 2つのベクトルのなす角（度） */
function angleAt(center: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3) {
  tmpA.subVectors(a, center).normalize();
  tmpB.subVectors(b, center).normalize();
  return THREE.MathUtils.radToDeg(Math.acos(THREE.MathUtils.clamp(tmpA.dot(tmpB), -1, 1)));
}

/** 右半身（カメラ側）の関節角度を測る。肩は体幹の下向きと上腕のなす角 */
export function measure(r: Rig, out: Angles) {
  out.knee = angleAt(r.kneeR, r.hipR, r.ankleR);
  out.hip = angleAt(r.hipR, r.chest, r.kneeR);
  out.elbow = angleAt(r.elbowR, r.shoulderR, r.wristR);
  const down = target.subVectors(r.pelvis, r.chest).add(r.shoulderR);
  out.shoulder = angleAt(r.shoulderR, down, r.elbowR);
}
