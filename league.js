// League table maths, shared by the website (index.html) and the organiser portal (admin.html), so both show the same table.
// matches: a season's matches as { home, away, score: [home, away] or null, won: "home" | "away" (result without a score), stage, live }
//   Only group-stage matches (no stage) count. A live match counts with its score so far.
// cfg: the season's league settings from the organiser portal (seasons.league):
//   { hidden: true, add: ["Team"], remove: ["Team"], adj: { "Team": { p, w, d, l, gf, ga, pts, note } } }
//   "add" puts teams in before they've played, "remove" takes them out, "adj" numbers are added on.
// Order: points (3 a win, 1 a draw), then goal difference, goals scored and name.
window.YP_LEAGUE = {
  KEYS: ["p", "w", "d", "l", "gf", "ga", "pts"],
  table(matches, cfg) {
    cfg = cfg || {};
    const rows = {};
    const row = n => rows[n] = rows[n] || { n, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, form: [], live: false, adj: null };
    matches.filter(m => !m.stage).forEach(m => {
      row(m.home); row(m.away);
      const sc = m.score;
      if (!sc && !m.won) return;
      [[m.home, 0], [m.away, 1]].forEach(([n, i]) => {
        const r = row(n);
        const o = sc ? (sc[i] > sc[1 - i] ? "w" : sc[i] < sc[1 - i] ? "l" : "d") : (m.won === "home") === (i === 0) ? "w" : "l";
        r.p++; r[o]++; r.form.push(o);
        if (sc) { r.gf += sc[i]; r.ga += sc[1 - i]; }
        if (m.live) r.live = true;
      });
    });
    (cfg.add || []).forEach(row);
    Object.entries(cfg.adj || {}).forEach(([n, a]) => {
      const r = row(n);
      ["p", "w", "d", "l", "gf", "ga"].forEach(k => { r[k] += Number(a[k]) || 0; });
      r.adj = a;
    });
    const removed = new Set(cfg.remove || []);
    const list = Object.values(rows).filter(r => !removed.has(r.n));
    list.forEach(r => { r.pts = r.w * 3 + r.d + (Number((r.adj || {}).pts) || 0); });
    return list.sort((a, b) => b.pts - a.pts || (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf || a.n.localeCompare(b.n));
  },
  // True when a team's numbers were changed by hand
  changed: a => !!a && (window.YP_LEAGUE.KEYS.some(k => Number(a[k])) || !!a.note)
};

// Cards and suspensions, shared by the website and the organiser portal so both name the same players.
// matches: one season's matches as { home, away, day, no, kickoff, played: true once it has a result or is live, cards: [...] },
//   each card { side: "h" | "a", name, no, card: "y" | "r" }.
// banYellows: yellow cards in the season that cost a match (0: yellow cards never do).
// A red card, or a second yellow in the same match, bans the player from the team's next match. Reaching banYellows
// yellows bans them too, and their yellow count starts again. A ban is served once the team's next match is played.
window.YP_DISCIPLINE = {
  compute(matches, banYellows) {
    const ms = [...(matches || [])].sort((a, b) =>
      (a.day || 0) - (b.day || 0) || (a.kickoff ? Date.parse(a.kickoff) : 0) - (b.kickoff ? Date.parse(b.kickoff) : 0) || (a.no || 0) - (b.no || 0));
    const yellows = new Map(), names = new Map(), bans = [];
    const key = (team, name) => team + "|" + String(name).trim().toLowerCase();
    ms.forEach((m, i) => {
      const inMatch = new Map();
      (m.cards || []).forEach(c => {
        if (!c || !(c.name || "").trim() || (c.side !== "h" && c.side !== "a") || (c.card !== "y" && c.card !== "r")) return;
        const team = c.side === "h" ? m.home : m.away, k = key(team, c.name);
        if (!names.has(k)) names.set(k, { name: c.name.trim(), no: c.no ?? null });
        const e = inMatch.get(k) || { team, name: names.get(k).name, no: names.get(k).no, y: 0, r: 0 };
        c.card === "y" ? e.y++ : e.r++;
        inMatch.set(k, e);
      });
      inMatch.forEach((e, k) => {
        const before = yellows.get(k) || 0, total = before + e.y;
        const reason = e.r ? "red" : e.y >= 2 ? "two" : banYellows > 0 && total >= banYellows ? "yellows" : null;
        // The two yellows that make a sending-off don't also count towards the season's total
        yellows.set(k, reason === "yellows" ? 0 : reason === "two" ? before : total);
        if (!reason) return;
        // The team's next match after this one: the one the player misses
        const next = ms.slice(i + 1).find(x => x.home === e.team || x.away === e.team) || null;
        bans.push({ team: e.team, name: e.name, no: e.no, reason, from: m, misses: next, served: !!(next && next.played) });
      });
    });
    const counts = [];
    yellows.forEach((n, k) => { if (n) counts.push({ team: k.split("|")[0], name: names.get(k).name, no: names.get(k).no, yellows: n }); });
    counts.sort((a, b) => b.yellows - a.yellows || a.team.localeCompare(b.team) || a.name.localeCompare(b.name));
    return { bans, current: bans.filter(b => !b.served), yellows: counts, banYellows };
  }
};
