// npm run bench: prints how the SayBack engine compares with today's approaches on the labelled test sets.
import { writeFileSync } from 'node:fs';
import { runBenchmark } from '../server/benchmark';

const result = runBenchmark();
for (const set of [result.heldOut, result.dev, result.regional]) {
  console.log(`\n${set.name}: ${set.items} answers (${set.understood} understood, ${set.confused} confused)`);
  console.table(Object.fromEntries(set.systems.map((s) => [s.name, {
    'Accuracy %': s.accuracy,
    'Confused borrowers caught %': s.catchRate,
    'Wrongly passed %': s.falsePassRate,
    'Asked again needlessly %': s.falseAlarmRate,
  }])));
  console.log(`Right misunderstanding identified (so the right part is re-explained): ${set.gapTargeting.correct}/${set.gapTargeting.named}`);
  if (set.misses.length) {
    console.log('Where SayBack is still wrong:');
    for (const m of set.misses) console.log(`  [${m.q}] "${m.text}"  expected ${m.expected}, got ${m.got}`);
  }
}
writeFileSync('benchmark-results.json', JSON.stringify(result, null, 2));
console.log('\nFull results written to benchmark-results.json');
