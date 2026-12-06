// One token for every tool: each original project read a different variable name.
// Set GITHUB_TOKEN once; TOKEN (streak, activity graph) and PAT_1 (project cards) fall back to it,
// and GITHUB_TOKEN falls back to whichever of the others is set.
const env = process.env;
const shared = env.GITHUB_TOKEN || env.TOKEN || env.PAT_1;
if (shared) {
  env.GITHUB_TOKEN ??= shared;
  env.TOKEN ??= shared;
  env.PAT_1 ??= shared;
}
export {};
