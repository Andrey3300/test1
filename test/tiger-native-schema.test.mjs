import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import {execFileSync} from 'node:child_process';

test('Tiger reviewed API declarations reproduce statically from unchanged native asset',()=>{
 const path='reports/fortune-tiger-schema/schema.json',expected=fs.readFileSync(path,'utf8'),schema=JSON.parse(expected);
 assert.equal(crypto.createHash('sha256').update(fs.readFileSync(schema.source)).digest('hex'),schema.sha256);
 // Import and print in memory: test doesn't regenerate or overwrite committed reports.
 const actual=execFileSync('python3',['-B','-c',`import importlib.util,json
s=importlib.util.spec_from_file_location('tiger','tools/extract-tiger-schema.py')
m=importlib.util.module_from_spec(s);s.loader.exec_module(m)
print(json.dumps(m.extract_schema(),ensure_ascii=False,indent=2))`],{encoding:'utf8'});
 assert.equal(actual,expected);
 const field=n=>schema.fields.find(f=>f.tag===n);
 assert.equal(schema.fields.length,20);
 for(const [n,name,type] of [[104,'ist','bool'],[106,'fws','int32'],[108,'irs','bool'],[56,'fstc','int32']]){
  assert.equal(field(n).name,name);assert.equal(field(n).type,type);
 }
 assert.match(field(56).declaration,/!(?:0x)?1,!(?:0x)?1,!(?:0x)?1,"int32"/);
 assert.match(field(108).property,/isRespin/);
});
