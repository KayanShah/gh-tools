export default async function handler(req, res) {
  const username = req.query._username || 'KayanShah';
  const color = (req.query._color || '0F3460').replace('#', '');
  const ghResponse = await fetch(`https://api.github.com/users/${username}`, {
    headers: { 'User-Agent': 'KayanShah-Badge', 'Cache-Control': 'no-cache' }
  });
  const data = await ghResponse.json();
  const followers = data.followers;

  const goal = (Math.floor(followers / 50) + 1) * 50;

  const label = encodeURIComponent('New goal:');
  const message = encodeURIComponent(`${goal} followers`);

  const badgeResponse = await fetch(
    `https://img.shields.io/badge/${label}-${message}-${color}?style=flat`
  );
  const svg = await badgeResponse.text();

  res.setHeader('Content-Type', 'image/svg+xml');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  res.status(200).send(svg);
}
