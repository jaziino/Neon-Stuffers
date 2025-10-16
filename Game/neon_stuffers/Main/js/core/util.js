export const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
export const chance = (p) => Math.random() < p;
export function weightStageName(s){
  return ["Skinny","Chubby","Fat","Obese","Barely Mobile","Immobile"][s] || "?";
}
