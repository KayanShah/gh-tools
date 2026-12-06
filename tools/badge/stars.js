export default async function handler(req, res) {
  const username = req.query._username || 'KayanShah';
  const color = (req.query._color || '0F3460').replace('#', '');
  let stars = 0;
  let page = 1;

  while (true) {
    const ghResponse = await fetch(
      `https://api.github.com/users/${username}/repos?per_page=100&page=${page}`,
      { headers: { 'User-Agent': 'KayanShah-Badge', 'Cache-Control': 'no-cache' } }
    );
    const repos = await ghResponse.json();
    if (!Array.isArray(repos) || repos.length === 0) break;
    stars += repos.reduce((sum, repo) => sum + repo.stargazers_count, 0);
    if (repos.length < 100) break;
    page++;
  }

  const label = encodeURIComponent('Total stars');
  const message = encodeURIComponent(`${stars} ⭐`);

  const badgeResponse = await fetch(
    `https://img.shields.io/badge/${label}-${message}-${color}?style=flat`
  );
  const svg = await badgeResponse.text();

  res.setHeader('Content-Type', 'image/svg+xml');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  res.status(200).send(svg);
}
