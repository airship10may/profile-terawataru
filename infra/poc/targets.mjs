const targets = Object.freeze({staging: "atelier-poc-staging", prod: "atelier-poc-production"});
export function target(mode) {
  if (!Object.hasOwn(targets, mode)) throw new Error("Explicit PoC mode staging or prod required");
  return targets[mode];
}
