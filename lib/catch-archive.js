// Derive multiplayer catches from the unique, immutable match-result archive.
// Never write them into client profile snapshots: reconnects/reloads are read-only.
export const CATCH_ARCHIVE_SQL = `
WITH relevant AS (
 SELECT game_id, ended_at, CASE WHEN player0_key=? THEN 0 ELSE 1 END AS side,
 CASE WHEN json_valid(replay) THEN
   CASE WHEN json_extract(replay,'$.mode')='catch' AND json_type(replay,'$.events')='array'
        THEN json_extract(replay,'$.events') ELSE NULL END
 ELSE NULL END AS events
 FROM tcg_match_results
 WHERE mode='catch' AND (player0_key=? OR player1_key=?)
),
actions AS (
 SELECT relevant.game_id, relevant.ended_at, relevant.side,
 CASE WHEN e.type='array' THEN e.value ELSE '[]' END AS event
 FROM relevant JOIN json_each(COALESCE(relevant.events,'[]')) AS e
),
own_catches AS (
 SELECT json_extract(event,'$[3]') AS id, ended_at
 FROM actions
 WHERE json_type(event,'$[0]')='integer' AND json_extract(event,'$[0]')=side
 AND json_type(event,'$[3]')='text' AND length(json_extract(event,'$[3]')) BETWEEN 1 AND 64
)
SELECT id, COUNT(*) AS count, MIN(ended_at) AS firstAt, 0 AS missing
FROM own_catches GROUP BY id
UNION ALL
SELECT NULL AS id, 0 AS count, NULL AS firstAt, COUNT(*) AS missing
FROM relevant WHERE events IS NULL
ORDER BY firstAt,id
`;
export async function archivedCatchCounts(db,accountKey){
 const {results=[]}=await db.prepare(CATCH_ARCHIVE_SQL).bind(accountKey,accountKey,accountKey).all();
 return {catches:results.filter(r=>typeof r.id==='string').map(({id,count,firstAt})=>({id,count,firstAt})),missingMatches:results.find(r=>r.id===null)?.missing??0};
}
