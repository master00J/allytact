// Daggegevens uit de openbare kaart. Geen toegang tot spelsessies.
export function gameDay(ms, offset = 0) {
  // Na middernacht heeft de wereld even nodig om de kaart te publiceren.
  return new Date(ms + (offset - 1) * 60000).toISOString().slice(0,10);
}

export function mapChanges(previous, current) {
  if (!previous?.length) return [];
  const before = new Map(previous.map(v => [v[3],v]));
  const oldPlayers = new Map(previous.map(v => [v[5],v]));
  const players = new Map(current.map(v => [v[5],v]));
  const changes = [];
  const change = (type,v,other) => changes.push({
    type,x:v[0],y:v[1],village:v[4],uid:v[5],name:v[6],aid:v[7],tag:v[8],
    otherUid:other?.[5],otherName:other?.[6],otherAid:other?.[7],otherTag:other?.[8]
  });
  for (const v of current) {
    const old = before.get(v[3]);
    if (!old) change('new',v);
    else if (old[5] !== v[5]) change('owner',v,old);
    before.delete(v[3]);
  }
  for (const v of before.values()) change('gone',v);
  for (const [uid,v] of players) {
    const old = oldPlayers.get(uid);
    if (old && old[7] !== v[7]) change('alliance',v,old);
    if (old && old[6] !== v[6]) change('name',v,old);
  }
  return changes;
}

// Alleen toevoegen of een bestaand toegelaten profiel koppelen op een exacte naam.
// Geen automatische verwijdering, rolwijziging of goedkeuring van aanmeldingen.
export function rosterPlan(villages, aid, people) {
  if (!aid) return [];
  const lower = s => String(s || '').trim().toLowerCase();
  const ids = new Set(people.map(m => Number(m.uid)).filter(Boolean));
  const names = new Map(people.map(m => [lower(m.name),m]));
  const plan = [];
  for (const v of villages) {
    const [, , tribe, , , uid,name,alliance] = v;
    if (aid !== alliance || !uid || ids.has(uid) || tribe === 5 || lower(name).length < 2 || name.length>40) continue;
    const match = names.get(lower(name));
    if (match && (!match.approved || match.uid)) continue;
    const op = match ? {op:'merge',col:'members',id:match.id,ifV:match._v,data:{uid,tribe:match.tribe || tribe}}
      : {op:'set',col:'members',data:{name,uid,tribe}};
    plan.push({uid,name,op});
    ids.add(uid); names.set(lower(name),{uid});
  }
  return plan.sort((a,b) => a.name.localeCompare(b.name));
}
